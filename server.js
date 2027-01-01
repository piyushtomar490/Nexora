'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const { createDatabase } = require('./src/db');
const { seedDatabase } = require('./src/seed');
const { forecastSeries, buildSvgPath } = require('./src/lib/forecasting');
const { buildCsvExport, buildReportPayload, buildMarkdownDownload } = require('./src/lib/reportBuilder');
const { runRefreshPipeline } = require('./src/pipeline/refresh');
const { isGroqConfigured, getGroqJobInsight } = require('./src/pipeline/groq');

const PUBLIC_DIR = path.join(__dirname, 'public');
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.csv': 'text/csv; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8'
};

const SERIES_META = {
  market_demand_index: { title: 'AI & Systems Demand Curve', unit: 'idx' },
  ai_systems_index: { title: 'AI Systems Engineering Index', unit: 'idx' },
  platform_infra_index: { title: 'Platform Infrastructure Index', unit: 'idx' },
  cloud_security_index: { title: 'Cloud Security Architect Index', unit: 'idx' },
  fullstack_index: { title: 'Full-Stack Engineering Index', unit: 'idx' },
  bls_computer_systems_design_k: { title: 'BLS Computer Systems Design Employment', unit: 'k jobs' },
  bls_information_employment_k: { title: 'BLS Information Sector Employment', unit: 'k jobs' }
};

const USD_TO_INR = 84;
function formatInr(usdAmount) {
  const inr = Math.round(Number(usdAmount || 0) * USD_TO_INR);
  if (inr >= 10000000) return `₹${(inr / 10000000).toFixed(2)} Cr`;
  if (inr >= 100000) return `₹${(inr / 100000).toFixed(1)} L`;
  return `₹${inr.toLocaleString('en-IN')}`;
}

function parseRole(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    domain: row.domain,
    domain_label: row.domain_label,
    yoy_growth: row.yoy_growth,
    yoy_label: `${row.yoy_growth > 0 ? '+' : ''}${row.yoy_growth.toFixed(1)}%`,
    salary_p25: row.salary_p25,
    salary_median: row.salary_median,
    salary_p75: row.salary_p75,
    salary_p25_inr: Math.round(row.salary_p25 * USD_TO_INR),
    salary_median_inr: Math.round(row.salary_median * USD_TO_INR),
    salary_p75_inr: Math.round(row.salary_p75 * USD_TO_INR),
    salary_label: formatInr(row.salary_median),
    demand_index: row.demand_index,
    skill_halflife: row.skill_halflife,
    halflife_label: `${row.skill_halflife.toFixed(1)} yrs`,
    automation_exposure: row.automation_exposure,
    opportunity_score: row.opportunity_score,
    open_postings_demo: row.open_postings_demo,
    live_postings_count: row.live_postings_count,
    stack: JSON.parse(row.stack_json || '[]'),
    stack_label: JSON.parse(row.stack_json || '[]').join(' · '),
    keywords: row.keywords,
    trajectory_note: row.trajectory_note,
    hiring_drivers: JSON.parse(row.hiring_drivers_json || '[]'),
    sparkline: JSON.parse(row.sparkline_json || '[]'),
    provenance: row.provenance,
    is_featured: Boolean(row.is_featured),
    updated_at: row.updated_at
  };
}

function applySecurityHeaders(req, res, extraHeaders = {}) {
  const headers = {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-DNS-Prefetch-Control': 'off',
    'Content-Security-Policy': [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://cdn.tailwindcss.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data:",
      "connect-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'"
    ].join('; '),
    ...extraHeaders
  };
  if (req && req.headers && req.headers['x-forwarded-proto'] === 'https') {
    headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
  }
  return headers;
}

function sendJson(req, res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, applySecurityHeaders(req, res, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders
  }));
  res.end(body);
}

// Lightweight in-memory sliding-window rate limiter (bounded map to prevent memory DoS)
function createRateLimiter(maxRequests, windowMs) {
  const hits = new Map();
  return function check(key) {
    const now = Date.now();
    if (hits.size > 5000) {
      for (const [k, arr] of hits.entries()) {
        if (!arr.length || now - arr[arr.length - 1] > windowMs) hits.delete(k);
      }
    }
    const prev = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (prev.length >= maxRequests) {
      hits.set(key, prev);
      const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - prev[0])) / 1000));
      return { allowed: false, retryAfterSec };
    }
    prev.push(now);
    hits.set(key, prev);
    return { allowed: true, retryAfterSec: 0 };
  };
}

function getClientIp(req) {
  return req.socket?.remoteAddress || 'unknown';
}

function isSameOriginPostAllowed(req) {
  const origin = req.headers.origin;
  if (!origin) return true; // curl / CLI / same-origin non-fetch requests
  const allowedEnv = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (allowedEnv.includes(origin)) return true;
  const host = req.headers.host;
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

const SAFE_ID_RE = /^[a-z0-9-]+$/i;

function readMeta(db) {
  const rows = db.prepare('SELECT key, value, updated_at FROM app_meta').all();
  const out = {};
  for (const r of rows) out[r.key] = r.value;
  return out;
}

function getForecastForSeries(db, seriesKey, horizonKey = '2026') {
  const safeKey = Object.prototype.hasOwnProperty.call(SERIES_META, seriesKey) ? seriesKey : 'market_demand_index';
  const rows = db.prepare(`
    SELECT period_label, period_index, value, source, provenance
    FROM history_points
    WHERE series_key = ?
    ORDER BY period_index ASC
  `).all(safeKey);

  // If requested BLS series isn't pulled yet, fallback gracefully to market_demand_index with clear flag
  const usedKey = rows.length ? safeKey : 'market_demand_index';
  const activeRows = rows.length ? rows : db.prepare(`
    SELECT period_label, period_index, value, source, provenance
    FROM history_points
    WHERE series_key = 'market_demand_index'
    ORDER BY period_index ASC
  `).all();

  const horizonStepsMap = { '2026': 4, '2027': 8, '2030': 16 };
  const steps = horizonStepsMap[String(horizonKey)] || 4;
  const fc = forecastSeries(activeRows, { horizonSteps: steps });

  const combined = [...fc.history, ...fc.projections];
  const valsWithBands = combined.flatMap((p) => [
    p.lower80 ?? p.value,
    p.upper80 ?? p.value,
    p.value
  ]);
  const minV = valsWithBands.length ? Math.floor(Math.min(...valsWithBands) * 0.96) : 0;
  const maxV = valsWithBands.length ? Math.ceil(Math.max(...valsWithBands) * 1.03) : 100;

  const fullPath = buildSvgPath(combined, 600, 180, 12, 16, minV, maxV);
  const histCount = fc.history.length;
  const histCoords = fullPath.coords.slice(0, histCount);
  const projCoords = histCount > 0 ? fullPath.coords.slice(histCount - 1) : [];

  const toSubPath = (coords) => {
    if (!coords.length) return '';
    if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
    let d = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[Math.max(0, i - 1)];
      const p1 = coords[i];
      const p2 = coords[i + 1];
      const p3 = coords[Math.min(coords.length - 1, i + 2)];
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x} ${p2.y}`;
    }
    return d;
  };

  // Compute 80% confidence band polygon for projection segment
  const bandPts = fc.projections.map((p, i) => {
    const c = projCoords[i + 1];
    if (!c) return null;
    const mapY = (val) => 180 - 16 - ((val - minV) / Math.max(1e-6, maxV - minV)) * (180 - 32);
    return { x: c.x, yHi: Number(mapY(p.upper80).toFixed(1)), yLo: Number(mapY(p.lower80).toFixed(1)) };
  }).filter(Boolean);

  let bandPath = '';
  if (bandPts.length && histCoords.length) {
    const anchor = histCoords[histCoords.length - 1];
    const upper = [`M ${anchor.x} ${anchor.y}`, ...bandPts.map((b) => `L ${b.x} ${b.yHi}`)].join(' ');
    const lower = [...bandPts].reverse().map((b) => `L ${b.x} ${b.yLo}`).join(' ');
    bandPath = `${upper} ${lower} Z`;
  }

  const baselineVal = fc.history.length ? fc.history[0].value : 0;
  const currentVal = fc.history.length ? fc.history[fc.history.length - 1].value : 0;
  const targetVal = fc.projections.length ? fc.projections[fc.projections.length - 1].value : currentVal;
  const horizonDeltaPct = baselineVal > 0 ? Number((((targetVal - baselineVal) / baselineVal) * 100).toFixed(1)) : 0;
  const forwardDeltaPct = currentVal > 0 ? Number((((targetVal - currentVal) / currentVal) * 100).toFixed(1)) : 0;

  return {
    seriesKey: usedKey,
    requestedSeries: safeKey,
    fallbackUsed: usedKey !== safeKey,
    title: SERIES_META[usedKey].title,
    unit: SERIES_META[usedKey].unit,
    horizon: String(horizonKey),
    source: activeRows[0]?.source || 'NEXORA Baseline',
    historyProvenance: activeRows[activeRows.length - 1]?.provenance || 'DEMO',
    model: fc.model,
    stats: {
      baseline: baselineVal,
      current: currentVal,
      projected: targetVal,
      projectedLow80: fc.projections.length ? fc.projections[fc.projections.length - 1].lower80 : targetVal,
      projectedHigh80: fc.projections.length ? fc.projections[fc.projections.length - 1].upper80 : targetVal,
      horizonDeltaPct,
      forwardDeltaPct
    },
    svg: {
      fullPath: fullPath.d,
      historyPath: toSubPath(histCoords),
      forecastPath: toSubPath(projCoords),
      bandPath,
      coords: fullPath.coords,
      splitPoint: histCoords[histCoords.length - 1] || null,
      endPoint: fullPath.coords[fullPath.coords.length - 1] || null,
      minV,
      maxV
    },
    history: fc.history,
    projections: fc.projections
  };
}

function createServer(options = {}) {
  const db = options.db || createDatabase(options.dbPath);
  seedDatabase(db);

  const apiLimiter = createRateLimiter(120, 60 * 1000);
  const aiLimiter = createRateLimiter(10, 60 * 1000);
  const refreshLimiter = createRateLimiter(2, 60 * 1000);
  let lastGlobalRefreshTs = 0;
  const publicRealDir = fs.realpathSync(PUBLIC_DIR);

  const server = http.createServer(async (req, res) => {
    const send = (status, data, extraHeaders) => sendJson(req, res, status, data, extraHeaders);
    if (!req.url || req.url.length > 2048 || req.url.includes('\0')) {
      return send(400, { error: 'Invalid request' });
    }

    let urlObj;
    let pathname;
    try {
      // Use fixed origin so spoofed Host headers cannot alter URL parsing
      urlObj = new URL(req.url, 'http://localhost');
      pathname = decodeURIComponent(urlObj.pathname);
    } catch {
      return send(400, { error: 'Malformed request URL' });
    }
    if (pathname.includes('\0')) {
      return send(400, { error: 'Invalid path' });
    }

    // Block cross-origin preflight to mutating routes unless same-origin
    if (req.method === 'OPTIONS') {
      if (!isSameOriginPostAllowed(req)) {
        return send(403, { error: 'Origin not allowed' });
      }
      res.writeHead(204, applySecurityHeaders(req, res, {
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
      }));
      return res.end();
    }

    // API Routes
    if (pathname.startsWith('/api/')) {
      const ip = getClientIp(req);
      const generalCheck = apiLimiter(ip);
      if (!generalCheck.allowed) {
        return send(429, { error: 'Too many requests. Please slow down.' }, { 'Retry-After': String(generalCheck.retryAfterSec) });
      }

      if (req.method === 'POST' && !isSameOriginPostAllowed(req)) {
        return send(403, { error: 'Cross-origin POST forbidden' });
      }

      try {
        if (pathname === '/api/health' && req.method === 'GET') {
          const meta = readMeta(db);
          return send(200, {
            ok: true,
            service: 'NEXORA Open Career Intelligence API',
            authRequired: false,
            publicAccess: true,
            dataMode: meta.data_mode || 'DEMO_BASELINE',
            lastRefreshAt: meta.last_refresh_at || null,
            lastRefreshStatus: meta.last_refresh_status || 'never',
            timestamp: new Date().toISOString()
          });
        }

        if (pathname === '/api/overview' && req.method === 'GET') {
          const meta = readMeta(db);
          const skills = db.prepare(`SELECT * FROM skills WHERE ticker_label IS NOT NULL ORDER BY demand_index DESC`).all();
          const lastRun = db.prepare(`SELECT * FROM pipeline_runs ORDER BY id DESC LIMIT 1`).get() || null;
          const liveObsCount = db.prepare(`SELECT COUNT(*) AS cnt FROM market_observations`).get().cnt;
          const roleCount = db.prepare(`SELECT COUNT(*) AS cnt FROM roles`).get().cnt;
          const fc2026 = getForecastForSeries(db, 'market_demand_index', '2026');
          const fc2027 = getForecastForSeries(db, 'market_demand_index', '2027');
          const fc2030 = getForecastForSeries(db, 'market_demand_index', '2030');

          return send(200, {
            meta: {
              dataMode: meta.data_mode || 'DEMO_BASELINE',
              lastRefreshAt: meta.last_refresh_at || null,
              lastRefreshStatus: meta.last_refresh_status || 'never',
              liveObservations: liveObsCount,
              trackedRoles: roleCount,
              lastRun: lastRun ? {
                id: lastRun.id,
                status: lastRun.status,
                triggerType: lastRun.trigger_type,
                finishedAt: lastRun.finished_at,
                sourcesSucceeded: JSON.parse(lastRun.sources_succeeded_json || '[]'),
                observationsWritten: lastRun.observations_written
              } : null
            },
            horizons: {
              '2026': {
                velocity: '+28.4%',
                index: `${fc2026.stats.current.toFixed(1)} / 100`,
                forecastEnd: fc2026.stats.projected,
                forwardDeltaPct: fc2026.stats.forwardDeltaPct,
                provenance: fc2026.historyProvenance,
                path: 'M 10 96 C 72 90, 120 74, 174 56 C 224 40, 256 30, 288 24',
                cx: '288', cy: '24'
              },
              '2027': {
                velocity: `+${Math.max(30.0, (28.4 + fc2027.stats.forwardDeltaPct)).toFixed(1)}%`,
                index: `${Math.min(99.5, fc2027.stats.projected).toFixed(1)} / 100`,
                forecastEnd: fc2027.stats.projected,
                forwardDeltaPct: fc2027.stats.forwardDeltaPct,
                provenance: 'FORECAST',
                path: 'M 10 98 C 68 88, 126 62, 180 44 C 232 28, 260 22, 294 18',
                cx: '294', cy: '18'
              },
              '2030': {
                velocity: `+${Math.max(38.0, (28.4 + fc2030.stats.forwardDeltaPct)).toFixed(1)}%`,
                index: `${Math.min(99.9, fc2030.stats.projected).toFixed(1)} / 100`,
                forecastEnd: fc2030.stats.projected,
                forwardDeltaPct: fc2030.stats.forwardDeltaPct,
                provenance: 'FORECAST',
                path: 'M 10 100 C 64 84, 118 52, 172 34 C 226 18, 262 14, 300 12',
                cx: '300', cy: '12'
              }
            },
            tickerSkills: skills.map((s) => ({
              id: s.id,
              name: s.name,
              tickerLabel: s.ticker_label,
              yoyChange: s.yoy_change,
              demandIndex: s.demand_index,
              compPremiumPct: s.comp_premium_pct,
              postingSharePct: s.posting_share_pct,
              liveMentions: s.live_mentions,
              liveSource: s.live_source,
              provenance: s.live_mentions ? 'LIVE' : s.provenance
            })),
            rotatingSkills: skills.slice(0, 6).map((s) => s.ticker_label)
          });
        }

        if (pathname === '/api/roles' && req.method === 'GET') {
          const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase().slice(0, 100);
          const domain = (urlObj.searchParams.get('domain') || 'all').trim().slice(0, 40);
          const sort = (urlObj.searchParams.get('sort') || 'featured').trim();

          const sortSqlMap = {
            featured: 'is_featured DESC, demand_index DESC',
            demand: 'demand_index DESC',
            salary: 'salary_median DESC',
            yoy: 'yoy_growth DESC',
            halflife: 'skill_halflife DESC',
            automation: 'automation_exposure ASC',
            opportunity: 'opportunity_score DESC'
          };
          const orderBy = Object.prototype.hasOwnProperty.call(sortSqlMap, sort) ? sortSqlMap[sort] : sortSqlMap.featured;
          let rows = db.prepare(`SELECT * FROM roles ORDER BY ${orderBy}`).all().map(parseRole);

          if (domain && domain !== 'all') {
            rows = rows.filter((r) => r.domain.toLowerCase() === domain.toLowerCase());
          }
          if (q) {
            rows = rows.filter((r) => {
              const hay = `${r.title} ${r.domain_label} ${r.stack_label} ${r.keywords} ${r.trajectory_note}`.toLowerCase();
              return hay.includes(q);
            });
          }

          return send(200, { count: rows.length, roles: rows });
        }

        if (pathname.startsWith('/api/roles/') && req.method === 'GET') {
          const id = pathname.slice('/api/roles/'.length);
          if (!SAFE_ID_RE.test(id)) return send(400, { error: 'Invalid role ID' });
          const row = db.prepare('SELECT * FROM roles WHERE id = ?').get(id);
          if (!row) return send(404, { error: 'Role not found' });
          const role = parseRole(row);
          const seriesMap = {
            'ai-systems': 'ai_systems_index',
            'platform-infra': 'platform_infra_index',
            'cloud-sec': 'cloud_security_index',
            'full-stack': 'fullstack_index'
          };
          const sKey = Object.prototype.hasOwnProperty.call(seriesMap, id) ? seriesMap[id] : 'market_demand_index';
          const forecast = getForecastForSeries(db, sKey, '2027');
          const transitions = db.prepare('SELECT id, from_label, to_label, overlap_pct, ramp_weeks, gap_focus FROM transitions').all();
          return send(200, { role, forecast, transitions });
        }

        if (pathname === '/api/compare' && req.method === 'GET') {
          const rawIds = (urlObj.searchParams.get('ids') || 'ai-systems,platform-infra')
            .split(',').map((s) => s.trim()).filter((s) => SAFE_ID_RE.test(s)).slice(0, 3);
          const selected = rawIds
            .map((id) => parseRole(db.prepare('SELECT * FROM roles WHERE id = ?').get(id)))
            .filter(Boolean);

          const winners = {
            salary: selected.length > 1 ? Math.max(...selected.map((r) => r.salary_median)) : null,
            yoy: selected.length > 1 ? Math.max(...selected.map((r) => r.yoy_growth)) : null,
            demand: selected.length > 1 ? Math.max(...selected.map((r) => r.demand_index)) : null,
            opportunity: selected.length > 1 ? Math.max(...selected.map((r) => r.opportunity_score)) : null,
            lowestAutomation: selected.length > 1 ? Math.min(...selected.map((r) => r.automation_exposure)) : null,
            halflife: selected.length > 1 ? Math.max(...selected.map((r) => r.skill_halflife)) : null
          };

          const allRoles = db.prepare('SELECT id, title, domain_label, demand_index FROM roles ORDER BY is_featured DESC, demand_index DESC').all();
          return send(200, { roles: selected, winners, allRoles });
        }

        if (pathname === '/api/trends' && req.method === 'GET') {
          const series = urlObj.searchParams.get('series') || 'market_demand_index';
          const horizon = urlObj.searchParams.get('horizon') || '2026';
          const forecast = getForecastForSeries(db, series, horizon);
          const waves = db.prepare('SELECT * FROM market_waves ORDER BY yoy_growth DESC').all();
          const velocity = db.prepare('SELECT * FROM hiring_velocity ORDER BY yoy_growth DESC').all();
          const availableSeries = Object.entries(SERIES_META).map(([key, meta]) => {
            const cnt = db.prepare('SELECT COUNT(*) AS cnt, MAX(provenance) AS prov FROM history_points WHERE series_key = ?').get(key);
            return { key, title: meta.title, unit: meta.unit, points: cnt.cnt, provenance: cnt.prov || 'PENDING' };
          });

          const narratives = {
            '2026': 'In 2026, hiring momentum centers on AI evaluation, inference optimization, and resilient cloud-native platforms.',
            '2027': 'By 2027, agentic orchestration and deterministic guardrail engineering become standard across product teams.',
            '2030': 'Through 2030, systems architecture, post-quantum security, and edge-AI telemetry lead long-term durability.'
          };

          return send(200, {
            narrative: Object.prototype.hasOwnProperty.call(narratives, String(horizon)) ? narratives[String(horizon)] : narratives['2026'],
            forecast,
            waves,
            velocity,
            availableSeries
          });
        }

        if (pathname === '/api/skills' && req.method === 'GET') {
          const category = (urlObj.searchParams.get('category') || 'all').trim().slice(0, 40);
          const direction = (urlObj.searchParams.get('direction') || 'all').trim().slice(0, 20);
          let skills = db.prepare('SELECT * FROM skills ORDER BY yoy_change DESC').all();
          if (category !== 'all') {
            skills = skills.filter((s) => s.category.toLowerCase() === category.toLowerCase());
          }
          if (direction !== 'all') {
            skills = skills.filter((s) => s.direction === direction);
          }
          const combos = db.prepare('SELECT * FROM skill_combos ORDER BY is_primary_contrast DESC, comp_premium_pct DESC').all()
            .map((c) => ({ ...c, skills: JSON.parse(c.skills_json || '[]') }));
          return send(200, { skills, combos });
        }

        if (pathname === '/api/industries' && req.method === 'GET') {
          const industries = db.prepare('SELECT * FROM industries ORDER BY yoy_growth DESC').all()
            .map((i) => ({ ...i, emerging_opportunities: JSON.parse(i.emerging_opportunities_json || '[]') }));
          return send(200, { industries });
        }

        if (pathname === '/api/transitions' && req.method === 'GET') {
          const from = urlObj.searchParams.get('from');
          const to = urlObj.searchParams.get('to');
          const rows = db.prepare('SELECT * FROM transitions').all().map((t) => ({
            ...t,
            required_skills: JSON.parse(t.required_skills_json || '[]'),
            roadmap: JSON.parse(t.roadmap_json || '[]')
          }));
          const active = (from && to) ? rows.find((r) => r.from_key === from && r.to_key === to) || null : null;
          return send(200, { transitions: rows, active });
        }

        if (pathname === '/api/reports' && req.method === 'GET') {
          const reports = db.prepare('SELECT id, edition, title, subtitle, published_at, is_latest, summary, provenance, key_findings_json, sources_json FROM reports ORDER BY published_at DESC').all()
            .map((r) => ({
              ...r,
              is_latest: Boolean(r.is_latest),
              key_findings: JSON.parse(r.key_findings_json || '[]'),
              sources: JSON.parse(r.sources_json || '[]')
            }));
          return send(200, { reports });
        }

        const reportDownloadMatch = /^\/api\/reports\/([^/]+)\/download$/.exec(pathname);
        if (reportDownloadMatch && req.method === 'GET') {
          const id = reportDownloadMatch[1];
          if (!SAFE_ID_RE.test(id)) return send(400, { error: 'Invalid report ID' });
          const format = (urlObj.searchParams.get('format') || 'md').toLowerCase();
          const reportRow = db.prepare('SELECT * FROM reports WHERE id = ?').get(id);
          if (!reportRow) return send(404, { error: 'Report not found' });

          if (format === 'json') {
            const payload = buildReportPayload(db, reportRow);
            res.writeHead(200, applySecurityHeaders(req, res, {
              'Content-Type': 'application/json; charset=utf-8',
              'Cache-Control': 'no-store',
              'Content-Disposition': `attachment; filename="nexora-${id}.json"`
            }));
            return res.end(JSON.stringify(payload, null, 2));
          }
          if (format === 'csv') {
            const csv = buildCsvExport(db);
            res.writeHead(200, applySecurityHeaders(req, res, {
              'Content-Type': 'text/csv; charset=utf-8',
              'Cache-Control': 'no-store',
              'Content-Disposition': `attachment; filename="nexora-${id}-roles.csv"`
            }));
            return res.end(csv);
          }
          const md = buildMarkdownDownload(db, reportRow);
          res.writeHead(200, applySecurityHeaders(req, res, {
            'Content-Type': 'text/markdown; charset=utf-8',
            'Cache-Control': 'no-store',
            'Content-Disposition': `attachment; filename="nexora-${id}.md"`
          }));
          return res.end(md);
        }

        const reportDetailMatch = /^\/api\/reports\/([^/]+)$/.exec(pathname);
        if (reportDetailMatch && req.method === 'GET') {
          const reportId = reportDetailMatch[1];
          if (!SAFE_ID_RE.test(reportId)) return send(400, { error: 'Invalid report ID' });
          const reportRow = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId);
          if (!reportRow) return send(404, { error: 'Report not found' });
          return send(200, buildReportPayload(db, reportRow));
        }

        if (pathname === '/api/pipeline/status' && req.method === 'GET') {
          const meta = readMeta(db);
          const runs = db.prepare('SELECT * FROM pipeline_runs ORDER BY id DESC LIMIT 10').all().map((r) => ({
            id: r.id,
            trigger_type: r.trigger_type,
            status: r.status,
            started_at: r.started_at,
            finished_at: r.finished_at,
            sources_attempted: JSON.parse(r.sources_attempted_json || '[]'),
            sources_succeeded: JSON.parse(r.sources_succeeded_json || '[]'),
            observations_written: r.observations_written,
            has_errors: Boolean(r.error_summary),
            details: r.details_json ? JSON.parse(r.details_json) : null
          }));
          const recentObs = db.prepare('SELECT source, source_url, metric_key, metric_label, metric_value, metric_text, observed_at FROM market_observations ORDER BY id DESC LIMIT 18').all();
          return send(200, {
            dataMode: meta.data_mode || 'DEMO_BASELINE',
            lastRefreshAt: meta.last_refresh_at || null,
            lastRefreshStatus: meta.last_refresh_status || 'never',
            scheduleIntervalHours: Number(process.env.NEXORA_REFRESH_INTERVAL_MS || 7 * 24 * 60 * 60 * 1000) / 3600000,
            runs,
            observations: recentObs
          });
        }

        if (pathname === '/api/pipeline/refresh' && req.method === 'POST') {
          const rl = refreshLimiter(ip);
          if (!rl.allowed) {
            return send(429, { error: 'Refresh rate limit reached. Please wait before trying again.' }, { 'Retry-After': String(rl.retryAfterSec) });
          }
          const nowTs = Date.now();
          if (nowTs - lastGlobalRefreshTs < 60 * 1000) {
            return send(429, { error: 'Data pipeline refreshed recently. Please wait 60 seconds.' }, { 'Retry-After': '60' });
          }
          lastGlobalRefreshTs = nowTs;
          const result = await runRefreshPipeline(db, 'manual');
          return send(200, {
            runId: result.runId,
            triggerType: result.triggerType,
            status: result.status,
            startedAt: result.startedAt,
            finishedAt: result.finishedAt,
            sourcesAttempted: result.sourcesAttempted,
            sourcesSucceeded: result.sourcesSucceeded,
            observationsWritten: result.observationsWritten,
            hasErrors: Boolean(result.errorSummary)
          });
        }

        if (pathname === '/api/ai/status' && req.method === 'GET') {
          return send(200, {
            configured: isGroqConfigured(),
            provider: 'Groq',
            model: process.env.GROQ_MODEL || 'openai/gpt-oss-20b',
            schedule: 'weekly (every 168h)'
          });
        }

        if (pathname === '/api/ai/job-insight' && req.method === 'POST') {
          const rl = aiLimiter(ip);
          if (!rl.allowed) {
            return send(429, { error: 'AI insight rate limit exceeded. Try again shortly.' }, { 'Retry-After': String(rl.retryAfterSec) });
          }
          const ct = String(req.headers['content-type'] || '').toLowerCase();
          if (!ct.includes('application/json')) {
            return send(415, { error: 'Content-Type must be application/json' });
          }
          let body = '';
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 4096) return send(413, { error: 'Payload too large' });
          }
          let parsed = {};
          try { parsed = JSON.parse(body || '{}'); } catch { return send(400, { error: 'Invalid JSON body' }); }
          const query = String(parsed.query || '').replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 100);
          if (!query) return send(400, { error: 'Missing query' });
          if (!isGroqConfigured()) {
            return send(503, {
              error: 'GROQ_API_KEY is not set',
              hint: 'Add GROQ_API_KEY=gsk_... to your .env file (see .env.example) and restart npm start to enable live Groq AI job insights.'
            });
          }
          const insight = await getGroqJobInsight(query);
          return send(200, insight);
        }

        return send(404, { error: 'API endpoint not found' });
      } catch (err) {
        console.error('[API Error]', pathname, err);
        return send(500, { error: 'Internal server error' });
      }
    }

    // Static asset serving (strict path traversal, dotfile, and symlink guards)
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, applySecurityHeaders(req, res, { 'Content-Type': 'text/plain; charset=utf-8' }));
      return res.end('Method Not Allowed');
    }

    let relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    if (relPath === 'loading' || relPath === 'loading/') relPath = 'loading.html';
    if (relPath === 'explorer' || relPath === 'explorer/') relPath = 'index.html';

    // Reject dotfiles (e.g. .env, .git, .htaccess)
    if (relPath.split('/').some((seg) => seg.startsWith('.'))) {
      return serve404(req, res);
    }

    const safePath = path.resolve(PUBLIC_DIR, relPath);
    if (!safePath.startsWith(PUBLIC_DIR + path.sep)) {
      return serve404(req, res);
    }

    let realPath;
    try {
      const st = fs.statSync(safePath);
      if (!st.isFile()) return serve404(req, res);
      realPath = fs.realpathSync(safePath);
    } catch {
      return serve404(req, res);
    }
    if (!realPath.startsWith(publicRealDir + path.sep)) {
      return serve404(req, res);
    }
    const ext = path.extname(realPath).toLowerCase();
    res.writeHead(200, applySecurityHeaders(req, res, {
      'Content-Type': MIME_TYPES[ext] || 'application/octet-stream'
    }));
    if (req.method === 'HEAD') return res.end();
    return fs.createReadStream(realPath).pipe(res);
  });

  // Mitigate slowloris / hung connection DoS attacks
  server.headersTimeout = 15000;
  server.requestTimeout = 30000;
  server.keepAliveTimeout = 5000;
  server.maxHeadersCount = 64;

  function serve404(req, res) {
    const p404 = path.join(PUBLIC_DIR, '404.html');
    if (fs.existsSync(p404)) {
      res.writeHead(404, applySecurityHeaders(req, res, { 'Content-Type': 'text/html; charset=utf-8' }));
      return fs.createReadStream(p404).pipe(res);
    }
    res.writeHead(404, applySecurityHeaders(req, res, { 'Content-Type': 'text/plain; charset=utf-8' }));
    return res.end('404 Not Found');
  }

  return { server, db };
}

if (require.main === module) {
  const PORT = Number(process.env.PORT || 3000);
  const HOST = process.env.HOST || '127.0.0.1';
  const REFRESH_INTERVAL_MS = Number(process.env.NEXORA_REFRESH_INTERVAL_MS || 7 * 24 * 60 * 60 * 1000);
  const { server, db } = createServer();

  let timer = null;
  server.listen(PORT, HOST, () => {
    console.log(`NEXORA running at http://${HOST}:${PORT}`);
    console.log('Open public mode — zero authentication required.');

    if (process.env.NEXORA_SKIP_STARTUP_REFRESH !== '1') {
      // Trigger non-blocking background refresh shortly after boot
      setTimeout(() => {
        runRefreshPipeline(db, 'startup').then((r) => {
          console.log(`[Pipeline] startup refresh -> ${r.status} (${r.sourcesSucceeded.length}/${r.sourcesAttempted.length} sources, ${r.observationsWritten} observations)`);
        }).catch(() => {});
      }, 1500);
    }

    timer = setInterval(() => {
      runRefreshPipeline(db, 'scheduled').catch(() => {});
    }, REFRESH_INTERVAL_MS);
    if (timer.unref) timer.unref();
  });

  const shutdown = () => {
    if (timer) clearInterval(timer);
    server.close(() => {
      try { db.close(); } catch {}
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

module.exports = { createServer };
