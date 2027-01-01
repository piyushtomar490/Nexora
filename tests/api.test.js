'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../server');

async function startTestServer() {
  const { server, db } = createServer({ dbPath: ':memory:' });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  return { server, db, baseUrl };
}

test('NEXORA API & static routes preserve open zero-auth access and full functionality', async (t) => {
  const { server, db, baseUrl } = await startTestServer();
  t.after(() => {
    server.close();
    db.close();
  });

  // 1. Health & open zero-auth assertion
  const health = await fetch(`${baseUrl}/api/health`).then((r) => r.json());
  assert.equal(health.ok, true);
  assert.equal(health.authRequired, false);
  assert.equal(health.publicAccess, true);

  // 2. Overview endpoint
  const overview = await fetch(`${baseUrl}/api/overview`).then((r) => r.json());
  assert.ok(overview.horizons['2026']);
  assert.ok(overview.horizons['2027']);
  assert.ok(overview.horizons['2030']);
  assert.ok(overview.tickerSkills.length >= 5);

  // 3. Roles search, filter, sort & detail
  const rolesAll = await fetch(`${baseUrl}/api/roles`).then((r) => r.json());
  assert.equal(rolesAll.count, 10);

  const rolesAi = await fetch(`${baseUrl}/api/roles?domain=AI&sort=salary`).then((r) => r.json());
  assert.ok(rolesAi.count >= 2);
  assert.ok(rolesAi.roles[0].salary_median >= rolesAi.roles[1].salary_median);

  const rolesRust = await fetch(`${baseUrl}/api/roles?q=rust`).then((r) => r.json());
  assert.ok(rolesRust.count >= 2);

  const roleDetail = await fetch(`${baseUrl}/api/roles/ai-systems`).then((r) => r.json());
  assert.equal(roleDetail.role.title, 'AI Systems Engineer');
  assert.ok(roleDetail.forecast.projections.length > 0);

  // 4. Compare endpoint
  const cmp = await fetch(`${baseUrl}/api/compare?ids=ai-systems,platform-infra,cloud-sec`).then((r) => r.json());
  assert.equal(cmp.roles.length, 3);
  assert.equal(cmp.winners.salary, 212000);
  assert.equal(cmp.winners.lowestAutomation, 16);

  // 5. Trends & real forecasting endpoint
  const trends2030 = await fetch(`${baseUrl}/api/trends?series=market_demand_index&horizon=2030`).then((r) => r.json());
  assert.equal(trends2030.forecast.history.length, 20);
  assert.equal(trends2030.forecast.projections.length, 16);
  assert.ok(trends2030.forecast.svg.bandPath.startsWith('M '));
  assert.ok(trends2030.forecast.model.rSquared > 0.8);

  // 6. Skills & combos endpoint
  const skills = await fetch(`${baseUrl}/api/skills`).then((r) => r.json());
  assert.ok(skills.skills.length >= 10);
  assert.ok(skills.combos.length >= 4);

  // 7. Industries & Transitions
  const inds = await fetch(`${baseUrl}/api/industries`).then((r) => r.json());
  assert.equal(inds.industries.length, 4);

  const trans = await fetch(`${baseUrl}/api/transitions?from=be&to=sec`).then((r) => r.json());
  assert.equal(trans.active.to_label, 'Cloud Security Architect');
  assert.ok(trans.active.roadmap.length >= 3);

  // 8. Public Reports & Downloads (MD, CSV, JSON)
  const reports = await fetch(`${baseUrl}/api/reports`).then((r) => r.json());
  assert.equal(reports.reports.length, 4);

  const dlMd = await fetch(`${baseUrl}/api/reports/q4-2026-index/download?format=md`);
  assert.equal(dlMd.status, 200);
  assert.ok((await dlMd.text()).includes('Q4 2026 Global Engineering & AI Labor Index'));

  const dlCsv = await fetch(`${baseUrl}/api/reports/q4-2026-index/download?format=csv`);
  assert.equal(dlCsv.status, 200);
  assert.ok((await dlCsv.text()).includes('ai-systems,AI Systems Engineer'));

  const dlJson = await fetch(`${baseUrl}/api/reports/q4-2026-index/download?format=json`);
  assert.equal(dlJson.status, 200);
  const jsonPayload = await dlJson.json();
  assert.equal(jsonPayload.report.id, 'q4-2026-index');
  assert.ok(jsonPayload.snapshot.roles.length === 10);

  // 9. Pipeline status
  const pStatus = await fetch(`${baseUrl}/api/pipeline/status`).then((r) => r.json());
  assert.equal(pStatus.dataMode, 'DEMO_BASELINE');

  // 10. Exact HTML pages & animations preserved verbatim
  const indexHtml = await fetch(`${baseUrl}/`).then((r) => r.text());
  for (const kf of ['nexoraEnter', 'plateSlideIn', 'marqueeScroll', 'pulseBeacon', 'drawCurve', 'skillFadeUp', 'orbitSpin', 'cardPopup']) {
    assert.ok(indexHtml.includes(`@keyframes ${kf}`), `missing exact keyframe: ${kf}`);
  }
  assert.ok(indexHtml.includes('id="card-rail-nav"'));
  assert.ok(indexHtml.includes('class="arc-stage"'));
  assert.ok(indexHtml.includes('prefers-reduced-motion: reduce'));

  // 11. Loading page
  const loadingRes = await fetch(`${baseUrl}/loading.html`);
  assert.equal(loadingRes.status, 200);
  const loadingHtml = await loadingRes.text();
  assert.ok(loadingHtml.includes('Enter</span>'));

  // 12. 404 Stitch page served for unknown routes
  const missingRes = await fetch(`${baseUrl}/does-not-exist-route`);
  assert.equal(missingRes.status, 404);
  const missingHtml = await missingRes.text();
  assert.ok(missingHtml.includes('HTTP 404 · Page Not Found'));
  assert.ok(missingHtml.includes('Not all who wander are lost'));

  // 13. Path traversal blocked safely
  const travRes = await fetch(`${baseUrl}/..%2Fserver.js`);
  assert.equal(travRes.status, 404);
});
