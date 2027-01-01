'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server');
const { buildCsvExport } = require('../src/lib/reportBuilder');

async function startTestServer() {
  const { server, db } = createServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return { server, db, baseUrl: `http://127.0.0.1:${port}` };
}

test('Security hardening: headers, URL validation, ID guards, CORS, rate limit, CSV safety', async (t) => {
  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  // 1. Security headers present on HTML and API responses
  const home = await fetch(`${baseUrl}/`);
  assert.equal(home.status, 200);
  assert.equal(home.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(home.headers.get('x-frame-options'), 'DENY');
  assert.ok(home.headers.get('content-security-policy')?.includes("frame-ancestors 'none'"));
  assert.ok(home.headers.get('referrer-policy'));
  assert.ok(home.headers.get('permissions-policy'));
  assert.equal(home.headers.get('cross-origin-opener-policy'), 'same-origin');

  // 2. Malformed percent-encoding does not crash server
  const badPct = await fetch(`${baseUrl}/%E0%A4%A`);
  assert.equal(badPct.status, 400);

  // 3. Null byte rejected
  const nullByte = await fetch(`${baseUrl}/index.html%00.png`);
  assert.equal(nullByte.status, 400);

  // 4. Dotfile & path traversal blocked
  assert.equal((await fetch(`${baseUrl}/.env`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/.git/config`)).status, 404);
  assert.equal((await fetch(`${baseUrl}/..%2Fpackage.json`)).status, 404);

  // 5. Prototype pollution attempts on allowlisted params
  const protoSort = await fetch(`${baseUrl}/api/roles?sort=__proto__`);
  assert.equal(protoSort.status, 200);
  const ctorSort = await fetch(`${baseUrl}/api/roles?sort=constructor`);
  assert.equal(ctorSort.status, 200);
  const protoSeries = await fetch(`${baseUrl}/api/trends?series=toString&horizon=__proto__`);
  assert.equal(protoSeries.status, 200);

  // 6. Invalid IDs rejected (prevents header injection / unexpected lookups)
  assert.equal((await fetch(`${baseUrl}/api/roles/bad%0D%0AHeader`)).status, 400);
  assert.equal((await fetch(`${baseUrl}/api/reports/bad%22name/download?format=csv`)).status, 400);

  // 7. Cross-origin POST blocked (CSRF/abuse mitigation)
  const crossPost = await fetch(`${baseUrl}/api/ai/job-insight`, {
    method: 'POST',
    headers: { 'Origin': 'https://evil.example', 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: 'Developer' })
  });
  assert.equal(crossPost.status, 403);

  // 8. Wrong Content-Type rejected on POST
  const wrongCt = await fetch(`${baseUrl}/api/ai/job-insight`, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain' },
    body: 'hello'
  });
  assert.equal(wrongCt.status, 415);

  // 9. Oversized payload rejected (413)
  const bigBody = JSON.stringify({ query: 'a'.repeat(5000) });
  const bigRes = await fetch(`${baseUrl}/api/ai/job-insight`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: bigBody
  });
  assert.equal(bigRes.status, 413);

  // 10. AI endpoint rate limiting (max 10 req/min/IP)
  let got429 = false;
  for (let i = 0; i < 12; i++) {
    const r = await fetch(`${baseUrl}/api/ai/job-insight`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: 'Data Analyst' })
    });
    if (r.status === 429) {
      got429 = true;
      break;
    }
  }
  assert.equal(got429, true, 'expected 429 after exceeding AI rate limit');

  // 11. CSV formula injection neutralized
  db.prepare(`
    INSERT INTO roles (
      id, title, domain, domain_label, yoy_growth, salary_p25, salary_median, salary_p75,
      demand_index, skill_halflife, automation_exposure, opportunity_score, open_postings_demo,
      stack_json, keywords, trajectory_note, hiring_drivers_json, sparkline_json,
      provenance, is_featured, updated_at
    ) VALUES (
      'formula-test', '=CMD|" /C calc"!A0', 'AI', 'AI', 10, 1000, 2000, 3000,
      50, 2, 20, 50, 0, '["=SUM(1,2)"]', 'test', 'test', '[]', '[]', 'DEMO', 0, '2026-01-01'
    )
  `).run();
  const csv = buildCsvExport(db);
  assert.ok(csv.includes(`"'=CMD|`), 'leading = formula should be neutralized with single quote');
  assert.ok(csv.includes(`'=SUM(1,2)`), 'leading = inside stack should be neutralized');

  // 12. Server stays healthy after all hostile probes
  const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
  assert.equal(health.ok, true);
});
