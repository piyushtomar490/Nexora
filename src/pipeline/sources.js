'use strict';

/**
 * Public, zero-auth API adapters for real labor & technology observations.
 * Every fetch uses a strict timeout and never throws fabricated data on error.
 */

const FETCH_TIMEOUT_MS = Number(process.env.NEXORA_FETCH_TIMEOUT_MS || 7000);

async function fetchJsonWithTimeout(url, options = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': 'NEXORA-Career-Intelligence/1.0 (+public-open-research)',
        'Accept': 'application/json',
        ...(options.headers || {})
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Remotive Public Remote Software Jobs API (no key required).
 */
async function fetchRemotiveJobs() {
  const url = 'https://remotive.com/api/remote-jobs?category=software-dev&limit=100';
  const data = await fetchJsonWithTimeout(url);
  const jobs = Array.isArray(data.jobs) ? data.jobs : [];

  const rolePatterns = {
    'ai-systems': /\b(ai|ml|machine learning|llm|pytorch|cuda|inference)\b/i,
    'platform-infra': /\b(platform|infrastructure|devops|sre|kubernetes|terraform|cloud engineer)\b/i,
    'cloud-sec': /\b(security|zero[- ]trust|iam|appsec|cyber)\b/i,
    'full-stack': /\b(full[- ]?stack|react|typescript|next\.?js|frontend|front-end)\b/i,
    'dist-sys': /\b(distributed|rust|c\+\+|storage|database|consensus)\b/i,
    'mlops-eval': /\b(mlops|evaluation|evals|ray|observability|telemetry)\b/i,
    'ai-product': /\b(ai product|agent|rag|llm|full[- ]?stack.*ai)\b/i,
    'data-platform': /\b(data engineer|kafka|iceberg|spark|dbt|snowflake|sql)\b/i
  };

  const skillPatterns = {
    'python-pytorch': /\b(python|pytorch)\b/i,
    'ts-react': /\b(typescript|react)\b/i,
    'k8s-ebpf': /\b(kubernetes|k8s|ebpf)\b/i,
    'rust-async': /\brust\b/i,
    'llm-evals': /\b(llm|eval|evaluation)\b/i,
    'cloud-sec-skill': /\b(security|iam|zero[- ]trust)\b/i
  };

  const roleCounts = {};
  const skillCounts = {};
  for (const job of jobs) {
    const haystack = `${job.title || ''} ${(job.tags || []).join(' ')} ${(job.description || '').slice(0, 1200)}`;
    for (const [roleId, rx] of Object.entries(rolePatterns)) {
      if (rx.test(haystack)) roleCounts[roleId] = (roleCounts[roleId] || 0) + 1;
    }
    for (const [skillId, rx] of Object.entries(skillPatterns)) {
      if (rx.test(haystack)) skillCounts[skillId] = (skillCounts[skillId] || 0) + 1;
    }
  }

  return {
    source: 'Remotive Jobs API',
    url,
    totalSampled: jobs.length,
    roleCounts,
    skillCounts,
    sampleTitles: jobs.slice(0, 5).map((j) => ({ title: j.title, company: j.company_name, url: j.url }))
  };
}

/**
 * Stack Exchange Public API v2.3 tag volume (no key required, generous public quota).
 */
async function fetchStackExchangeTags() {
  const tags = ['python', 'rust', 'typescript', 'kubernetes', 'pytorch', 'reactjs', 'go', 'security'];
  const url = `https://api.stackexchange.com/2.3/tags/${tags.join(';')}/info?site=stackoverflow`;
  const data = await fetchJsonWithTimeout(url);
  const items = Array.isArray(data.items) ? data.items : [];
  const tagCounts = {};
  for (const item of items) {
    tagCounts[item.name] = item.count;
  }
  return {
    source: 'Stack Exchange API (Stack Overflow Tags)',
    url,
    tagCounts
  };
}

/**
 * U.S. Bureau of Labor Statistics (BLS) Public Data API v2 (no key required).
 * Series:
 *   CES5000000001 - Information Sector Employment (thousands)
 *   CES6054150001 - Computer Systems Design & Related Services Employment (thousands)
 */
async function fetchBlsEmployment() {
  const url = 'https://api.bls.gov/publicAPI/v2/timeseries/data/';
  const endYear = new Date().getFullYear();
  const startYear = endYear - 3;
  const data = await fetchJsonWithTimeout(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      seriesid: ['CES5000000001', 'CES6054150001'],
      startyear: String(startYear),
      endyear: String(endYear)
    })
  });

  if (data.status !== 'REQUEST_SUCCEEDED' || !data.Results || !Array.isArray(data.Results.series)) {
    throw new Error(`BLS status: ${data.status || 'UNKNOWN'}`);
  }

  const parsed = {};
  for (const s of data.Results.series) {
    const pts = (s.data || [])
      .filter((d) => /^M(0[1-9]|1[0-2])$/.test(d.period))
      .map((d) => ({
        year: Number(d.year),
        month: Number(d.period.slice(1)),
        period: `${d.year} ${d.period}`,
        value: Number(d.value)
      }))
      .sort((a, b) => a.year - b.year || a.month - b.month);
    if (pts.length) parsed[s.seriesID] = pts;
  }
  return {
    source: 'U.S. Bureau of Labor Statistics (BLS v2)',
    url,
    series: parsed
  };
}

/**
 * GitHub Public Search API (unauthenticated rate limit: 10 req/min).
 */
async function fetchGitHubMomentum() {
  const url = 'https://api.github.com/search/repositories?q=topic:llm-evaluation+stars:>50&sort=updated&per_page=1';
  const data = await fetchJsonWithTimeout(url, {
    headers: { 'Accept': 'application/vnd.github+json' }
  });
  return {
    source: 'GitHub Public Search API',
    url,
    llmEvalRepoCount: Number(data.total_count || 0)
  };
}

module.exports = {
  fetchRemotiveJobs,
  fetchStackExchangeTags,
  fetchBlsEmployment,
  fetchGitHubMomentum
};
