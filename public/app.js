/* NEXORA — Open Career Intelligence Application Logic
 * Preserves 100% of original Stitch animation timings, physics carousel,
 * detent Web Audio engine, rail scrubbing, rotating hero ticker, and
 * reduced-motion support while integrating real SQLite + API intelligence.
 */
(function () {
  'use strict';

  function formatInrShort(usdVal) {
    var inr = Math.round(Number(usdVal || 0) * 84);
    if (inr >= 10000000) return '₹' + (inr / 10000000).toFixed(2) + ' Cr';
    if (inr >= 100000) return '₹' + (inr / 100000).toFixed(1) + ' L';
    return '₹' + inr.toLocaleString('en-IN');
  }

  function buildJobVerdict(r) {
    var demand = Number(r.demand_index || 75);
    var yoy = Number(r.yoy_growth || 10);
    var auto = Number(r.automation_exposure || 25);
    var hl = Number(r.skill_halflife || 4.0);
    var opp = Number(r.opportunity_score || 78);
    var score = Math.round(demand * 0.3 + opp * 0.3 + (100 - auto) * 0.25 + Math.min(100, hl * 16) * 0.15);

    var badge = score >= 82 ? 'Strong Choice · Future-Proof'
      : (score >= 68 ? 'Solid Choice · Upskill Regularly' : 'Caution · Plan a Pivot');
    var tone = score >= 82 ? 'nx-prov-live' : (score >= 68 ? 'nx-prov-forecast' : 'nx-prov-demo');

    var present = yoy >= 15
      ? 'Present: Strong hiring demand (' + demand + '/100) with +' + yoy.toFixed(1) + '% YoY growth and ' + (r.salary_label || 'competitive INR') + ' median pay.'
      : 'Present: Steady market demand (' + demand + '/100) with ' + (yoy >= 0 ? '+' : '') + yoy.toFixed(1) + '% YoY growth at ' + (r.salary_label || 'competitive INR') + ' median pay.';

    var future = auto <= 22 && hl >= 4.5
      ? 'Future (2027–2030): Low automation risk (' + auto + '/100) and strong ' + hl.toFixed(1) + '-yr skill durability make this a durable long-term bet.'
      : 'Future (2027–2030): Moderate automation exposure (' + auto + '/100) and ' + hl.toFixed(1) + '-yr half-life—pair core skills with AI/eval workflows to stay ahead.';

    return { score: score, badge: badge, tone: tone, present: present, future: future };
  }

  function escHtml(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(raw) {
    var s = String(raw || '').trim();
    if (/^(https?:\/\/|\/|#)/i.test(s) && !/^\/\//.test(s)) return s;
    return '#';
  }

  function provBadge(prov) {
    var p = String(prov || 'DEMO').toUpperCase();
    var cls = p === 'LIVE' ? 'nx-prov-live'
      : (p === 'FORECAST' || p === 'AI_ESTIMATE' || p === 'AI_GENERATED' ? 'nx-prov-forecast'
      : (p === 'HISTORICAL' ? 'nx-prov-historical' : 'nx-prov-demo'));
    var label = p === 'LIVE' ? 'LIVE API'
      : (p === 'FORECAST' ? 'FORECAST'
      : (p === 'AI_ESTIMATE' || p === 'AI_GENERATED' ? 'AI ESTIMATE'
      : (p === 'HISTORICAL' ? 'HISTORICAL' : 'DEMO')));
    return '<span class="inline-flex items-center px-sm py-0.5 rounded-full font-mono text-[10px] leading-tight tracking-wide uppercase ' + cls + '">' + label + '</span>';
  }

  async function apiGet(url) {
    var res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  }

  // Application state hydrated from backend SQLite APIs
  var state = {
    allRoles: [],
    comparedIds: ['ai-systems', 'platform-infra'],
    activeDomain: 'all',
    sortKey: 'featured',
    heroHorizon: '2026',
    heroHorizonData: {
      '2026': { velocity: '+28.4%', index: '94.2 / 100', provenance: 'DEMO', path: 'M 10 96 C 72 90, 120 74, 174 56 C 224 40, 256 30, 288 24', cx: '288', cy: '24' },
      '2027': { velocity: '+34.1%', index: '96.8 / 100', provenance: 'FORECAST', path: 'M 10 98 C 68 88, 126 62, 180 44 C 232 28, 260 22, 294 18', cx: '294', cy: '18' },
      '2030': { velocity: '+41.9%', index: '98.5 / 100', provenance: 'FORECAST', path: 'M 10 100 C 64 84, 118 52, 172 34 C 226 18, 262 14, 300 12', cx: '300', cy: '12' }
    },
    trendSeries: 'market_demand_index',
    trendHorizon: '2026',
    trendPayload: null,
    skillsData: null,
    industriesData: [],
    transitionsData: [],
    reportsData: [],
    pipelineData: null,
    activeIndId: 'it',
    activeComboIdx: 0,
    skillsCategoryFilter: 'all',
    rotatingSkills: ['AI Systems', 'Rust Concurrency', 'LLM Evaluation', 'eBPF Networking', 'Zero-Trust Infra'],
    modalOpen: false
  };

  // =========================================================================
  // 1. THEME TOGGLE (Original exact behavior)
  // =========================================================================
  var html = document.documentElement;
  var themeBtn = document.getElementById('theme-toggle-btn');
  var themeIcon = document.getElementById('theme-icon');
  var themeLabel = document.getElementById('theme-label');
  function applyTheme(isDark) {
    html.classList.toggle('dark', isDark);
    if (themeIcon) themeIcon.textContent = isDark ? 'light_mode' : 'dark_mode';
    if (themeLabel) themeLabel.textContent = isDark ? 'Light' : 'Dark';
    try { localStorage.setItem('nexora-theme', isDark ? 'dark' : 'light'); } catch (e) {}
  }
  try { if (localStorage.getItem('nexora-theme') === 'dark') applyTheme(true); } catch (e) {}
  if (themeBtn) themeBtn.addEventListener('click', function () { applyTheme(!html.classList.contains('dark')); });

  // =========================================================================
  // 2. TACTILE "TIK-TIK" WEB AUDIO DETENT SOUND ENGINE (Original exact)
  // =========================================================================
  var soundEnabled = true;
  var audioCtx = null;
  var audioUnlocked = false;
  var lastTikTime = 0;
  var soundBtn = document.getElementById('sound-toggle-btn');
  var soundIcon = document.getElementById('sound-icon');
  var soundLabel = document.getElementById('sound-label');

  function unlockAudio() {
    audioUnlocked = true;
    if (!soundEnabled) return;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (evt) {
    window.addEventListener(evt, unlockAudio, { once: true, passive: true });
  });

  function playTik(kind) {
    if (!soundEnabled || !audioUnlocked) return;
    var nowMs = performance.now();
    var minGap = kind === 'page' ? 120 : 42;
    if (nowMs - lastTikTime < minGap) return;
    lastTikTime = nowMs;

    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});

    var t = audioCtx.currentTime;
    var osc = audioCtx.createOscillator();
    var gain = audioCtx.createGain();
    var filter = audioCtx.createBiquadFilter();

    osc.type = 'triangle';
    var startFreq = kind === 'page' ? 1050 : 1480;
    var endFreq = kind === 'page' ? 420 : 560;
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + 0.014);

    filter.type = 'highpass';
    filter.frequency.setValueAtTime(380, t);

    var peak = kind === 'page' ? 0.055 : 0.075;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.016);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.018);
  }

  if (soundBtn) {
    soundBtn.addEventListener('click', function () {
      soundEnabled = !soundEnabled;
      soundBtn.setAttribute('aria-pressed', soundEnabled ? 'true' : 'false');
      if (soundIcon) {
        soundIcon.textContent = soundEnabled ? 'volume_up' : 'volume_off';
        soundIcon.classList.toggle('text-mint-deep', soundEnabled);
        soundIcon.classList.toggle('dark:text-mint-accent', soundEnabled);
      }
      if (soundEnabled) { unlockAudio(); playTik('detent'); }
    });
  }

  // =========================================================================
  // 3. MODAL DIALOG (Role Deep Inspection & Archived Briefing Reader)
  // =========================================================================
  var modalEl = document.getElementById('nx-modal');
  var modalEyebrow = document.getElementById('nx-modal-eyebrow');
  var modalTitle = document.getElementById('nx-modal-title');
  var modalBody = document.getElementById('nx-modal-body');
  var modalClose = document.getElementById('nx-modal-close');

  function openModal(eyebrow, title, bodyHtml) {
    if (!modalEl) return;
    modalEyebrow.innerHTML = eyebrow;
    modalTitle.textContent = title;
    modalBody.innerHTML = bodyHtml;
    modalEl.hidden = false;
    state.modalOpen = true;
    document.body.style.overflow = 'hidden';
    if (modalClose) modalClose.focus();
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.hidden = true;
    state.modalOpen = false;
    document.body.style.overflow = '';
  }

  if (modalClose) modalClose.addEventListener('click', closeModal);
  if (modalEl) {
    modalEl.addEventListener('click', function (e) {
      if (e.target === modalEl) closeModal();
    });
  }
  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && state.modalOpen) closeModal();
  });

  async function openGroqJobInsight(query) {
    openModal('GROQ AI · JOB INTELLIGENCE', 'Analyzing "' + query + '"…', '<p class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Querying Groq AI API for career outlook in INR…</p>');
    try {
      var res = await fetch('/api/ai/job-insight', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ query: query })
      });
      var data = await res.json();
      if (!res.ok) {
        openModal('GROQ API NOT CONFIGURED', data.error || 'Unable to fetch Groq insight',
          '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(data.hint || 'Please check your GROQ_API_KEY configuration in .env.') + '</p>');
        return;
      }
      var stackChips = (data.core_stack || []).map(function (st) {
        return '<span class="px-sm py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-mono text-mono-sm">' + escHtml(st) + '</span>';
      }).join('');
      var driversHtml = (data.hiring_drivers || []).map(function (d) {
        return '<li class="flex items-start gap-xs"><span class="w-1.5 h-1.5 rounded-full bg-mint-accent mt-2 shrink-0"></span><span>' + escHtml(d) + '</span></li>';
      }).join('');
      openModal(
        escHtml(data.domain_label || 'Role Insight') + ' · <span class="px-sm py-0.5 rounded-full nx-prov-forecast font-mono text-[10px]">GROQ AI</span>',
        data.title || query,
        '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(data.trajectory_note || '') + '</p>' +
        '<div class="grid grid-cols-2 sm:grid-cols-4 gap-sm">' +
          '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Median Pay</span><strong class="font-mono text-mono-sm">' + escHtml(data.salary_inr_median || '—') + '</strong><span class="block font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(data.salary_inr_range || '') + '</span></div>' +
          '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">YoY Growth</span><strong class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent">' + escHtml(data.yoy_growth || '—') + '</strong></div>' +
          '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Demand Index</span><strong class="font-mono text-mono-sm">' + escHtml(data.demand_index ?? '—') + ' / 100</strong></div>' +
          '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Automation Risk</span><strong class="font-mono text-mono-sm">' + escHtml(data.automation_exposure ?? '—') + ' / 100</strong></div>' +
        '</div>' +
        '<div class="flex flex-col gap-xs"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Core Stack</span><div class="flex flex-wrap gap-xs">' + stackChips + '</div></div>' +
        '<div class="flex flex-col gap-xs"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Hiring Drivers</span><ul class="flex flex-col gap-xs font-body text-body-sm">' + driversHtml + '</ul></div>'
      );
    } catch (err) {
      openModal('ERROR', 'Groq request failed', '<p class="font-body text-body-sm text-danger">' + escHtml(err.message) + '</p>');
    }
  }

  async function openRoleDetail(roleId) {
    openModal('LOADING ROLE INTELLIGENCE', 'Fetching profile…', '<p class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Querying SQLite store &amp; forecast model…</p>');
    try {
      var data = await apiGet('/api/roles/' + encodeURIComponent(roleId));
      var r = data.role;
      var fc = data.forecast;
      var maxSpark = Math.max.apply(null, r.sparkline.concat([1]));
      var minSpark = Math.min.apply(null, r.sparkline.concat([0]));
      var span = Math.max(1, maxSpark - minSpark);
      var pts = r.sparkline.map(function (v, idx) {
        var x = 8 + (idx / Math.max(1, r.sparkline.length - 1)) * 264;
        var y = 60 - ((v - minSpark) / span) * 48;
        return x.toFixed(1) + ',' + y.toFixed(1);
      }).join(' ');
      var isCompared = state.comparedIds.indexOf(r.id) !== -1;

      var driversHtml = r.hiring_drivers.map(function (d) {
        return '<li class="flex items-start gap-xs"><span class="w-1.5 h-1.5 rounded-full bg-mint-accent mt-2 shrink-0"></span><span>' + escHtml(d) + '</span></li>';
      }).join('');
      var stackChips = r.stack.map(function (st) {
        return '<span class="px-sm py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-mono text-mono-sm">' + escHtml(st) + '</span>';
      }).join('');
      var liveLine = r.live_postings_count !== null
        ? '<span class="px-sm py-xs rounded-full nx-prov-live font-mono text-mono-sm">' + r.live_postings_count + ' live sample postings (Remotive)</span>'
        : '<span class="px-sm py-xs rounded-full nx-prov-demo font-mono text-mono-sm">~' + r.open_postings_demo.toLocaleString() + ' baseline openings (Demo)</span>';

      var v = buildJobVerdict(r);
      openModal(
        escHtml(r.domain_label) + ' · ' + provBadge(r.provenance),
        r.title,
        '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md flex flex-col gap-xs">' +
          '<div class="flex flex-wrap items-center justify-between gap-xs"><span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent">INSTANT CONCLUSION</span><span class="px-sm py-0.5 rounded-full font-mono text-[11px] ' + v.tone + '">' + escHtml(v.badge) + ' (' + v.score + '/100)</span></div>' +
          '<p class="font-body text-body-sm">' + escHtml(v.present) + '</p>' +
          '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(v.future) + '</p>' +
        '</div>' +
        '<div class="flex flex-wrap items-center gap-xs">' + liveLine + '<span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Updated ' + escHtml(String(r.updated_at).slice(0, 10)) + '</span></div>' +
        '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(r.trajectory_note) + '</p>' +
        '<div class="grid grid-cols-2 sm:grid-cols-4 gap-sm">' +
          '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Median Pay</span><strong class="font-mono text-mono-sm tabular-nums">' + escHtml(r.salary_label) + '</strong><span class="block font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">P25 ' + formatInrShort(r.salary_p25) + ' · P75 ' + formatInrShort(r.salary_p75) + '</span></div>' +
          '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">YoY Growth</span><strong class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent tabular-nums">' + escHtml(r.yoy_label) + '</strong></div>' +
          '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Automation Risk</span><strong class="font-mono text-mono-sm tabular-nums">' + r.automation_exposure + ' / 100</strong></div>' +
          '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-md"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant block">Opportunity</span><strong class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent tabular-nums">' + r.opportunity_score + ' / 100</strong></div>' +
        '</div>' +
        '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-lg flex flex-col gap-sm">' +
          '<div class="flex items-center justify-between font-mono text-mono-sm"><span>Demand Momentum &amp; 2027 Model Forecast</span><span class="text-mint-deep dark:text-mint-accent">' + fc.stats.projected.toFixed(1) + ' idx projected (' + provBadge('FORECAST') + ')</span></div>' +
          '<svg viewBox="0 0 280 72" class="w-full h-20" aria-label="Role demand sparkline"><polyline points="' + pts + '" fill="none" stroke="#62E99A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" class="animate-curve"></polyline></svg>' +
        '</div>' +
        '<div class="flex flex-col gap-xs"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Core Stack</span><div class="flex flex-wrap gap-xs">' + stackChips + '</div></div>' +
        '<div class="flex flex-col gap-xs"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Primary Hiring Drivers</span><ul class="flex flex-col gap-xs font-body text-body-sm">' + driversHtml + '</ul></div>' +
        '<div class="flex flex-wrap items-center justify-between gap-sm pt-md border-t border-light-border dark:border-dark-border">' +
          '<span class="font-mono text-mono-sm">Skill Half-Life: <strong>' + escHtml(r.halflife_label) + '</strong></span>' +
          '<div class="flex items-center gap-xs">' +
            '<button id="modal-compare-toggle" type="button" class="px-md py-xs rounded-full ' + (isCompared ? 'border border-mint-accent bg-mint-tint text-on-mint-tint' : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary') + ' font-label text-label-sm">' + (isCompared ? 'Comparing ✓' : '+ Add to Compare') + '</button>' +
          '</div>' +
        '</div>'
      );

      var mcBtn = document.getElementById('modal-compare-toggle');
      if (mcBtn) {
        mcBtn.addEventListener('click', function () {
          toggleCompareId(r.id);
          var nowIn = state.comparedIds.indexOf(r.id) !== -1;
          mcBtn.textContent = nowIn ? 'Comparing ✓' : '+ Add to Compare';
          mcBtn.className = 'px-md py-xs rounded-full ' + (nowIn ? 'border border-mint-accent bg-mint-tint text-on-mint-tint' : 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary') + ' font-label text-label-sm';
        });
      }
    } catch (err) {
      openModal('ERROR', 'Could not load role profile', '<p class="font-body text-body-sm text-danger">' + escHtml(err.message) + '</p>');
    }
  }

  async function openReportModal(reportId) {
    openModal('LOADING BRIEFING', 'Fetching report…', '<p class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Loading public research edition…</p>');
    try {
      var data = await apiGet('/api/reports/' + encodeURIComponent(reportId));
      var rep = data.report;
      var findings = rep.key_findings.map(function (f) {
        return '<li class="flex items-start gap-xs"><span class="w-1.5 h-1.5 rounded-full bg-mint-accent mt-2 shrink-0"></span><span>' + escHtml(f) + '</span></li>';
      }).join('');
      var sources = rep.sources.map(function (s) {
        return '<li><a href="' + escHtml(safeUrl(s.url)) + '" target="_blank" rel="noopener noreferrer" class="text-mint-deep dark:text-mint-accent hover:underline">' + escHtml(s.name) + '</a></li>';
      }).join('');
      openModal(
        escHtml(rep.edition) + ' · ' + provBadge(rep.provenance),
        rep.title,
        '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(rep.summary) + '</p>' +
        '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-lg flex flex-col gap-sm"><span class="font-label text-label-sm text-mint-deep dark:text-mint-accent">Key Findings</span><ul class="flex flex-col gap-xs font-body text-body-sm">' + findings + '</ul></div>' +
        '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-lg font-mono text-mono-sm whitespace-pre-wrap leading-relaxed">' + escHtml(rep.body_markdown) + '</div>' +
        '<div class="flex flex-col gap-xs"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Sources &amp; Public References</span><ul class="flex flex-col gap-xs font-body text-body-sm">' + sources + '</ul></div>' +
        '<div class="flex flex-wrap items-center gap-xs pt-md border-t border-light-border dark:border-dark-border">' +
          '<a href="/api/reports/' + encodeURIComponent(rep.id) + '/download?format=md" class="px-md py-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-mono-sm">Download Markdown ↓</a>' +
          '<a href="/api/reports/' + encodeURIComponent(rep.id) + '/download?format=csv" class="px-md py-xs rounded-full border border-light-border dark:border-dark-border hover:border-mint-accent font-mono text-mono-sm">Download CSV ↓</a>' +
          '<a href="/api/reports/' + encodeURIComponent(rep.id) + '/download?format=json" class="px-md py-xs rounded-full border border-light-border dark:border-dark-border hover:border-mint-accent font-mono text-mono-sm">Download JSON ↓</a>' +
        '</div>'
      );
    } catch (err) {
      openModal('ERROR', 'Could not load briefing', '<p class="font-body text-body-sm text-danger">' + escHtml(err.message) + '</p>');
    }
  }

  // =========================================================================
  // 4. PHYSICS-BASED DRAGGABLE ARC CAROUSEL (Original exact constants/math!)
  // =========================================================================
  var heroInput = document.getElementById('hero-search-input');
  var arcStage = document.getElementById('roles-card-grid');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.role-card'));
  var statusText = document.getElementById('plates-status-text');
  var plateDotsWrap = document.getElementById('plates-dots');
  var plateDots = Array.prototype.slice.call(document.querySelectorAll('.plate-dot'));
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function getVisibleCards() {
    return cards.filter(function (c) { return !c.hidden; });
  }

  function getCardStride() {
    return window.innerWidth >= 768 ? 330 : 272;
  }

  var scrollPos = 0;
  var targetScrollPos = 0;
  var velocity = 0;
  var isDragging = false;
  var isHolding = false;
  var heldCard = null;
  var dragStartX = 0;
  var lastX = 0;
  var lastTime = 0;
  var totalDragDist = 0;
  var animMode = 'idle'; // 'idle' | 'coast' | 'spring'
  var rafId = null;
  var activeIdx = -1;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function syncDotElements(count) {
    if (!plateDotsWrap) return;
    if (plateDots.length < count) {
      while (plateDots.length < count) {
        var dot = document.createElement('span');
        dot.className = 'plate-dot w-1.5 h-1.5 rounded-full bg-light-border dark:bg-dark-border transition-all duration-state-change';
        plateDotsWrap.appendChild(dot);
        plateDots.push(dot);
      }
    }
  }

  function updateTelemetryUI(visible, nearestIdx) {
    if (!visible.length) {
      if (statusText) statusText.textContent = '0 Plates · No matching roles';
      return;
    }
    if (activeIdx !== -1 && nearestIdx !== activeIdx) {
      playTik('detent');
    }
    activeIdx = nearestIdx;
    var activeCard = visible[nearestIdx];
    var title = activeCard.getAttribute('data-role-title') || 'Role';
    var num = String(nearestIdx + 1).padStart(2, '0');
    var total = String(visible.length).padStart(2, '0');
    if (statusText) statusText.textContent = 'Plate ' + num + ' / ' + total + ' · ' + title;
    syncDotElements(visible.length);
    plateDots.forEach(function (dot, idx) {
      dot.hidden = idx >= visible.length;
      var isCurrent = idx === nearestIdx;
      dot.className = isCurrent
        ? 'plate-dot w-5 h-1.5 rounded-full bg-mint-accent transition-all duration-state-change'
        : 'plate-dot w-1.5 h-1.5 rounded-full bg-light-border dark:bg-dark-border transition-all duration-state-change';
    });
  }

  function renderArc() {
    var visible = getVisibleCards();
    if (!visible.length) {
      updateTelemetryUI(visible, 0);
      return;
    }
    var stride = getCardStride();
    var nearestIdx = clamp(Math.round(-scrollPos / stride), 0, visible.length - 1);

    visible.forEach(function (card, idx) {
      var offset = idx * stride + scrollPos;
      var norm = offset / stride;
      var absNorm = Math.abs(norm);
      var arcY = Math.pow(absNorm, 1.75) * 26;
      var rotateDeg = clamp(norm * 6.5, -14, 14);
      var baseScale = Math.max(0.86, 1.05 - absNorm * 0.11);
      var pressScale = (isHolding && card === heldCard) ? 0.96 : 1;
      var finalScale = baseScale * pressScale;
      var opacity = Math.max(0.94, 1 - absNorm * 0.03);
      var z = 20 - Math.round(absNorm * 4);
      var isCenter = idx === nearestIdx;

      card.style.transform = 'translate3d(' + offset.toFixed(2) + 'px, ' + arcY.toFixed(2) + 'px, 0) rotate(' + rotateDeg.toFixed(2) + 'deg) scale(' + finalScale.toFixed(3) + ')';
      card.style.opacity = opacity.toFixed(3);
      card.style.zIndex = String(z);
      card.classList.toggle('border-mint-accent', isCenter);
    });

    updateTelemetryUI(visible, nearestIdx);
  }

  function snapToIndex(idx, instant) {
    var visible = getVisibleCards();
    if (!visible.length) { renderArc(); return; }
    var stride = getCardStride();
    var clamped = clamp(idx, 0, visible.length - 1);
    targetScrollPos = -clamped * stride;
    if (instant || reducedMotion) {
      scrollPos = targetScrollPos;
      velocity = 0;
      animMode = 'idle';
      renderArc();
      return;
    }
    animMode = 'spring';
    startPhysicsLoop();
  }

  function stepPhysics() {
    var visible = getVisibleCards();
    if (!visible.length) { animMode = 'idle'; rafId = null; return; }
    var stride = getCardStride();
    var minScroll = -(visible.length - 1) * stride;
    var maxScroll = 0;

    if (animMode === 'coast') {
      scrollPos += velocity;
      velocity *= 0.91;
      if (scrollPos > maxScroll || scrollPos < minScroll) {
        velocity *= 0.55;
      }
      if (Math.abs(velocity) < 0.55) {
        var snapIdx = clamp(Math.round(-scrollPos / stride), 0, visible.length - 1);
        targetScrollPos = -snapIdx * stride;
        animMode = 'spring';
      }
      renderArc();
    } else if (animMode === 'spring') {
      var force = (targetScrollPos - scrollPos) * 0.14;
      velocity = (velocity + force) * 0.76;
      scrollPos += velocity;
      renderArc();
      if (Math.abs(targetScrollPos - scrollPos) < 0.35 && Math.abs(velocity) < 0.2) {
        scrollPos = targetScrollPos;
        velocity = 0;
        animMode = 'idle';
        renderArc();
        rafId = null;
        return;
      }
    } else {
      rafId = null;
      return;
    }
    rafId = requestAnimationFrame(stepPhysics);
  }

  function startPhysicsLoop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(stepPhysics);
  }

  if (arcStage) {
    arcStage.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      isDragging = true;
      isHolding = true;
      heldCard = e.target.closest('.role-card');
      animMode = 'idle';
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      dragStartX = e.clientX;
      lastX = e.clientX;
      lastTime = performance.now();
      velocity = 0;
      totalDragDist = 0;
      arcStage.classList.add('is-dragging');
      try { arcStage.setPointerCapture(e.pointerId); } catch (err) {}
      renderArc();
    });

    arcStage.addEventListener('pointermove', function (e) {
      if (!isDragging) return;
      var now = performance.now();
      var dx = e.clientX - lastX;
      var dt = Math.max(1, now - lastTime);
      totalDragDist += Math.abs(dx);

      var visible = getVisibleCards();
      var stride = getCardStride();
      var minScroll = -(Math.max(0, visible.length - 1)) * stride;
      var nextPos = scrollPos + dx;
      if (nextPos > 0 || nextPos < minScroll) {
        nextPos = scrollPos + dx * 0.35;
      }
      scrollPos = nextPos;

      var instVel = (dx / dt) * 16;
      velocity = velocity * 0.55 + instVel * 0.45;
      lastX = e.clientX;
      lastTime = now;
      renderArc();
    });

    function endDrag(e) {
      if (!isDragging) return;
      isDragging = false;
      isHolding = false;
      var tappedCard = heldCard;
      heldCard = null;
      arcStage.classList.remove('is-dragging');
      try { arcStage.releasePointerCapture(e.pointerId); } catch (err) {}

      var visible = getVisibleCards();
      if (totalDragDist < 7 && tappedCard) {
        var tappedIdx = visible.indexOf(tappedCard);
        if (tappedIdx !== -1) {
          snapToIndex(tappedIdx, false);
          return;
        }
      }
      if (Math.abs(velocity) > 1.2) {
        animMode = 'coast';
        startPhysicsLoop();
      } else {
        var stride = getCardStride();
        var nearest = clamp(Math.round(-scrollPos / stride), 0, Math.max(0, visible.length - 1));
        snapToIndex(nearest, false);
      }
    }

    arcStage.addEventListener('pointerup', endDrag);
    arcStage.addEventListener('pointercancel', endDrag);
    arcStage.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); snapToIndex(activeIdx + 1, false); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); snapToIndex(activeIdx - 1, false); }
    });
  }

  var prevBtn = document.getElementById('plates-prev');
  var nextBtn = document.getElementById('plates-next');
  if (prevBtn) prevBtn.addEventListener('click', function () { snapToIndex(activeIdx - 1, false); });
  if (nextBtn) nextBtn.addEventListener('click', function () { snapToIndex(activeIdx + 1, false); });
  window.addEventListener('resize', function () { snapToIndex(activeIdx, true); });

  function buildRoleCardHtml(r, idx) {
    var active = state.comparedIds.indexOf(r.id) !== -1;
    var spark = Array.isArray(r.sparkline) && r.sparkline.length ? r.sparkline : [60, 68, 75, 82, r.demand_index];
    var lo = Math.min.apply(null, spark);
    var hi = Math.max.apply(null, spark);
    var span = Math.max(1, hi - lo);
    var pts = spark.map(function (v, i) {
      var x = 4 + (i / Math.max(1, spark.length - 1)) * 232;
      var y = 44 - ((v - lo) / span) * 36;
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    var badgeRight = r.live_postings_count !== null
      ? '<span class="px-sm py-xs rounded-full nx-prov-live font-mono text-mono-sm tabular-nums">' + escHtml(r.yoy_label) + ' YoY</span>'
      : '<span class="px-sm py-xs rounded-full bg-mint-tint text-on-mint-tint font-mono text-mono-sm tabular-nums">' + escHtml(r.yoy_label) + ' YoY</span>';

    return '<article class="role-card bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl p-xl flex flex-col justify-between gap-lg hover:border-mint-accent" style="animation-delay: ' + (idx * 60) + 'ms;"' +
      ' data-role-id="' + escHtml(r.id) + '" data-domain="' + escHtml(r.domain) + '" data-role-title="' + escHtml(r.title) + '"' +
      ' data-domain-label="' + escHtml(r.domain_label) + '" data-yoy="' + escHtml(r.yoy_label) + '" data-yoy-num="' + r.yoy_growth + '"' +
      ' data-salary="' + escHtml(r.salary_label) + '" data-salary-num="' + r.salary_median + '" data-idx="' + r.demand_index + '"' +
      ' data-halflife="' + escHtml(r.halflife_label) + '" data-stack="' + escHtml(r.stack_label) + '" data-keywords="' + escHtml(r.keywords) + '"' +
      ' data-automation="' + r.automation_exposure + '" data-opportunity="' + r.opportunity_score + '">' +
      '<div class="flex flex-col gap-md">' +
        '<div class="flex items-center justify-between gap-sm">' +
          '<span class="px-sm py-xs rounded-full bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border font-label text-label-sm">' + escHtml(r.domain_label) + '</span>' +
          badgeRight +
        '</div>' +
        '<div>' +
          '<h3 class="font-title text-title-md" data-design-text-token="title-md">' + escHtml(r.title) + '</h3>' +
          '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">' + escHtml(r.stack_label) + '</p>' +
        '</div>' +
        '<svg viewBox="0 0 240 52" class="w-full h-12" fill="none" aria-hidden="true">' +
          '<polyline points="' + pts + '" stroke="#62E99A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="animate-curve"></polyline>' +
        '</svg>' +
        '<div class="flex items-center justify-between pt-sm border-t border-light-border dark:border-dark-border">' +
          '<span class="font-mono text-mono-sm tabular-nums">' + escHtml(r.salary_label) + ' median</span>' +
          '<span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent tabular-nums">' + r.demand_index + ' / 100 idx</span>' +
        '</div>' +
        '<div class="w-full h-1.5 rounded-full bg-light-surface-card dark:bg-dark-surface-card overflow-hidden">' +
          '<div class="plate-bar-fill h-full bg-mint-accent rounded-full" data-target-width="' + r.demand_index + '%" style="width: ' + r.demand_index + '%;"></div>' +
        '</div>' +
      '</div>' +
      '<div class="flex items-center justify-between gap-sm">' +
        '<button type="button" class="toggle-role-note inline-flex items-center gap-xs font-label text-label-sm text-mint-deep dark:text-mint-accent" data-inspect-role="' + escHtml(r.id) + '">' +
          '<span>Inspect trajectory</span>' +
          '<span class="material-symbols-outlined text-body-sm">arrow_forward</span>' +
        '</button>' +
        '<button type="button" class="compare-toggle-btn px-sm py-xs rounded-full ' + (active ? 'border border-mint-accent bg-mint-tint text-on-mint-tint' : 'border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card') + ' font-label text-label-sm transition-colors duration-state-change" aria-pressed="' + (active ? 'true' : 'false') + '">' + (active ? 'Comparing ✓' : '+ Compare') + '</button>' +
      '</div>' +
      '<p class="role-note hidden font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant pt-sm border-t border-light-border dark:border-dark-border">' + escHtml(r.trajectory_note) + '</p>' +
    '</article>';
  }

  function bindRoleCardListeners() {
    cards.forEach(function (card) {
      var noteBtn = card.querySelector('.toggle-role-note');
      if (noteBtn && !noteBtn.dataset.nxBound) {
        noteBtn.dataset.nxBound = '1';
        noteBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var rid = card.getAttribute('data-role-id');
          if (rid && state.allRoles.length) {
            openRoleDetail(rid);
          } else {
            var note = card.querySelector('.role-note');
            if (note) note.classList.toggle('hidden');
          }
        });
      }
      var cmpBtn = card.querySelector('.compare-toggle-btn');
      if (cmpBtn && !cmpBtn.dataset.nxBound) {
        cmpBtn.dataset.nxBound = '1';
        cmpBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          var id = card.getAttribute('data-role-id');
          if (id) toggleCompareId(id);
        });
      }
    });
  }

  var heroSearchResults = document.getElementById('hero-search-results');

  function createAndCompareDynamicRole(rawQuery) {
    var title = String(rawQuery || '').trim();
    if (!title) return;
    var norm = title.toLowerCase();
    var existing = state.allRoles.find(function (r) {
      return r.title.toLowerCase() === norm;
    });
    if (existing) {
      if (state.comparedIds.indexOf(existing.id) === -1) {
        if (state.comparedIds.length >= 3) state.comparedIds.shift();
        state.comparedIds.push(existing.id);
      }
      renderCompare();
      renderDirectoryAndNotes();
      jumpToCard('compare-page');
      return;
    }

    // Deterministic baseline estimates derived from query hash so repeated searches stay consistent
    var h = 0;
    for (var i = 0; i < norm.length; i++) h = (h * 31 + norm.charCodeAt(i)) >>> 0;
    var salaryUsd = 140000 + (h % 85) * 1000;
    var yoy = Number((8 + (h % 200) / 10).toFixed(1));
    var demand = 72 + (h % 24);
    var halflife = Number((3.5 + (h % 22) / 10).toFixed(1));
    var autoRisk = 15 + (h % 35);
    var opp = 74 + (h % 21);
    var slug = 'custom-' + norm.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32);

    var domain = 'Full-Stack';
    var domainLabel = 'General Tech';
    if (/\b(ai|ml|llm|data|nlp|vision|gpt|deep)\b/.test(norm)) { domain = 'AI'; domainLabel = 'AI & ML'; }
    else if (/\b(sec|cyber|iam|zero|trust|pentest|soc)\b/.test(norm)) { domain = 'Security'; domainLabel = 'Security'; }
    else if (/\b(cloud|infra|devops|sre|k8s|kubernetes|platform|aws|azure)\b/.test(norm)) { domain = 'Infra'; domainLabel = 'Cloud & Infra'; }

    var roleObj = {
      id: slug,
      title: title.replace(/\b\w/g, function (ch) { return ch.toUpperCase(); }),
      domain: domain,
      domain_label: domainLabel,
      yoy_growth: yoy,
      yoy_label: '+' + yoy.toFixed(1) + '%',
      salary_p25: Math.round(salaryUsd * 0.82),
      salary_median: salaryUsd,
      salary_p75: Math.round(salaryUsd * 1.24),
      salary_label: formatInrShort(salaryUsd),
      demand_index: demand,
      skill_halflife: halflife,
      halflife_label: halflife.toFixed(1) + ' yrs',
      automation_exposure: autoRisk,
      opportunity_score: opp,
      open_postings_demo: 1200 + (h % 6500),
      live_postings_count: null,
      stack: [title.split(/\s+/)[0] || 'Core', 'System Design', 'Cloud', 'Analytics'],
      stack_label: (title.split(/\s+/)[0] || 'Core') + ' · System Design · Cloud · Analytics',
      keywords: norm,
      trajectory_note: 'Dynamically generated role card for "' + title + '" compared side-by-side against tracked roles (illustrative baseline; add GROQ_API_KEY in .env for AI estimates).',
      hiring_drivers: [
        'Custom search comparison against tracked market roles',
        'Demand, salary (INR), and automation exposure benchmarks'
      ],
      sparkline: [demand - 12, demand - 9, demand - 6, demand - 3, demand],
      provenance: 'DEMO',
      is_featured: false,
      updated_at: new Date().toISOString()
    };

    state.allRoles.unshift(roleObj);
    if (arcStage) {
      arcStage.innerHTML = state.allRoles.map(function (r, idx) { return buildRoleCardHtml(r, idx); }).join('');
      cards = Array.prototype.slice.call(arcStage.querySelectorAll('.role-card'));
      bindRoleCardListeners();
    }

    if (state.comparedIds.length >= 3) state.comparedIds.shift();
    state.comparedIds.push(roleObj.id);
    if (heroInput) heroInput.value = '';
    if (heroSearchResults) heroSearchResults.hidden = true;
    filterCards();
    renderCompare();
    renderDirectoryAndNotes();
    jumpToCard('compare-page');

    // Opportunistically upgrade card with Groq AI estimate if GROQ_API_KEY is configured
    fetch('/api/ai/job-insight', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: title })
    }).then(function (res) {
      return res.ok ? res.json() : null;
    }).then(function (ai) {
      if (!ai || !ai.title) return;
      roleObj.title = ai.title;
      roleObj.domain_label = ai.domain_label || roleObj.domain_label;
      if (ai.salary_inr_median) roleObj.salary_label = ai.salary_inr_median;
      if (typeof ai.salary_median_inr_num === 'number' && ai.salary_median_inr_num > 0) {
        var usdEst = Math.round(ai.salary_median_inr_num / 84);
        roleObj.salary_median = usdEst;
        roleObj.salary_p25 = Math.round(usdEst * 0.8);
        roleObj.salary_p75 = Math.round(usdEst * 1.25);
      }
      if (ai.yoy_growth) {
        roleObj.yoy_label = String(ai.yoy_growth);
        var yn = parseFloat(String(ai.yoy_growth));
        if (!isNaN(yn)) roleObj.yoy_growth = yn;
      }
      if (typeof ai.demand_index === 'number') roleObj.demand_index = ai.demand_index;
      if (typeof ai.skill_halflife_yrs === 'number') {
        roleObj.skill_halflife = ai.skill_halflife_yrs;
        roleObj.halflife_label = ai.skill_halflife_yrs.toFixed(1) + ' yrs';
      }
      if (typeof ai.automation_exposure === 'number') roleObj.automation_exposure = ai.automation_exposure;
      if (typeof ai.opportunity_score === 'number') roleObj.opportunity_score = ai.opportunity_score;
      if (Array.isArray(ai.core_stack) && ai.core_stack.length) {
        roleObj.stack = ai.core_stack;
        roleObj.stack_label = ai.core_stack.join(' · ');
      }
      if (ai.trajectory_note) roleObj.trajectory_note = ai.trajectory_note;
      if (Array.isArray(ai.hiring_drivers) && ai.hiring_drivers.length) roleObj.hiring_drivers = ai.hiring_drivers;
      roleObj.provenance = 'AI_ESTIMATE';
      if (arcStage) {
        arcStage.innerHTML = state.allRoles.map(function (r, idx) { return buildRoleCardHtml(r, idx); }).join('');
        cards = Array.prototype.slice.call(arcStage.querySelectorAll('.role-card'));
        bindRoleCardListeners();
      }
      renderCompare();
      renderDirectoryAndNotes();
    }).catch(function () {});
  }

  function renderHeroSearchDropdown() {
    if (!heroSearchResults || !heroInput) return;
    var q = (heroInput.value || '').trim().toLowerCase();
    if (!q) {
      heroSearchResults.hidden = true;
      heroSearchResults.innerHTML = '';
      return;
    }
    var pool = state.allRoles.length ? state.allRoles : getRoleObjectsByIds(cards.map(function (c) { return c.getAttribute('data-role-id'); }));
    var matches = pool.filter(function (r) {
      var hay = (r.title + ' ' + r.domain_label + ' ' + r.stack_label + ' ' + (r.keywords || '')).toLowerCase();
      return hay.indexOf(q) !== -1;
    }).slice(0, 6);

    if (!matches.length) {
      var rawQ = heroInput.value.trim();
      heroSearchResults.innerHTML =
        '<div class="p-md flex flex-wrap items-center justify-between gap-sm">' +
          '<span class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">No local role found for <strong>&ldquo;' + escHtml(rawQ) + '&rdquo;</strong></span>' +
          '<div class="flex flex-wrap items-center gap-xs">' +
            '<button type="button" id="hero-dd-create" class="px-md py-xs rounded-full bg-mint-accent text-on-mint-accent font-label text-label-sm">Create Card &amp; Compare →</button>' +
            '<button type="button" id="hero-dd-grok" class="px-md py-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm">Ask Groq AI</button>' +
          '</div>' +
        '</div>';
      heroSearchResults.hidden = false;
      var cb = document.getElementById('hero-dd-create');
      if (cb) cb.addEventListener('click', function () {
        createAndCompareDynamicRole(rawQ);
      });
      var gb = document.getElementById('hero-dd-grok');
      if (gb) gb.addEventListener('click', function () {
        heroSearchResults.hidden = true;
        openGroqJobInsight(rawQ);
      });
      return;
    }

    var topMatch = matches[0];
    var topVerdict = buildJobVerdict(topMatch);
    heroSearchResults.innerHTML =
      '<div class="px-md py-sm bg-light-surface dark:bg-dark-surface border-b border-light-border dark:border-dark-border flex flex-col gap-0.5">' +
        '<div class="flex flex-wrap items-center justify-between gap-xs"><span class="font-mono text-[10px] text-mint-deep dark:text-mint-accent">VERDICT FOR ' + escHtml(topMatch.title.toUpperCase()) + '</span><span class="px-sm py-0.5 rounded-full font-mono text-[10px] ' + topVerdict.tone + '">' + escHtml(topVerdict.badge) + '</span></div>' +
        '<p class="font-body text-body-sm">' + escHtml(topVerdict.present) + ' ' + escHtml(topVerdict.future) + '</p>' +
      '</div>' +
      matches.map(function (r) {
      var isCmp = state.comparedIds.indexOf(r.id) !== -1;
      return '<div class="px-md py-sm flex flex-wrap items-center justify-between gap-sm border-b last:border-b-0 border-light-border dark:border-dark-border hover:bg-light-surface dark:hover:bg-dark-surface transition-colors duration-state-change">' +
        '<button type="button" data-dd-inspect="' + escHtml(r.id) + '" class="flex-1 min-w-0 text-left">' +
          '<div class="flex items-center gap-xs"><span class="font-title text-title-md truncate">' + escHtml(r.title) + '</span><span class="font-mono text-[11px] text-mint-deep dark:text-mint-accent">' + escHtml(r.yoy_label) + '</span></div>' +
          '<div class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(r.domain_label) + ' · ' + escHtml(r.salary_label) + ' · ' + r.demand_index + '/100 idx</div>' +
        '</button>' +
        '<div class="flex items-center gap-xs shrink-0">' +
          '<button type="button" data-dd-compare="' + escHtml(r.id) + '" class="px-sm py-0.5 rounded-full ' + (isCmp ? 'border border-mint-accent bg-mint-tint text-on-mint-tint' : 'border border-light-border dark:border-dark-border hover:border-mint-accent') + ' font-label text-label-sm">' + (isCmp ? 'Comparing ✓' : '+ Compare') + '</button>' +
          '<button type="button" data-dd-inspect="' + escHtml(r.id) + '" class="px-sm py-0.5 rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm">View</button>' +
        '</div>' +
      '</div>';
    }).join('') +
    '<div class="px-md py-xs bg-light-surface dark:bg-dark-surface flex items-center justify-between font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">' +
      '<span>' + matches.length + ' match' + (matches.length === 1 ? '' : 'es') + '</span>' +
      '<a href="#compare-page" id="hero-dd-compare-link" class="text-mint-deep dark:text-mint-accent hover:underline">Open Compare (' + state.comparedIds.length + '/3) →</a>' +
    '</div>';
    heroSearchResults.hidden = false;

    heroSearchResults.querySelectorAll('[data-dd-inspect]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        heroSearchResults.hidden = true;
        openRoleDetail(btn.getAttribute('data-dd-inspect'));
      });
    });
    heroSearchResults.querySelectorAll('[data-dd-compare]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleCompareId(btn.getAttribute('data-dd-compare'));
        renderHeroSearchDropdown();
      });
    });
    var cl = document.getElementById('hero-dd-compare-link');
    if (cl) cl.addEventListener('click', function () { heroSearchResults.hidden = true; });
  }

  function filterCards() {
    var q = heroInput ? (heroInput.value || '').trim().toLowerCase() : '';
    cards.forEach(function (card) {
      var dom = card.getAttribute('data-domain');
      var kw = (card.getAttribute('data-keywords') || '') + ' ' + card.textContent.toLowerCase();
      card.hidden = !((state.activeDomain === 'all' || dom === state.activeDomain) && (!q || kw.indexOf(q) !== -1));
    });
    var visible = getVisibleCards();
    snapToIndex(visible.length >= 3 ? 1 : 0, true);
    renderDirectoryAndNotes();
    renderHeroSearchDropdown();
  }

  if (heroInput) {
    heroInput.addEventListener('input', filterCards);
    heroInput.addEventListener('focus', renderHeroSearchDropdown);
    heroInput.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && heroSearchResults) {
        heroSearchResults.hidden = true;
      } else if (e.key === 'Enter') {
        var typed = (heroInput.value || '').trim();
        var visibleNow = getVisibleCards();
        if (heroSearchResults) heroSearchResults.hidden = true;
        if (typed && !visibleNow.length) {
          createAndCompareDynamicRole(typed);
        } else {
          var el = document.getElementById('roles-stage');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }
      }
    });
  }
  document.addEventListener('click', function (e) {
    if (!heroSearchResults || !heroInput) return;
    if (!heroSearchResults.contains(e.target) && e.target !== heroInput) {
      heroSearchResults.hidden = true;
    }
  });
  document.querySelectorAll('.quick-chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      if (heroInput) heroInput.value = chip.getAttribute('data-quick');
      filterCards();
      var el = document.getElementById('roles-stage');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  });
  document.querySelectorAll('.domain-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      document.querySelectorAll('.domain-tab').forEach(function (t) {
        var active = t === tab;
        t.setAttribute('aria-selected', active ? 'true' : 'false');
        t.className = active
          ? 'domain-tab px-md py-xs rounded-full font-label text-label-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary transition-colors duration-state-change'
          : 'domain-tab px-md py-xs rounded-full font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors duration-state-change';
      });
      state.activeDomain = tab.getAttribute('data-domain');
      filterCards();
    });
  });

  bindRoleCardListeners();
  snapToIndex(getVisibleCards().length >= 3 ? 1 : 0, true);

  // =========================================================================
  // 5. SIDE-BY-SIDE & DEEP ROLE COMPARISON (Page 02 + Page 03)
  // =========================================================================
  var compareGrid = document.getElementById('compare-grid');
  var compareBadge = document.getElementById('compare-count-badge');
  var compareClearBtn = document.getElementById('compare-clear-btn');
  var compareQuickPicker = document.getElementById('compare-quick-picker');

  function getRoleObjectsByIds(ids) {
    if (state.allRoles.length) {
      return ids.map(function (id) {
        return state.allRoles.find(function (r) { return r.id === id; });
      }).filter(Boolean);
    }
    return ids.map(function (id) {
      var c = cards.find(function (el) { return el.getAttribute('data-role-id') === id; });
      if (!c) return null;
      var noteEl = c.querySelector('.role-note');
      return {
        id: id,
        title: c.getAttribute('data-role-title'),
        domain_label: c.getAttribute('data-domain-label'),
        salary_label: c.getAttribute('data-salary'),
        salary_median: Number(c.getAttribute('data-salary-num') || 0),
        yoy_label: c.getAttribute('data-yoy'),
        yoy_growth: Number(c.getAttribute('data-yoy-num') || 0),
        demand_index: Number(c.getAttribute('data-idx') || 0),
        halflife_label: c.getAttribute('data-halflife'),
        skill_halflife: parseFloat(c.getAttribute('data-halflife')) || 4.5,
        automation_exposure: Number(c.getAttribute('data-automation') || 22),
        opportunity_score: Number(c.getAttribute('data-opportunity') || 88),
        stack: (c.getAttribute('data-stack') || '').split('·').map(function (s) { return s.trim(); }).filter(Boolean),
        stack_label: c.getAttribute('data-stack') || '',
        trajectory_note: noteEl ? noteEl.textContent.trim() : '',
        provenance: 'DEMO'
      };
    }).filter(Boolean);
  }

  function toggleCompareId(id) {
    var existingIdx = state.comparedIds.indexOf(id);
    if (existingIdx !== -1) {
      state.comparedIds.splice(existingIdx, 1);
    } else {
      if (state.comparedIds.length >= 3) state.comparedIds.shift();
      state.comparedIds.push(id);
    }
    renderCompare();
    renderDirectoryAndNotes();
    playTik('detent');
  }

  function syncCompareButtons() {
    cards.forEach(function (card) {
      var id = card.getAttribute('data-role-id');
      var btn = card.querySelector('.compare-toggle-btn');
      if (!btn) return;
      var active = state.comparedIds.indexOf(id) !== -1;
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.textContent = active ? 'Comparing ✓' : '+ Compare';
      btn.className = active
        ? 'compare-toggle-btn px-sm py-xs rounded-full border border-mint-accent bg-mint-tint text-on-mint-tint font-label text-label-sm transition-colors duration-state-change'
        : 'compare-toggle-btn px-sm py-xs rounded-full border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card font-label text-label-sm transition-colors duration-state-change';
    });
    if (compareBadge) {
      compareBadge.textContent = state.comparedIds.length + ' / 3 selected';
    }
  }

  function renderCompareQuickPicker() {
    if (!compareQuickPicker || !state.allRoles.length) return;
    compareQuickPicker.innerHTML = '<span class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mr-xs">Quick swap:</span>' +
      state.allRoles.map(function (r) {
        var active = state.comparedIds.indexOf(r.id) !== -1;
        return '<button type="button" data-qpick="' + escHtml(r.id) + '" class="px-sm py-0.5 rounded-full font-label text-label-sm transition-colors duration-state-change ' +
          (active ? 'bg-mint-tint text-on-mint-tint border border-mint-accent' : 'bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-mint-accent') + '">' +
          escHtml(r.title.replace(/ Engineer| Architect/g, '')) + (active ? ' ✓' : '') + '</button>';
      }).join('');
    compareQuickPicker.querySelectorAll('[data-qpick]').forEach(function (btn) {
      btn.addEventListener('click', function () { toggleCompareId(btn.getAttribute('data-qpick')); });
    });
  }

  function renderCompare() {
    syncCompareButtons();
    renderCompareQuickPicker();
    if (!compareGrid) return;
    var selected = getRoleObjectsByIds(state.comparedIds);
    if (!selected.length) {
      compareGrid.innerHTML = '<div class="col-span-full rounded-lg border border-dashed border-light-border dark:border-dark-border p-xl text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Select up to 3 role cards above using <strong>+ Compare</strong> to inspect salary, YoY growth, demand index, and skill half-life side by side.</div>';
      renderComparePages();
      return;
    }

    var maxSalary = Math.max.apply(null, selected.map(function (r) { return r.salary_median; }));
    var maxYoy = Math.max.apply(null, selected.map(function (r) { return r.yoy_growth; }));
    var maxIdx = Math.max.apply(null, selected.map(function (r) { return r.demand_index; }));

    compareGrid.innerHTML = selected.map(function (r) {
      var isTopSalary = selected.length > 1 && r.salary_median === maxSalary;
      var isTopYoy = selected.length > 1 && r.yoy_growth === maxYoy;
      var isTopIdx = selected.length > 1 && r.demand_index === maxIdx;
      return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card p-lg flex flex-col gap-md">' +
        '<div class="flex items-start justify-between gap-sm">' +
          '<div>' +
            '<span class="px-sm py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle font-label text-label-sm">' + escHtml(r.domain_label) + '</span>' +
            '<h4 class="font-title text-title-md mt-sm">' + escHtml(r.title) + '</h4>' +
          '</div>' +
          '<button type="button" data-remove-compare="' + escHtml(r.id) + '" aria-label="Remove ' + escHtml(r.title) + ' from comparison" class="w-7 h-7 rounded-full border border-light-border dark:border-dark-border inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-mint-accent">' +
            '<span class="material-symbols-outlined text-body-sm" aria-hidden="true">close</span>' +
          '</button>' +
        '</div>' +
        '<div class="grid grid-cols-2 gap-sm pt-sm border-t border-light-border dark:border-dark-border">' +
          '<div><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Median Pay</span><p class="font-mono text-mono-sm tabular-nums mt-xs ' + (isTopSalary ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + escHtml(r.salary_label) + (isTopSalary ? ' ★' : '') + '</p></div>' +
          '<div><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">YoY Growth</span><p class="font-mono text-mono-sm tabular-nums mt-xs ' + (isTopYoy ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + escHtml(r.yoy_label) + (isTopYoy ? ' ★' : '') + '</p></div>' +
          '<div><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Demand Index</span><p class="font-mono text-mono-sm tabular-nums mt-xs ' + (isTopIdx ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + r.demand_index + ' / 100</p></div>' +
          '<div><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Skill Half-Life</span><p class="font-mono text-mono-sm tabular-nums mt-xs">' + escHtml(r.halflife_label) + '</p></div>' +
        '</div>' +
        '<div class="pt-sm border-t border-light-border dark:border-dark-border">' +
          '<span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Core Stack</span>' +
          '<p class="font-body text-body-sm mt-xs">' + escHtml(r.stack_label) + '</p>' +
        '</div>' +
      '</div>';
    }).join('');

    compareGrid.querySelectorAll('[data-remove-compare]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleCompareId(btn.getAttribute('data-remove-compare'));
      });
    });
    renderComparePages();
  }

  // Dedicated Comparison Pages (Page 03)
  var activeComparePage = 0;
  var comparePageTitles = ['Overview Matrix', 'Pay & Demand', 'Stack & Durability'];
  var cPageCountEl = document.getElementById('compare-page-count');
  var cPagePillsEl = document.getElementById('compare-page-pills');
  var cPageStatusEl = document.getElementById('cpage-status-text');
  var cPagePanels = [
    document.getElementById('cpage-panel-0'),
    document.getElementById('cpage-panel-1'),
    document.getElementById('cpage-panel-2')
  ];

  function switchComparePage(nextPage, silent) {
    activeComparePage = ((nextPage % 3) + 3) % 3;
    document.querySelectorAll('.cpage-tab').forEach(function (t, i) {
      var active = i === activeComparePage;
      t.setAttribute('aria-selected', active ? 'true' : 'false');
      t.className = active
        ? 'cpage-tab px-md py-xs rounded-full font-label text-label-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary transition-colors duration-state-change'
        : 'cpage-tab px-md py-xs rounded-full font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors duration-state-change';
    });
    cPagePanels.forEach(function (p, i) {
      if (!p) return;
      if (i === activeComparePage) { p.classList.remove('hidden'); p.classList.add('flex'); }
      else { p.classList.add('hidden'); p.classList.remove('flex'); }
    });
    if (cPageStatusEl) {
      cPageStatusEl.textContent = 'Comparison Page 0' + (activeComparePage + 1) + ' / 03 · ' + comparePageTitles[activeComparePage];
    }
    if (!silent) playTik('detent');
  }

  function renderComparePages() {
    var selected = getRoleObjectsByIds(state.comparedIds);
    if (cPageCountEl) {
      cPageCountEl.textContent = selected.length + (selected.length === 1 ? ' role active' : ' roles active');
    }
    if (cPagePillsEl) {
      cPagePillsEl.innerHTML = selected.map(function (r) {
        return '<span class="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border font-label text-label-sm">' +
          '<span class="w-2 h-2 rounded-full bg-mint-accent"></span>' +
          '<span>' + escHtml(r.title) + '</span>' +
          '<button type="button" data-cpage-remove="' + escHtml(r.id) + '" aria-label="Remove ' + escHtml(r.title) + '" class="text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface ml-xs">×</button>' +
        '</span>';
      }).join('');
      cPagePillsEl.querySelectorAll('[data-cpage-remove]').forEach(function (btn) {
        btn.addEventListener('click', function () { toggleCompareId(btn.getAttribute('data-cpage-remove')); });
      });
    }

    var emptyHtml = '<div class="rounded-xl border border-dashed border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card p-2xl text-center flex flex-col items-center gap-md">' +
      '<p class="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">No roles selected yet. Pick 2 or 3 roles above to populate these comparison pages.</p>' +
      '<a href="#roles-stage" class="px-lg py-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-md">Select Roles Above ↑</a>' +
    '</div>';
    if (!selected.length) {
      cPagePanels.forEach(function (p) { if (p) p.innerHTML = emptyHtml; });
      return;
    }

    var maxSalary = Math.max.apply(null, selected.map(function (r) { return r.salary_median; }));
    var maxYoy = Math.max.apply(null, selected.map(function (r) { return r.yoy_growth; }));
    var maxIdx = Math.max.apply(null, selected.map(function (r) { return r.demand_index; }));
    var minAuto = Math.min.apply(null, selected.map(function (r) { return r.automation_exposure; }));
    var maxOpp = Math.max.apply(null, selected.map(function (r) { return r.opportunity_score; }));

    if (cPagePanels[0]) {
      var cols = selected.map(function (r) {
        var topPay = selected.length > 1 && r.salary_median === maxSalary;
        var topYoy = selected.length > 1 && r.yoy_growth === maxYoy;
        var topIdx = selected.length > 1 && r.demand_index === maxIdx;
        var lowAuto = selected.length > 1 && r.automation_exposure === minAuto;
        var topOpp = selected.length > 1 && r.opportunity_score === maxOpp;
        var v = buildJobVerdict(r);
        return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card p-xl flex flex-col justify-between gap-md">' +
          '<div>' +
            '<div class="flex items-center justify-between gap-xs"><span class="px-sm py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle font-label text-label-sm">' + escHtml(r.domain_label) + '</span>' + provBadge(r.provenance) + '</div>' +
            '<h3 class="font-headline text-headline-md mt-sm">' + escHtml(r.title) + '</h3>' +
            '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">' + escHtml(r.trajectory_note) + '</p>' +
            '<div class="mt-sm pt-sm border-t border-light-border dark:border-dark-border flex flex-col gap-0.5">' +
              '<span class="self-start px-sm py-0.5 rounded-full font-mono text-[10px] ' + v.tone + '">' + escHtml(v.badge) + ' (' + v.score + '/100)</span>' +
              '<span class="font-body text-[12px] text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(v.future) + '</span>' +
            '</div>' +
          '</div>' +
          '<div class="flex flex-col gap-sm pt-md border-t border-light-border dark:border-dark-border font-mono text-mono-sm tabular-nums">' +
            '<div class="flex items-center justify-between"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Median Pay</span><span class="' + (topPay ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + escHtml(r.salary_label) + (topPay ? ' ★' : '') + '</span></div>' +
            '<div class="flex items-center justify-between"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">YoY Velocity</span><span class="' + (topYoy ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + escHtml(r.yoy_label) + (topYoy ? ' ★' : '') + '</span></div>' +
            '<div class="flex items-center justify-between"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Demand Index</span><span class="' + (topIdx ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + r.demand_index + ' / 100</span></div>' +
            '<div class="flex items-center justify-between"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Opportunity</span><span class="' + (topOpp ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + r.opportunity_score + ' / 100' + (topOpp ? ' ★' : '') + '</span></div>' +
            '<div class="flex items-center justify-between"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Automation Risk</span><span class="' + (lowAuto ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + r.automation_exposure + ' / 100' + (lowAuto ? ' (lowest)' : '') + '</span></div>' +
            '<div class="flex items-center justify-between"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Half-Life</span><span>' + escHtml(r.halflife_label) + '</span></div>' +
          '</div>' +
        '</div>';
      }).join('');
      cPagePanels[0].innerHTML = '<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-md">' + cols + '</div>';
    }

    if (cPagePanels[1]) {
      var payRows = selected.map(function (r) {
        var payPct = Math.round((r.salary_median / 230000) * 100);
        return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card p-lg flex flex-col gap-md">' +
          '<div class="flex flex-wrap items-center justify-between gap-sm"><span class="font-title text-title-md">' + escHtml(r.title) + '</span><span class="px-sm py-xs rounded-full bg-mint-tint text-on-mint-tint font-mono text-mono-sm tabular-nums">' + escHtml(r.yoy_label) + ' YoY</span></div>' +
          '<div class="flex flex-col gap-xs"><div class="flex items-center justify-between font-mono text-mono-sm tabular-nums"><span>Median Compensation</span><span>' + escHtml(r.salary_label) + '</span></div><div class="w-full h-2 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle overflow-hidden"><div class="plate-bar-fill h-full bg-mint-accent rounded-full" style="width:' + Math.min(100, payPct) + '%;"></div></div></div>' +
          '<div class="flex flex-col gap-xs"><div class="flex items-center justify-between font-mono text-mono-sm tabular-nums"><span>Market Demand Index</span><span>' + r.demand_index + ' / 100</span></div><div class="w-full h-2 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle overflow-hidden"><div class="plate-bar-fill h-full bg-light-primary dark:bg-dark-primary rounded-full" style="width:' + r.demand_index + '%;"></div></div></div>' +
          '<div class="flex flex-col gap-xs"><div class="flex items-center justify-between font-mono text-mono-sm tabular-nums"><span>Automation Resilience</span><span>' + (100 - r.automation_exposure) + ' / 100</span></div><div class="w-full h-2 rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle overflow-hidden"><div class="plate-bar-fill h-full bg-mint-deep dark:bg-mint-accent rounded-full" style="width:' + (100 - r.automation_exposure) + '%;"></div></div></div>' +
        '</div>';
      }).join('');
      cPagePanels[1].innerHTML = '<div class="flex flex-col gap-md">' + payRows + '</div>';
    }

    if (cPagePanels[2]) {
      var stackCols = selected.map(function (r) {
        var chips = r.stack.map(function (item) {
          return '<span class="px-sm py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle border border-light-border dark:border-dark-border font-mono text-mono-sm">' + escHtml(item) + '</span>';
        }).join('');
        var resLabel = r.skill_halflife >= 5.0 ? 'Very High Resilience' : (r.skill_halflife >= 4.2 ? 'High Resilience' : 'Moderate Resilience');
        return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card p-xl flex flex-col justify-between gap-lg">' +
          '<div class="flex flex-col gap-md">' +
            '<div class="flex items-center justify-between gap-sm"><h3 class="font-title text-title-md">' + escHtml(r.title) + '</h3><span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent tabular-nums">' + escHtml(r.halflife_label) + '</span></div>' +
            '<div class="flex flex-wrap gap-xs">' + chips + '</div>' +
          '</div>' +
          '<div class="pt-md border-t border-light-border dark:border-dark-border flex items-center justify-between font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"><span>Skill Durability</span><span class="font-mono text-mono-sm text-light-on-surface dark:text-dark-on-surface">' + resLabel + '</span></div>' +
        '</div>';
      }).join('');
      cPagePanels[2].innerHTML = '<div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-md">' + stackCols + '</div>';
    }
  }

  document.querySelectorAll('.cpage-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      switchComparePage(Number(tab.getAttribute('data-cpage') || 0), false);
    });
  });
  var cPrevBtn = document.getElementById('cpage-prev');
  var cNextBtn = document.getElementById('cpage-next');
  if (cPrevBtn) cPrevBtn.addEventListener('click', function () { switchComparePage(activeComparePage - 1, false); });
  if (cNextBtn) cNextBtn.addEventListener('click', function () { switchComparePage(activeComparePage + 1, false); });
  if (compareClearBtn) compareClearBtn.addEventListener('click', function () { state.comparedIds = []; renderCompare(); renderDirectoryAndNotes(); });

  renderCompare();
  switchComparePage(0, true);

  // =========================================================================
  // 6. ROLES DIRECTORY TABLE & TRAJECTORY NOTES (Page 02 Tabs 02 & 03)
  // =========================================================================
  var dirList = document.getElementById('roles-directory-list');
  var notesGrid = document.getElementById('roles-notes-grid');
  var dirSortSelect = document.getElementById('dir-sort-select');
  var dirCountLabel = document.getElementById('dir-count-label');

  function getFilteredSortedRoles() {
    var q = heroInput ? (heroInput.value || '').trim().toLowerCase() : '';
    var list = state.allRoles.length ? state.allRoles.slice() : getRoleObjectsByIds(cards.map(function (c) { return c.getAttribute('data-role-id'); }));
    list = list.filter(function (r) {
      var matchDomain = state.activeDomain === 'all' || r.domain === state.activeDomain;
      var hay = (r.title + ' ' + r.domain_label + ' ' + r.stack_label + ' ' + (r.keywords || '')).toLowerCase();
      var matchQ = !q || hay.indexOf(q) !== -1;
      return matchDomain && matchQ;
    });
    if (state.sortKey === 'demand') list.sort(function (a, b) { return b.demand_index - a.demand_index; });
    else if (state.sortKey === 'salary') list.sort(function (a, b) { return b.salary_median - a.salary_median; });
    else if (state.sortKey === 'yoy') list.sort(function (a, b) { return b.yoy_growth - a.yoy_growth; });
    else if (state.sortKey === 'halflife') list.sort(function (a, b) { return b.skill_halflife - a.skill_halflife; });
    else if (state.sortKey === 'automation') list.sort(function (a, b) { return a.automation_exposure - b.automation_exposure; });
    else if (state.sortKey === 'opportunity') list.sort(function (a, b) { return b.opportunity_score - a.opportunity_score; });
    return list;
  }

  function renderDirectoryAndNotes() {
    var list = getFilteredSortedRoles();
    if (dirCountLabel) dirCountLabel.textContent = 'Showing ' + list.length + ' role' + (list.length === 1 ? '' : 's') + (state.activeDomain !== 'all' ? ' in ' + state.activeDomain : '');
    if (dirList) {
      if (!list.length) {
        var searchQ = heroInput ? (heroInput.value || '').trim() : '';
        dirList.innerHTML = '<div class="p-xl text-center flex flex-col items-center gap-md">' +
          '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">No local roles match <strong>' + escHtml(searchQ || 'your filter') + '</strong>.</p>' +
          (searchQ ? '<div class="flex flex-wrap items-center justify-center gap-xs"><button type="button" id="create-compare-role-btn" class="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-mint-accent text-on-mint-accent font-label text-label-sm"><span>Create Card &amp; Compare &ldquo;' + escHtml(searchQ) + '&rdquo; →</span></button><button type="button" id="ask-grok-role-btn" class="inline-flex items-center gap-xs px-lg py-sm rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm"><span>Ask Groq AI</span></button></div>' : '') +
        '</div>';
        var createBtn = document.getElementById('create-compare-role-btn');
        if (createBtn) {
          createBtn.addEventListener('click', function () { createAndCompareDynamicRole(searchQ); });
        }
        var grokBtn = document.getElementById('ask-grok-role-btn');
        if (grokBtn) {
          grokBtn.addEventListener('click', function () { openGroqJobInsight(searchQ); });
        }
      } else {
        dirList.innerHTML = list.map(function (r) {
          var isCmp = state.comparedIds.indexOf(r.id) !== -1;
          var liveTag = r.live_postings_count !== null ? ' <span class="text-mint-deep dark:text-mint-accent">(' + r.live_postings_count + ' live)</span>' : '';
          return '<div class="p-lg flex flex-col sm:flex-row sm:items-center justify-between gap-md">' +
            '<div>' +
              '<div class="flex items-center gap-xs"><span class="font-label text-label-sm text-mint-deep dark:text-mint-accent">' + escHtml(r.domain_label) + '</span>' + provBadge(r.provenance) + '</div>' +
              '<button type="button" data-dir-inspect="' + escHtml(r.id) + '" class="font-title text-title-md text-left hover:text-mint-deep dark:hover:text-mint-accent transition-colors duration-state-change">' + escHtml(r.title) + liveTag + '</button>' +
              '<span class="block font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(r.stack_label) + ' · Auto risk ' + r.automation_exposure + '/100</span>' +
            '</div>' +
            '<div class="flex flex-wrap items-center gap-md font-mono text-mono-sm tabular-nums">' +
              '<span>' + escHtml(r.salary_label) + '</span>' +
              '<span class="text-mint-deep dark:text-mint-accent">' + escHtml(r.yoy_label) + '</span>' +
              '<span>' + r.demand_index + ' / 100 idx</span>' +
              '<button type="button" data-dir-compare="' + escHtml(r.id) + '" class="px-sm py-xs rounded-full ' + (isCmp ? 'border border-mint-accent bg-mint-tint text-on-mint-tint' : 'border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card hover:border-mint-accent') + ' font-label text-label-sm">' + (isCmp ? 'Comparing ✓' : '+ Compare') + '</button>' +
            '</div>' +
          '</div>';
        }).join('');
        dirList.querySelectorAll('[data-dir-compare]').forEach(function (btn) {
          btn.addEventListener('click', function () { toggleCompareId(btn.getAttribute('data-dir-compare')); });
        });
        dirList.querySelectorAll('[data-dir-inspect]').forEach(function (btn) {
          btn.addEventListener('click', function () { openRoleDetail(btn.getAttribute('data-dir-inspect')); });
        });
      }
    }

    if (notesGrid) {
      notesGrid.innerHTML = list.map(function (r) {
        return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-xl flex flex-col justify-between gap-md">' +
          '<div>' +
            '<div class="flex items-center justify-between gap-xs"><span class="font-label text-label-sm text-mint-deep dark:text-mint-accent">' + escHtml(r.domain_label) + '</span>' + provBadge(r.provenance) + '</div>' +
            '<button type="button" data-note-inspect="' + escHtml(r.id) + '" class="font-title text-title-md mt-xs text-left hover:text-mint-deep dark:hover:text-mint-accent">' + escHtml(r.title) + '</button>' +
            '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-sm">' + escHtml(r.trajectory_note) + '</p>' +
          '</div>' +
          '<div class="pt-sm border-t border-light-border dark:border-dark-border flex justify-between font-mono text-mono-sm tabular-nums">' +
            '<span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">Skill Half-Life</span>' +
            '<span>' + escHtml(r.halflife_label) + '</span>' +
          '</div>' +
        '</div>';
      }).join('');
      notesGrid.querySelectorAll('[data-note-inspect]').forEach(function (btn) {
        btn.addEventListener('click', function () { openRoleDetail(btn.getAttribute('data-note-inspect')); });
      });
    }
  }

  if (dirSortSelect) {
    dirSortSelect.addEventListener('change', function () {
      state.sortKey = dirSortSelect.value;
      renderDirectoryAndNotes();
      playTik('detent');
    });
  }
  renderDirectoryAndNotes();

  // =========================================================================
  // 7. TRENDS & REAL FORECASTING CURVE (Page 04)
  // =========================================================================
  var fPath = document.getElementById('forecast-path');
  var fHistPath = document.getElementById('forecast-hist-path');
  var fBand = document.getElementById('forecast-band');
  var fDot = document.getElementById('forecast-dot');
  var fSplitLine = document.getElementById('forecast-split-line');
  var fCrosshair = document.getElementById('forecast-crosshair');
  var fHoverDot = document.getElementById('forecast-hover-dot');
  var fTooltip = document.getElementById('forecast-tooltip');
  var fSvg = document.getElementById('forecast-svg');
  var fAxisStart = document.getElementById('forecast-axis-start');
  var fAxisMid = document.getElementById('forecast-axis-mid');
  var fAxisEnd = document.getElementById('forecast-axis-end');
  var fModelBar = document.getElementById('trend-model-bar');
  var trendSeriesBar = document.getElementById('trend-series-bar');

  async function loadAndRenderTrends() {
    try {
      var data = await apiGet('/api/trends?series=' + encodeURIComponent(state.trendSeries) + '&horizon=' + encodeURIComponent(state.trendHorizon));
      state.trendPayload = data;
      var fc = data.forecast;

      document.getElementById('horizon-narrative').textContent = data.narrative;
      document.getElementById('horizon-title').textContent = fc.title;
      document.getElementById('horizon-stat').textContent = (fc.stats.forwardDeltaPct >= 0 ? '+' : '') + fc.stats.forwardDeltaPct + '% Forecast (' + fc.stats.projected.toFixed(1) + ' ' + fc.unit + ')';

      // Render series selector pills
      if (trendSeriesBar && data.availableSeries) {
        trendSeriesBar.innerHTML = data.availableSeries.filter(function (s) { return s.points > 0; }).map(function (s) {
          var active = s.key === fc.seriesKey;
          var short = s.title.replace(' Engineering Index', '').replace(' Architect Index', '').replace(' Demand Curve', '').replace(' Employment', '');
          return '<button type="button" data-series-key="' + escHtml(s.key) + '" class="px-sm py-0.5 rounded-full font-mono text-[11px] transition-colors duration-state-change ' +
            (active ? 'border border-mint-accent bg-mint-tint text-on-mint-tint' : 'border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-mint-accent') + '">' +
            escHtml(short) + (s.provenance === 'HISTORICAL' ? ' (BLS)' : '') + '</button>';
        }).join('');
        trendSeriesBar.querySelectorAll('[data-series-key]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            state.trendSeries = btn.getAttribute('data-series-key');
            playTik('detent');
            loadAndRenderTrends();
          });
        });
      }

      // Draw shaded 80% CI band, solid historical curve, and dashed forecast curve
      if (fBand) fBand.setAttribute('d', fc.svg.bandPath || '');
      if (fHistPath) {
        fHistPath.setAttribute('d', fc.svg.historyPath || '');
        fHistPath.classList.remove('animate-curve');
        void fHistPath.offsetWidth;
        fHistPath.classList.add('animate-curve');
      }
      if (fPath) {
        fPath.setAttribute('d', fc.svg.forecastPath || fc.svg.fullPath || '');
        fPath.setAttribute('stroke-dasharray', '6 4');
        fPath.classList.remove('animate-curve');
        void fPath.offsetWidth;
        fPath.classList.add('animate-curve');
      }
      if (fSplitLine && fc.svg.splitPoint) {
        fSplitLine.setAttribute('x1', fc.svg.splitPoint.x);
        fSplitLine.setAttribute('x2', fc.svg.splitPoint.x);
        fSplitLine.setAttribute('visibility', 'visible');
      }
      if (fDot && fc.svg.endPoint) {
        fDot.setAttribute('cx', fc.svg.endPoint.x);
        fDot.setAttribute('cy', fc.svg.endPoint.y);
      }

      var coords = fc.svg.coords || [];
      if (coords.length) {
        if (fAxisStart) fAxisStart.textContent = coords[0].period_label + ' (' + fc.historyProvenance + ')';
        if (fAxisMid && fc.svg.splitPoint) fAxisMid.textContent = 'Now: ' + fc.svg.splitPoint.period_label;
        if (fAxisEnd) fAxisEnd.textContent = coords[coords.length - 1].period_label + ' (FORECAST)';
      }

      if (fModelBar) {
        fModelBar.innerHTML =
          '<span class="inline-flex items-center gap-xs">' + provBadge(fc.historyProvenance) + ' <span>Solid</span> · ' + provBadge('FORECAST') + ' <span>Dashed + 80% CI</span></span>' +
          '<span>R² <strong>' + fc.model.rSquared + '</strong> · RMSE <strong>' + fc.model.rmse + '</strong> · CAGR <strong>' + fc.model.cagrPct + '%</strong></span>';
      }

      // Waves & Hiring Velocity tabs
      var wavesGrid = document.getElementById('trends-waves-grid');
      if (wavesGrid && Array.isArray(data.waves)) {
        wavesGrid.innerHTML = data.waves.map(function (w) {
          return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-xl flex flex-col gap-sm">' +
            '<div class="flex items-center justify-between"><span class="font-title text-title-md">' + escHtml(w.title) + '</span><span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent tabular-nums">+' + w.yoy_growth + '% YoY</span></div>' +
            '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(w.summary) + '</p>' +
            '<div class="w-full h-1.5 rounded-full bg-light-surface-card dark:bg-dark-surface-card overflow-hidden mt-xs"><div class="plate-bar-fill h-full bg-mint-accent rounded-full" style="width:' + w.momentum_pct + '%;"></div></div>' +
          '</div>';
        }).join('');
      }
      var velGrid = document.getElementById('trends-velocity-grid');
      if (velGrid && Array.isArray(data.velocity)) {
        velGrid.innerHTML = data.velocity.map(function (v) {
          return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-xl flex flex-col justify-between gap-md">' +
            '<div class="flex items-center justify-between"><span class="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(v.stage) + '</span>' + provBadge(v.provenance) + '</div>' +
            '<p class="font-headline text-headline-md text-mint-deep dark:text-mint-accent tabular-nums">+' + v.yoy_growth + '%</p>' +
            '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(v.summary) + '</p>' +
          '</div>';
        }).join('');
      }
    } catch (err) {
      if (fModelBar) fModelBar.innerHTML = '<span class="text-danger">Forecast API unavailable — displaying static reference curve.</span>';
    }
  }

  document.querySelectorAll('.horizon-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.horizon-btn').forEach(function (b) {
        var active = b === btn;
        b.className = active
          ? 'horizon-btn px-md py-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm'
          : 'horizon-btn px-md py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle text-light-on-surface-variant dark:text-dark-on-surface-variant font-label text-label-sm';
      });
      state.trendHorizon = btn.getAttribute('data-horizon');
      playTik('detent');
      loadAndRenderTrends();
    });
  });

  // Interactive hover crosshair on Trends SVG
  if (fSvg && fTooltip) {
    fSvg.addEventListener('pointermove', function (e) {
      if (!state.trendPayload || !state.trendPayload.forecast) return;
      var coords = state.trendPayload.forecast.svg.coords || [];
      if (!coords.length) return;
      var rect = fSvg.getBoundingClientRect();
      var relX = ((e.clientX - rect.left) / rect.width) * 600;
      var nearest = coords[0];
      var bestDist = Math.abs(coords[0].x - relX);
      for (var i = 1; i < coords.length; i++) {
        var d = Math.abs(coords[i].x - relX);
        if (d < bestDist) { bestDist = d; nearest = coords[i]; }
      }
      if (fCrosshair) {
        fCrosshair.setAttribute('x1', nearest.x);
        fCrosshair.setAttribute('x2', nearest.x);
        fCrosshair.setAttribute('visibility', 'visible');
      }
      if (fHoverDot) {
        fHoverDot.setAttribute('cx', nearest.x);
        fHoverDot.setAttribute('cy', nearest.y);
        fHoverDot.setAttribute('visibility', 'visible');
      }
      var parentRect = fSvg.parentElement.getBoundingClientRect();
      var leftPx = rect.left - parentRect.left + (nearest.x / 600) * rect.width;
      var topPx = rect.top - parentRect.top + (nearest.y / 180) * rect.height;
      var bandStr = nearest.lower80 !== undefined ? ' (80% CI ' + nearest.lower80 + '–' + nearest.upper80 + ')' : '';
      fTooltip.innerHTML = '<strong>' + escHtml(nearest.period_label) + '</strong>: ' + nearest.value + ' ' + escHtml(state.trendPayload.forecast.unit) + bandStr + ' · ' + escHtml(nearest.provenance);
      fTooltip.style.left = Math.max(85, Math.min(parentRect.width - 85, leftPx)) + 'px';
      fTooltip.style.top = Math.max(24, topPx) + 'px';
      fTooltip.hidden = false;
    });
    fSvg.addEventListener('pointerleave', function () {
      if (fCrosshair) fCrosshair.setAttribute('visibility', 'hidden');
      if (fHoverDot) fHoverDot.setAttribute('visibility', 'hidden');
      fTooltip.hidden = true;
    });
  }

  // =========================================================================
  // 8. SKILLS & STACK INTELLIGENCE (Page 05)
  // =========================================================================
  function renderSkills() {
    if (!state.skillsData) return;
    var skills = state.skillsData.skills || [];
    var combos = state.skillsData.combos || [];

    var contrastWrap = document.getElementById('skills-contrast-wrap');
    if (contrastWrap && combos.length >= 2) {
      var primary = combos[state.activeComboIdx] || combos[0];
      var secondary = combos[(state.activeComboIdx + 1) % combos.length];
      var comboPills = combos.map(function (c, i) {
        var active = i === state.activeComboIdx;
        return '<button type="button" data-combo-idx="' + i + '" class="px-sm py-0.5 rounded-full font-mono text-[11px] transition-colors duration-state-change ' +
          (active ? 'bg-mint-accent text-on-mint-accent' : 'border border-dark-border text-dark-on-surface-variant hover:border-mint-accent') + '">' +
          escHtml(c.skills.slice(0, 2).join(' + ')) + '</button>';
      }).join('');

      contrastWrap.innerHTML =
        '<article class="h-full bg-light-contrast-card dark:bg-dark-contrast-card text-light-on-contrast-card dark:text-dark-on-contrast-card border border-light-border dark:border-dark-border rounded-xl p-2xl flex flex-col justify-between gap-lg">' +
          '<div class="flex flex-col gap-sm">' +
            '<div class="flex flex-wrap items-center justify-between gap-xs"><span class="self-start px-sm py-xs rounded-full bg-mint-accent text-on-mint-accent font-label text-label-sm">Skills Intelligence</span><div class="flex flex-wrap gap-xs">' + comboPills + '</div></div>' +
            '<h2 class="font-headline text-headline-md">' + escHtml(primary.title) + '</h2>' +
            '<p class="font-body text-body-sm text-dark-on-surface-variant">' + escHtml(primary.summary) + '</p>' +
          '</div>' +
          '<div class="flex items-center justify-between pt-md border-t border-dark-border font-mono text-mono-sm"><span>Resilience Half-Life · +' + primary.comp_premium_pct + '% pay</span><span class="text-mint-accent tabular-nums">' + primary.halflife_years.toFixed(1) + ' Years</span></div>' +
        '</article>' +
        '<article class="h-full bg-light-surface dark:bg-dark-surface border border-light-border dark:border-dark-border rounded-xl p-2xl flex flex-col justify-between gap-lg">' +
          '<div class="flex flex-col gap-sm">' +
            '<div class="flex items-center justify-between gap-xs"><span class="self-start px-sm py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle font-label text-label-sm">Engineering Intelligence</span>' + provBadge(secondary.provenance) + '</div>' +
            '<h2 class="font-headline text-headline-md">' + escHtml(secondary.title) + '</h2>' +
            '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(secondary.summary) + '</p>' +
          '</div>' +
          '<div class="flex items-center justify-between pt-md border-t border-light-border dark:border-dark-border font-mono text-mono-sm"><span>Production Stability</span><span class="text-mint-deep dark:text-mint-accent tabular-nums">' + secondary.retention_pct + '% Retained</span></div>' +
        '</article>';

      contrastWrap.querySelectorAll('[data-combo-idx]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.activeComboIdx = Number(btn.getAttribute('data-combo-idx'));
          playTik('detent');
          renderSkills();
        });
      });
    }

    var halfList = document.getElementById('skills-halflife-list');
    if (halfList) {
      var cats = ['all', 'AI & ML', 'Systems', 'Cloud & Infra', 'Security', 'Full-Stack'];
      var filtered = skills.filter(function (s) {
        return state.skillsCategoryFilter === 'all' || s.category === state.skillsCategoryFilter;
      }).sort(function (a, b) { return b.halflife_years - a.halflife_years; });
      var filterHtml = '<div class="flex flex-wrap gap-xs pb-sm border-b border-light-border dark:border-dark-border">' +
        cats.map(function (cat) {
          var active = state.skillsCategoryFilter === cat;
          return '<button type="button" data-skill-cat="' + escHtml(cat) + '" class="px-sm py-0.5 rounded-full font-mono text-[11px] ' +
            (active ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary' : 'border border-light-border dark:border-dark-border text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-mint-accent') + '">' +
            escHtml(cat === 'all' ? 'All Categories' : cat) + '</button>';
        }).join('') + '</div>';

      halfList.innerHTML = filterHtml + filtered.slice(0, 7).map(function (s) {
        var pct = Math.round((s.halflife_years / 6.0) * 100);
        return '<div class="flex flex-col gap-xs">' +
          '<div class="flex flex-wrap items-center justify-between gap-xs font-mono text-mono-sm tabular-nums"><span>' + escHtml(s.name) + ' <span class="text-light-on-surface-variant dark:text-dark-on-surface-variant">(' + s.adoption_pct + '% adoption)</span></span><span class="text-mint-deep dark:text-mint-accent">' + s.halflife_years.toFixed(1) + ' yrs</span></div>' +
          '<div class="w-full h-2 rounded-full bg-light-surface-card dark:bg-dark-surface-card overflow-hidden"><div class="plate-bar-fill h-full bg-mint-accent rounded-full" style="width:' + Math.min(100, pct) + '%;"></div></div>' +
        '</div>';
      }).join('');

      halfList.querySelectorAll('[data-skill-cat]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          state.skillsCategoryFilter = btn.getAttribute('data-skill-cat');
          playTik('detent');
          renderSkills();
        });
      });
    }

    var rcGrid = document.getElementById('skills-rising-cooling-grid');
    if (rcGrid) {
      var rising = skills.filter(function (s) { return s.direction === 'rising'; });
      var cooling = skills.filter(function (s) { return s.direction === 'cooling'; });
      var mkRow = function (s, isRising) {
        var liveBadge = s.live_mentions ? ' <span class="text-[10px] px-1.5 py-0.5 rounded-full nx-prov-live">' + Number(s.live_mentions).toLocaleString() + ' live</span>' : '';
        return '<li class="flex items-center justify-between gap-sm"><span>' + escHtml(s.name) + liveBadge + '</span><span class="' + (isRising ? 'text-mint-deep dark:text-mint-accent' : '') + '">' + (s.yoy_change > 0 ? '+' : '') + s.yoy_change.toFixed(1) + '%</span></li>';
      };
      rcGrid.innerHTML =
        '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-xl flex flex-col gap-md">' +
          '<span class="self-start px-sm py-xs rounded-full bg-mint-tint text-on-mint-tint font-label text-label-sm">Fastest Rising</span>' +
          '<ul class="flex flex-col gap-sm font-mono text-mono-sm tabular-nums">' + rising.slice(0, 5).map(function (s) { return mkRow(s, true); }).join('') + '</ul>' +
        '</div>' +
        '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-xl flex flex-col gap-md">' +
          '<span class="self-start px-sm py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle font-label text-label-sm">Consolidating / Cooling</span>' +
          '<ul class="flex flex-col gap-sm font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">' + cooling.map(function (s) { return mkRow(s, false); }).join('') + '</ul>' +
        '</div>';
    }
  }

  // =========================================================================
  // 9. INDUSTRIES & CAREER SIMULATOR (Page 06)
  // =========================================================================
  var indFallback = {
    it: { name: 'Information Technology', stack: 'Python, TypeScript, Kubernetes', yoy_growth: 18.4, live_bls_value: null, live_bls_period: null },
    bank: { name: 'Banking & FinTech', stack: 'Java, Go, Kafka, SQL', yoy_growth: 11.2 },
    health: { name: 'Healthcare & BioTech', stack: 'Python, FHIR APIs, Cloud', yoy_growth: 14.7 },
    energy: { name: 'Energy & Grid Tech', stack: 'Python, TimescaleDB, Go', yoy_growth: 16.9 }
  };

  function updateIndustryView(indId) {
    state.activeIndId = indId;
    var d = state.industriesData.find(function (x) { return x.id === indId; }) || indFallback[indId];
    if (!d) return;
    document.getElementById('ind-name').textContent = d.name;
    document.getElementById('ind-stack').textContent = d.stack;
    document.getElementById('ind-growth').textContent = '+' + Number(d.yoy_growth).toFixed(1) + '%';
    var blsEl = document.getElementById('ind-bls-meta');
    if (blsEl) {
      if (d.live_bls_value) {
        blsEl.textContent = 'BLS CES6054150001: ' + Number(d.live_bls_value).toLocaleString() + 'k jobs (' + d.live_bls_period + ')';
        blsEl.classList.remove('hidden');
      } else {
        blsEl.classList.add('hidden');
      }
    }
  }

  document.querySelectorAll('.ind-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      document.querySelectorAll('.ind-btn').forEach(function (b) {
        var active = b === btn;
        b.className = active
          ? 'ind-btn px-sm py-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm'
          : 'ind-btn px-sm py-xs rounded-full bg-light-surface-subtle dark:bg-dark-surface-subtle font-label text-label-sm';
      });
      updateIndustryView(btn.getAttribute('data-ind'));
      playTik('detent');
    });
  });

  function renderIndustryMatrix() {
    var grid = document.getElementById('ind-matrix-grid');
    if (!grid || !state.industriesData.length) return;
    grid.innerHTML = state.industriesData.map(function (ind) {
      var opps = (ind.emerging_opportunities || []).slice(0, 2).join(' · ');
      return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-lg flex flex-col justify-between gap-md">' +
        '<div><div class="flex items-center justify-between gap-xs"><span class="font-label text-label-sm text-mint-deep dark:text-mint-accent">' + escHtml(ind.tag) + '</span>' + provBadge(ind.live_bls_value ? 'HISTORICAL' : ind.provenance) + '</div><h3 class="font-title text-title-md mt-xs">' + escHtml(ind.name) + '</h3></div>' +
        '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(ind.hiring_pattern) + '</p>' +
        '<span class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Emerging: ' + escHtml(opps) + '</span>' +
        '<span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent tabular-nums">+' + Number(ind.yoy_growth).toFixed(1) + '% YoY</span>' +
      '</div>';
    }).join('');
  }

  var simMapFallback = {
    'fe|aip': { gap_focus: 'Focus: LLM Evals & Streaming', ramp_weeks: '10–14 Weeks Estimated Ramp', overlap_pct: 74, salary_delta: 24000, required_skills: ['Streaming Tool UIs', 'Eval Harnesses'] },
    'fe|mli': { gap_focus: 'Focus: Python, CUDA & K8s', ramp_weeks: '20–24 Weeks Estimated Ramp', overlap_pct: 42, salary_delta: 44000, required_skills: ['Python Async', 'Kubernetes', 'Serving'] },
    'be|aip': { gap_focus: 'Focus: Prompt Eval & Vectors', ramp_weeks: '8–12 Weeks Estimated Ramp', overlap_pct: 78, salary_delta: 20000, required_skills: ['Vector Search', 'Tool Loops'] },
    'be|mli': { gap_focus: 'Focus: PyTorch Serving & GPUs', ramp_weeks: '10–14 Weeks Estimated Ramp', overlap_pct: 71, salary_delta: 36000, required_skills: ['PyTorch Serving', 'GPU Scheduling'] },
    'be|sec': { gap_focus: 'Focus: Zero-Trust & IAM', ramp_weeks: '12–16 Weeks Estimated Ramp', overlap_pct: 68, salary_delta: 26500, required_skills: ['Workload Identity', 'SBOM'] },
    'cs|aip': { gap_focus: 'Focus: Production TS & Evals', ramp_weeks: '14–18 Weeks Estimated Ramp', overlap_pct: 56, salary_delta: 48000, required_skills: ['Full-Stack TS', 'SQL', 'Evals'] },
    'cs|mli': { gap_focus: 'Focus: Containers & Systems', ramp_weeks: '18–24 Weeks Estimated Ramp', overlap_pct: 48, salary_delta: 56000, required_skills: ['Linux', 'Docker/K8s', 'Serving'] }
  };

  function updateSim() {
    var fromVal = document.getElementById('sim-from').value;
    var toVal = document.getElementById('sim-to').value;
    var match = state.transitionsData.find(function (t) { return t.from_key === fromVal && t.to_key === toVal; })
      || simMapFallback[fromVal + '|' + toVal];
    if (!match) {
      document.getElementById('sim-gap').textContent = 'Select a supported pair';
      document.getElementById('sim-ramp').textContent = 'Try Backend → Cloud Sec Arch';
      document.getElementById('sim-overlap').textContent = '—';
      return;
    }
    document.getElementById('sim-gap').textContent = match.gap_focus;
    document.getElementById('sim-ramp').textContent = match.ramp_weeks;
    document.getElementById('sim-overlap').textContent = match.overlap_pct + '% Match';
    var simExtra = document.getElementById('sim-extra');
    if (simExtra) {
      simExtra.innerHTML = '<span>Est. Median Lift: <strong class="text-mint-deep dark:text-mint-accent">+' + formatInrShort(match.salary_delta || 0) + '</strong></span>' +
        '<span>Skills: ' + escHtml((match.required_skills || []).slice(0, 3).join(' · ')) + '</span>';
    }
  }

  function renderRoadmaps() {
    var grid = document.getElementById('career-roadmaps-grid');
    if (!grid || !state.transitionsData.length) return;
    grid.innerHTML = state.transitionsData.slice(0, 4).map(function (t, i) {
      var steps = (t.roadmap || []).map(function (st) {
        return '<div class="flex flex-col gap-0.5 pt-xs border-t border-light-border dark:border-dark-border"><span class="font-mono text-[11px] text-mint-deep dark:text-mint-accent">' + escHtml(st.phase) + ' · ' + escHtml(st.title) + '</span><span class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(st.detail) + '</span></div>';
      }).join('');
      return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-xl flex flex-col gap-sm">' +
        '<div class="flex items-center justify-between"><span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent">ROADMAP ' + String.fromCharCode(65 + i) + ' · ' + escHtml(t.overlap_pct + '% Match') + '</span>' + provBadge(t.provenance) + '</div>' +
        '<h3 class="font-title text-title-md">' + escHtml(t.from_label) + ' → ' + escHtml(t.to_label) + '</h3>' +
        '<div class="flex flex-col gap-xs mt-xs">' + steps + '</div>' +
      '</div>';
    }).join('');
  }

  document.getElementById('sim-from').addEventListener('change', function () { updateSim(); playTik('detent'); });
  document.getElementById('sim-to').addEventListener('change', function () { updateSim(); playTik('detent'); });

  // =========================================================================
  // 10B. RECOMMENDED JOBS ADVISOR (Field & Interest Analyzer)
  // =========================================================================
  var recFieldEl = document.getElementById('rec-field');
  var recInterestEl = document.getElementById('rec-interest');
  var recGridEl = document.getElementById('rec-jobs-grid');
  var recBannerEl = document.getElementById('rec-summary-banner');

  function renderRecommendedJobs() {
    if (!recGridEl) return;
    var field = recFieldEl ? recFieldEl.value : 'all';
    var interest = recInterestEl ? recInterestEl.value : 'balanced';
    var pool = state.allRoles.length ? state.allRoles.slice() : getRoleObjectsByIds(cards.map(function (c) { return c.getAttribute('data-role-id'); }));

    if (field !== 'all') {
      var filtered = pool.filter(function (r) { return r.domain === field; });
      if (filtered.length) pool = filtered;
    }

    pool.sort(function (a, b) {
      if (interest === 'pay') return b.salary_median - a.salary_median;
      if (interest === 'safe') return a.automation_exposure - b.automation_exposure;
      if (interest === 'growth') return b.yoy_growth - a.yoy_growth;
      if (interest === 'durable') return b.skill_halflife - a.skill_halflife;
      return buildJobVerdict(b).score - buildJobVerdict(a).score;
    });

    var top = pool.slice(0, 3);
    if (!top.length) {
      recGridEl.innerHTML = '';
      return;
    }
    var best = top[0];
    var bestV = buildJobVerdict(best);
    if (recBannerEl) {
      var interestLabel = recInterestEl ? recInterestEl.options[recInterestEl.selectedIndex].text.replace(/^Interest:\s*/, '') : 'Best Overall Future';
      recBannerEl.innerHTML =
        'Based on your selection (<strong>' + escHtml(field === 'all' ? 'All Tech' : field) + '</strong> · <strong>' + escHtml(interestLabel) + '</strong>), your strongest match is <strong class="text-mint-deep dark:text-mint-accent">' + escHtml(best.title) + '</strong> — ' + escHtml(bestV.badge) + ' (' + bestV.score + '/100). ' + escHtml(bestV.future);
    }

    recGridEl.innerHTML = top.map(function (r, idx) {
      var v = buildJobVerdict(r);
      var isCmp = state.comparedIds.indexOf(r.id) !== -1;
      return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-xl flex flex-col justify-between gap-md hover:border-mint-accent transition-colors duration-state-change">' +
        '<div class="flex flex-col gap-sm">' +
          '<div class="flex items-center justify-between gap-xs">' +
            '<span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent">#' + (idx + 1) + ' MATCH</span>' +
            '<span class="px-sm py-0.5 rounded-full font-mono text-[10px] ' + v.tone + '">' + escHtml(v.badge) + '</span>' +
          '</div>' +
          '<h3 class="font-headline text-headline-md">' + escHtml(r.title) + '</h3>' +
          '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">' + escHtml(v.future) + '</p>' +
          '<div class="grid grid-cols-2 gap-xs pt-sm border-t border-light-border dark:border-dark-border font-mono text-mono-sm tabular-nums">' +
            '<div><span class="block text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Median Pay</span><strong>' + escHtml(r.salary_label) + '</strong></div>' +
            '<div><span class="block text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">YoY Growth</span><strong class="text-mint-deep dark:text-mint-accent">' + escHtml(r.yoy_label) + '</strong></div>' +
            '<div><span class="block text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Auto Risk</span><strong>' + r.automation_exposure + ' / 100</strong></div>' +
            '<div><span class="block text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">Durability</span><strong>' + escHtml(r.halflife_label) + '</strong></div>' +
          '</div>' +
        '</div>' +
        '<div class="flex items-center justify-between gap-xs pt-sm border-t border-light-border dark:border-dark-border">' +
          '<button type="button" data-rec-inspect="' + escHtml(r.id) + '" class="font-label text-label-sm text-mint-deep dark:text-mint-accent hover:underline">Inspect Scope →</button>' +
          '<button type="button" data-rec-compare="' + escHtml(r.id) + '" class="px-sm py-xs rounded-full ' + (isCmp ? 'border border-mint-accent bg-mint-tint text-on-mint-tint' : 'border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card hover:border-mint-accent') + ' font-label text-label-sm">' + (isCmp ? 'Comparing ✓' : '+ Compare') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');

    recGridEl.querySelectorAll('[data-rec-inspect]').forEach(function (btn) {
      btn.addEventListener('click', function () { openRoleDetail(btn.getAttribute('data-rec-inspect')); });
    });
    recGridEl.querySelectorAll('[data-rec-compare]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        toggleCompareId(btn.getAttribute('data-rec-compare'));
        renderRecommendedJobs();
      });
    });
  }

  if (recFieldEl) recFieldEl.addEventListener('change', function () { renderRecommendedJobs(); playTik('detent'); });
  if (recInterestEl) recInterestEl.addEventListener('change', function () { renderRecommendedJobs(); playTik('detent'); });
  renderRecommendedJobs();

  // =========================================================================
  // 10. REPORTS, DOWNLOADS & LIVE DATA PIPELINE PANEL (Page 07)
  // =========================================================================
  var bBtn = document.getElementById('briefing-toggle');
  var bBody = document.getElementById('briefing-body');
  if (bBtn && bBody) {
    bBtn.addEventListener('click', function () {
      var isHidden = bBody.hidden;
      bBody.hidden = !isHidden;
      bBtn.textContent = isHidden ? 'Hide Briefing' : 'Read Briefing';
      if (isHidden && state.reportsData.length) {
        var latest = state.reportsData.find(function (r) { return r.is_latest; }) || state.reportsData[0];
        var findingsHtml = (latest.key_findings || []).map(function (f) {
          return '<li class="flex items-start gap-xs"><span class="w-1.5 h-1.5 rounded-full bg-mint-accent mt-2 shrink-0"></span><span>' + escHtml(f) + '</span></li>';
        }).join('');
        bBody.innerHTML = '<div class="flex flex-col gap-md"><div class="flex items-center justify-between gap-sm"><strong class="font-title text-title-md">' + escHtml(latest.title) + '</strong>' + provBadge(latest.provenance) + '</div><p>' + escHtml(latest.summary) + '</p><ul class="flex flex-col gap-xs">' + findingsHtml + '</ul><button type="button" id="open-full-briefing-btn" class="self-start font-label text-label-sm text-mint-deep dark:text-mint-accent hover:underline">Open Full Briefing &amp; Sources →</button></div>';
        var fullBtn = document.getElementById('open-full-briefing-btn');
        if (fullBtn) fullBtn.addEventListener('click', function () { openReportModal(latest.id); });
      }
    });
  }

  function renderReportsArchive() {
    var grid = document.getElementById('reports-archive-grid');
    if (!grid || !state.reportsData.length) return;
    var archived = state.reportsData.filter(function (r) { return !r.is_latest; });
    grid.innerHTML = archived.map(function (rep) {
      return '<div class="rounded-xl border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-xl flex flex-col justify-between gap-md">' +
        '<div>' +
          '<div class="flex items-center justify-between gap-xs"><span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent">' + escHtml(rep.edition) + '</span>' + provBadge(rep.provenance) + '</div>' +
          '<h3 class="font-title text-title-md mt-xs">' + escHtml(rep.title) + '</h3>' +
          '<p class="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-xs">' + escHtml(rep.subtitle) + '</p>' +
        '</div>' +
        '<div class="flex flex-wrap items-center justify-between gap-xs pt-sm border-t border-light-border dark:border-dark-border">' +
          '<button type="button" data-read-report="' + escHtml(rep.id) + '" class="font-label text-label-sm text-mint-deep dark:text-mint-accent hover:underline">Read Edition →</button>' +
          '<div class="flex items-center gap-xs font-mono text-[11px]">' +
            '<a href="/api/reports/' + encodeURIComponent(rep.id) + '/download?format=md" class="hover:text-mint-deep dark:hover:text-mint-accent">MD</a>' +
            '<span>·</span>' +
            '<a href="/api/reports/' + encodeURIComponent(rep.id) + '/download?format=csv" class="hover:text-mint-deep dark:hover:text-mint-accent">CSV</a>' +
            '<span>·</span>' +
            '<a href="/api/reports/' + encodeURIComponent(rep.id) + '/download?format=json" class="hover:text-mint-deep dark:hover:text-mint-accent">JSON</a>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
    grid.querySelectorAll('[data-read-report]').forEach(function (btn) {
      btn.addEventListener('click', function () { openReportModal(btn.getAttribute('data-read-report')); });
    });
  }

  function renderPipelinePanel() {
    var panel = document.getElementById('pipeline-status-panel');
    if (!panel || !state.pipelineData) return;
    var pd = state.pipelineData;
    var runs = pd.runs || [];
    var obs = pd.observations || [];
    var lastTime = pd.lastRefreshAt ? new Date(pd.lastRefreshAt).toLocaleString() : 'Never yet';

    var obsHtml = obs.length
      ? '<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-xs">' + obs.slice(0, 6).map(function (o) {
          return '<div class="rounded-lg border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card p-sm flex flex-col gap-0.5">' +
            '<div class="flex items-center justify-between gap-xs"><span class="font-mono text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">' + escHtml(o.source) + '</span>' + provBadge('LIVE') + '</div>' +
            '<span class="font-label text-label-sm truncate">' + escHtml(o.metric_label) + '</span>' +
            '<span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent tabular-nums">' + (o.metric_value !== null ? Number(o.metric_value).toLocaleString() : escHtml(o.metric_text || '—')) + '</span>' +
          '</div>';
        }).join('') + '</div>'
      : '<p class="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">No live external API observations stored yet. Click <strong>Refresh Public APIs</strong> to pull from Remotive, Stack Exchange, BLS v2, and GitHub (requires internet).</p>';

    var runsHtml = runs.length
      ? '<div class="flex flex-col gap-xs">' + runs.slice(0, 4).map(function (r) {
          return '<div class="flex flex-wrap items-center justify-between gap-sm font-mono text-[11px] py-1 border-b border-light-border dark:border-dark-border">' +
            '<span>#' + r.id + ' · ' + escHtml(r.trigger_type) + ' · <strong>' + escHtml(r.status) + '</strong></span>' +
            '<span>' + r.sources_succeeded.length + '/' + r.sources_attempted.length + ' sources · ' + r.observations_written + ' obs · ' + escHtml((r.finished_at || r.started_at || '').slice(11, 19)) + ' UTC</span>' +
          '</div>';
        }).join('') + '</div>'
      : '';

    panel.innerHTML =
      '<div class="flex flex-wrap items-center justify-between gap-sm">' +
        '<div class="flex flex-wrap items-center gap-xs">' +
          '<span class="font-mono text-mono-sm text-mint-deep dark:text-mint-accent">DATA PROVENANCE:</span>' +
          provBadge('LIVE') + provBadge('HISTORICAL') + provBadge('FORECAST') + provBadge('DEMO') +
        '</div>' +
        '<button id="panel-refresh-btn" type="button" class="inline-flex items-center gap-xs px-md py-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-label text-label-sm">' +
          '<span class="material-symbols-outlined text-body-sm" aria-hidden="true">sync</span><span>Refresh Public APIs</span>' +
        '</button>' +
      '</div>' +
      '<div class="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">' +
        'Mode: <strong>' + escHtml(pd.dataMode) + '</strong> · Last Refresh: <strong>' + escHtml(lastTime) + '</strong> · Status: <strong>' + escHtml(pd.lastRefreshStatus) + '</strong> · Schedule: every ' + pd.scheduleIntervalHours + 'h' +
      '</div>' +
      obsHtml +
      runsHtml;

    var prBtn = document.getElementById('panel-refresh-btn');
    if (prBtn) prBtn.addEventListener('click', triggerManualRefresh);
  }

  // =========================================================================
  // 11. GENERIC SECTION SUB-PAGE SWITCHER (Original exact)
  // =========================================================================
  var subGroupNames = { roles: 'Roles', trends: 'Trends', skills: 'Skills', industries: 'Industries', reports: 'Reports' };
  function activateSubtab(group, idxStr, silent) {
    var targetTab = document.querySelector('[data-subtab="' + group + '"][data-subidx="' + idxStr + '"]');
    if (!targetTab) return;
    document.querySelectorAll('[data-subtab="' + group + '"]').forEach(function (t) {
      var active = t === targetTab;
      t.setAttribute('aria-selected', active ? 'true' : 'false');
      t.className = active
        ? 'px-md py-xs rounded-full font-label text-label-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary transition-colors duration-state-change'
        : 'px-md py-xs rounded-full font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant transition-colors duration-state-change';
    });
    document.querySelectorAll('[data-subpanel="' + group + '"]').forEach(function (panel) {
      var match = panel.getAttribute('data-subidx') === String(idxStr);
      panel.classList.toggle('hidden', !match);
      if (match && !panel.classList.contains('grid')) panel.classList.add('flex');
    });
    var statusEl = document.querySelector('[data-substatus="' + group + '"]');
    if (statusEl) {
      var labelText = (targetTab.textContent || '').replace(/^\d+\s*·\s*/, '');
      statusEl.textContent = (subGroupNames[group] || group) + ' Page 0' + (Number(idxStr) + 1) + ' / 03 · ' + labelText;
    }
    if (!silent) playTik('detent');
  }

  document.querySelectorAll('[data-subtab]').forEach(function (tab) {
    tab.addEventListener('click', function () {
      activateSubtab(tab.getAttribute('data-subtab'), tab.getAttribute('data-subidx'), false);
    });
  });

  var openMethLink = document.getElementById('open-methodology-link');
  if (openMethLink) {
    openMethLink.addEventListener('click', function (e) {
      e.preventDefault();
      activateSubtab('reports', '2', true);
      jumpToCard('reports-about');
    });
  }

  // =========================================================================
  // 12. CARD-PAGE SCROLL RAIL (Original exact scrubbing, hold-repeat, popup)
  // =========================================================================
  var railDots = Array.prototype.slice.call(document.querySelectorAll('.rail-dot'));
  var pageCards = Array.prototype.slice.call(document.querySelectorAll('.page-card'));
  var lastPageId = pageCards.length ? pageCards[0].getAttribute('id') : null;
  var manualLockUntil = 0;
  var scrollTickPending = false;

  function triggerCardPopup(el) {
    if (!el) return;
    el.classList.remove('is-card-popup');
    void el.offsetWidth;
    el.classList.add('is-card-popup');
  }

  function setActiveRail(id, shouldPlayTik) {
    if (!id) return;
    var changed = lastPageId !== null && id !== lastPageId;
    if (shouldPlayTik && changed) {
      playTik('page');
      triggerCardPopup(document.getElementById(id));
    }
    lastPageId = id;
    railDots.forEach(function (dot) {
      var active = dot.getAttribute('data-page') === id;
      if (active) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
      dot.className = active
        ? 'rail-dot relative w-8 h-8 rounded-full flex items-center justify-center font-mono text-mono-sm bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
        : 'rail-dot relative w-8 h-8 rounded-full flex items-center justify-center font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface';
    });
  }

  function jumpToCard(targetId) {
    var targetEl = targetId ? document.getElementById(targetId) : null;
    if (!targetEl) return;
    manualLockUntil = Date.now() + 700;
    setActiveRail(targetId, true);
    triggerCardPopup(targetEl);
    var headerOffset = 88;
    var targetTop = Math.max(0, targetEl.getBoundingClientRect().top + window.scrollY - headerOffset);
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: targetTop, behavior: reduceMotion ? 'auto' : 'smooth' });
    if (history && history.replaceState) {
      try { history.replaceState(null, '', '#' + targetId); } catch (err) {}
    }
  }

  function stepCard(delta) {
    if (!pageCards.length) return;
    var idx = pageCards.findIndex(function (c) { return c.getAttribute('id') === lastPageId; });
    if (idx === -1) idx = 0;
    var nextIdx = Math.max(0, Math.min(pageCards.length - 1, idx + delta));
    jumpToCard(pageCards[nextIdx].getAttribute('id'));
  }

  var railNav = document.getElementById('card-rail-nav');
  var railPrevBtn = document.getElementById('rail-prev-btn');
  var railNextBtn = document.getElementById('rail-next-btn');
  var railScrubbing = false;
  var railDidDrag = false;
  var suppressRailClick = false;
  var railStartY = 0;

  function attachHoldRepeat(btn, delta) {
    if (!btn) return;
    var holdDelay = null;
    var holdInterval = null;
    function clearHold() {
      if (holdDelay) { clearTimeout(holdDelay); holdDelay = null; }
      if (holdInterval) { clearInterval(holdInterval); holdInterval = null; }
    }
    btn.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      e.stopPropagation();
      clearHold();
      stepCard(delta);
      holdDelay = setTimeout(function () {
        holdInterval = setInterval(function () { stepCard(delta); }, 260);
      }, 320);
    });
    btn.addEventListener('pointerup', clearHold);
    btn.addEventListener('pointercancel', clearHold);
    btn.addEventListener('pointerleave', clearHold);
  }
  attachHoldRepeat(railPrevBtn, -1);
  attachHoldRepeat(railNextBtn, 1);

  railDots.forEach(function (dot) {
    dot.setAttribute('draggable', 'false');
    dot.addEventListener('click', function (e) {
      if (suppressRailClick) { e.preventDefault(); suppressRailClick = false; return; }
      var targetId = dot.getAttribute('data-page');
      if (!targetId) return;
      e.preventDefault();
      jumpToCard(targetId);
    });
  });

  var lastRailWheel = 0;
  if (railNav) {
    railNav.addEventListener('dragstart', function (e) { e.preventDefault(); });
    function scrubToClientY(clientY) {
      if (!railDots.length || !pageCards.length) return;
      var firstRect = railDots[0].getBoundingClientRect();
      var lastRect = railDots[railDots.length - 1].getBoundingClientRect();
      var minY = firstRect.top + firstRect.height * 0.5;
      var maxY = lastRect.bottom - lastRect.height * 0.5;
      var span = Math.max(1, maxY - minY);
      var ratio = Math.max(0, Math.min(1, (clientY - minY) / span));
      var maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      manualLockUntil = Date.now() + 250;
      window.scrollTo({ top: ratio * maxScroll, behavior: 'auto' });
      var cardIdx = Math.min(pageCards.length - 1, Math.max(0, Math.round(ratio * (pageCards.length - 1))));
      setActiveRail(pageCards[cardIdx].getAttribute('id'), true);
    }
    railNav.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;
      if (e.target && e.target.closest && e.target.closest('#rail-prev-btn, #rail-next-btn')) return;
      railScrubbing = true; railDidDrag = false; suppressRailClick = false; railStartY = e.clientY;
      if (railNav.setPointerCapture) { try { railNav.setPointerCapture(e.pointerId); } catch (err) {} }
    });
    railNav.addEventListener('pointermove', function (e) {
      if (!railScrubbing) return;
      if (!railDidDrag && Math.abs(e.clientY - railStartY) > 4) {
        railDidDrag = true; suppressRailClick = true; railNav.classList.add('is-scrubbing');
      }
      if (railDidDrag) scrubToClientY(e.clientY);
    });
    function endRailScrub(e) {
      if (!railScrubbing) return;
      railScrubbing = false;
      railNav.classList.remove('is-scrubbing');
      if (railNav.releasePointerCapture && e && e.pointerId !== undefined) {
        try { railNav.releasePointerCapture(e.pointerId); } catch (err) {}
      }
      if (railDidDrag) {
        scrubToClientY(e.clientY);
        setTimeout(function () { suppressRailClick = false; }, 60);
      }
      railDidDrag = false;
    }
    railNav.addEventListener('pointerup', endRailScrub);
    railNav.addEventListener('pointercancel', endRailScrub);
    railNav.addEventListener('wheel', function (e) {
      e.preventDefault();
      var now = Date.now();
      if (now - lastRailWheel < 220) return;
      lastRailWheel = now;
      stepCard(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
  }

  function syncRailFromScroll() {
    scrollTickPending = false;
    if (Date.now() < manualLockUntil || !pageCards.length) return;
    var docBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 24;
    if (docBottom) { setActiveRail(pageCards[pageCards.length - 1].getAttribute('id'), true); return; }
    var focusY = Math.min(window.innerHeight * 0.35, 320);
    var activeId = pageCards[0].getAttribute('id');
    for (var i = 0; i < pageCards.length; i++) {
      var rect = pageCards[i].getBoundingClientRect();
      if (rect.top <= focusY) activeId = pageCards[i].getAttribute('id');
      else break;
    }
    setActiveRail(activeId, true);
  }

  if (railDots.length && pageCards.length) {
    window.addEventListener('scroll', function () {
      if (!scrollTickPending) { scrollTickPending = true; requestAnimationFrame(syncRailFromScroll); }
    }, { passive: true });
    syncRailFromScroll();
  }

  // =========================================================================
  // 13. HERO ROTATING SKILL TICKER & LIVE PULSE HORIZON (Original exact)
  // =========================================================================
  var rotatingSkillEl = document.getElementById('hero-rotating-skill');
  var prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (rotatingSkillEl && !prefersReducedMotion) {
    var skillIdx = 0;
    setInterval(function () {
      var list = state.rotatingSkills.length ? state.rotatingSkills : ['AI Systems'];
      skillIdx = (skillIdx + 1) % list.length;
      rotatingSkillEl.classList.remove('animate-skill-swap');
      void rotatingSkillEl.offsetWidth;
      rotatingSkillEl.textContent = list[skillIdx];
      rotatingSkillEl.classList.add('animate-skill-swap');
    }, 2800);
  }

  var horizonBtns = document.querySelectorAll('.hero-horizon-btn');
  var heroVelocityVal = document.getElementById('hero-velocity-val');
  var heroIndexVal = document.getElementById('hero-index-val');
  var heroPulseCurve = document.getElementById('hero-pulse-curve');
  var heroPulseDot = document.getElementById('hero-pulse-dot');
  var heroPulseProv = document.getElementById('hero-pulse-prov');
  var heroOrbitRing = heroPulseCurve ? heroPulseCurve.previousElementSibling : null;

  function applyHeroHorizon(key, silent) {
    var d = state.heroHorizonData[key];
    if (!d) return;
    state.heroHorizon = key;
    horizonBtns.forEach(function (b) {
      var active = b.getAttribute('data-horizon') === key;
      b.setAttribute('aria-selected', active ? 'true' : 'false');
      b.className = active
        ? 'hero-horizon-btn px-sm py-xs rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary font-mono text-mono-sm transition-colors duration-state-change'
        : 'hero-horizon-btn px-sm py-xs rounded-full text-light-on-surface-variant dark:text-dark-on-surface-variant font-mono text-mono-sm transition-colors duration-state-change';
    });
    if (heroVelocityVal) heroVelocityVal.textContent = d.velocity;
    if (heroIndexVal) heroIndexVal.textContent = d.index;
    if (heroPulseProv) heroPulseProv.textContent = '· ' + (d.provenance === 'FORECAST' ? 'Forecast' : (d.provenance === 'HISTORICAL' ? 'Historical' : 'Demo'));
    if (heroPulseCurve) {
      heroPulseCurve.setAttribute('d', d.path);
      heroPulseCurve.classList.remove('animate-curve');
      void heroPulseCurve.offsetWidth;
      heroPulseCurve.classList.add('animate-curve');
    }
    if (heroPulseDot) { heroPulseDot.setAttribute('cx', d.cx); heroPulseDot.setAttribute('cy', d.cy); }
    if (heroOrbitRing) { heroOrbitRing.setAttribute('cx', d.cx); heroOrbitRing.setAttribute('cy', d.cy); }
    if (!silent) playTik('detent');
  }

  horizonBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      applyHeroHorizon(btn.getAttribute('data-horizon'), false);
    });
  });

  // Hero SVG hover tooltip
  var heroSvg = document.getElementById('hero-pulse-svg');
  var heroTip = document.getElementById('hero-curve-tooltip');
  if (heroSvg && heroTip) {
    heroSvg.addEventListener('pointermove', function (e) {
      var d = state.heroHorizonData[state.heroHorizon];
      if (!d) return;
      var parentRect = heroSvg.parentElement.getBoundingClientRect();
      var x = e.clientX - parentRect.left;
      var y = e.clientY - parentRect.top;
      heroTip.textContent = state.heroHorizon + ' · ' + d.velocity + ' · ' + d.index + ' (' + d.provenance + ')';
      heroTip.style.left = Math.max(96, Math.min(parentRect.width - 96, x)) + 'px';
      heroTip.style.top = (y < 48 ? y + 48 : y - 6) + 'px';
      heroTip.hidden = false;
    });
    heroSvg.addEventListener('pointerleave', function () { heroTip.hidden = true; });
  }

  // Update marquee with real trending skills (keeps seamless duplicate loop!)
  function renderMarquee(tickerSkills) {
    var root = document.getElementById('marquee-track-root');
    if (!root || !tickerSkills || !tickerSkills.length) return;
    var itemsHtml = tickerSkills.slice(0, 7).map(function (s, i) {
      var dot = i === 0 ? '<span class="w-2 h-2 rounded-full bg-mint-accent"></span> ' : '';
      var metric = s.liveMentions
        ? Number(s.liveMentions).toLocaleString() + ' live'
        : (s.yoyChange >= 20 ? '+' + s.yoyChange.toFixed(1) + '%' : s.demandIndex + ' idx');
      return '<span class="inline-flex items-center gap-xs font-mono text-mono-sm">' + dot + escHtml(s.tickerLabel) + ' <strong class="text-mint-deep dark:text-mint-accent">' + escHtml(metric) + '</strong></span>';
    }).join('<span class="text-light-border dark:text-dark-border">/</span>');
    root.innerHTML =
      '<div class="flex items-center gap-lg shrink-0 px-md">' + itemsHtml + '</div>' +
      '<div class="flex items-center gap-lg shrink-0 px-md" aria-hidden="true">' + itemsHtml + '</div>';
  }

  // =========================================================================
  // 14. MANUAL DATA REFRESH & FULL API HYDRATION
  // =========================================================================
  var isRefreshing = false;
  async function triggerManualRefresh() {
    if (isRefreshing) return;
    isRefreshing = true;
    var icon = document.getElementById('hero-refresh-icon');
    var statusEl = document.getElementById('live-status-text');
    if (icon) icon.classList.add('nx-spin');
    if (statusEl) statusEl.textContent = 'Syncing APIs…';
    playTik('detent');
    try {
      var res = await fetch('/api/pipeline/refresh', { method: 'POST', headers: { Accept: 'application/json' } });
      await res.json();
      await hydrateAll();
    } catch (err) {
      if (statusEl) statusEl.textContent = 'Public · Demo';
    } finally {
      isRefreshing = false;
      if (icon) icon.classList.remove('nx-spin');
    }
  }

  var heroRefreshBtn = document.getElementById('hero-refresh-btn');
  if (heroRefreshBtn) heroRefreshBtn.addEventListener('click', triggerManualRefresh);

  async function hydrateAll() {
    try {
      var results = await Promise.all([
        apiGet('/api/overview'),
        apiGet('/api/roles'),
        apiGet('/api/skills'),
        apiGet('/api/industries'),
        apiGet('/api/transitions'),
        apiGet('/api/reports'),
        apiGet('/api/pipeline/status')
      ]);

      var overview = results[0];
      var rolesRes = results[1];
      var skillsRes = results[2];
      var industriesRes = results[3];
      var transitionsRes = results[4];
      var reportsRes = results[5];
      var pipelineRes = results[6];

      // Header status badge — strictly truthful!
      var liveStatusText = document.getElementById('live-status-text');
      if (liveStatusText && overview.meta) {
        liveStatusText.textContent = overview.meta.dataMode === 'HYBRID_LIVE_AND_DEMO'
          ? 'Public · Live + Demo'
          : 'Public · Demo';
      }

      if (overview.horizons) {
        state.heroHorizonData = overview.horizons;
        applyHeroHorizon(state.heroHorizon, true);
      }
      if (Array.isArray(overview.rotatingSkills) && overview.rotatingSkills.length) {
        state.rotatingSkills = overview.rotatingSkills;
      }
      if (Array.isArray(overview.tickerSkills) && overview.tickerSkills.length) {
        renderMarquee(overview.tickerSkills);
      }

      if (Array.isArray(rolesRes.roles) && rolesRes.roles.length) {
        state.allRoles = rolesRes.roles;
        if (arcStage) {
          arcStage.innerHTML = state.allRoles.map(function (r, idx) { return buildRoleCardHtml(r, idx); }).join('');
          cards = Array.prototype.slice.call(arcStage.querySelectorAll('.role-card'));
          bindRoleCardListeners();
          filterCards();
        }
        renderCompare();
        renderDirectoryAndNotes();
        renderRecommendedJobs();
        var cmpProv = document.getElementById('compare-provenance-label');
        if (cmpProv) {
          var hasLive = state.allRoles.some(function (r) { return r.live_postings_count !== null; });
          cmpProv.textContent = hasLive ? 'Hybrid Live Samples + Demo Baseline' : 'Illustrative Demo Baseline';
        }
      }

      state.skillsData = skillsRes;
      renderSkills();

      state.industriesData = industriesRes.industries || [];
      updateIndustryView(state.activeIndId);
      renderIndustryMatrix();

      state.transitionsData = transitionsRes.transitions || [];
      updateSim();
      renderRoadmaps();

      state.reportsData = reportsRes.reports || [];
      renderReportsArchive();

      state.pipelineData = pipelineRes;
      renderPipelinePanel();

      await loadAndRenderTrends();
    } catch (err) {
      // Static Stitch fallback stays intact and interactive if backend is unreachable
      console.warn('[NEXORA] Hydration warning:', err);
    }
  }

  hydrateAll();
})();
