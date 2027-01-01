'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { linearRegression, holtDampedSmooth, forecastSeries, buildSvgPath, computeCagr } = require('../src/lib/forecasting');

test('linearRegression computes exact slope and intercept on linear series', () => {
  const pts = [
    { x: 0, y: 10 },
    { x: 1, y: 15 },
    { x: 2, y: 20 },
    { x: 3, y: 25 }
  ];
  const reg = linearRegression(pts);
  assert.ok(Math.abs(reg.slope - 5) < 1e-6);
  assert.ok(Math.abs(reg.intercept - 10) < 1e-6);
  assert.ok(Math.abs(reg.rSquared - 1) < 1e-6);
});

test('holtDampedSmooth tracks upward trend with damping', () => {
  const smooth = holtDampedSmooth([50, 54, 58, 63, 67, 72]);
  assert.ok(smooth.level > 68);
  assert.ok(smooth.trend > 0);
  assert.equal(smooth.fitted.length, 6);
});

test('forecastSeries generates ordered future quarters with widening 80% & 95% confidence bands', () => {
  const history = [
    { period_label: '2025 Q1', period_index: 0, value: 80, source: 'test', provenance: 'DEMO' },
    { period_label: '2025 Q2', period_index: 1, value: 82, source: 'test', provenance: 'DEMO' },
    { period_label: '2025 Q3', period_index: 2, value: 85, source: 'test', provenance: 'DEMO' },
    { period_label: '2025 Q4', period_index: 3, value: 87, source: 'test', provenance: 'DEMO' },
    { period_label: '2026 Q1', period_index: 4, value: 90, source: 'test', provenance: 'DEMO' }
  ];
  const fc = forecastSeries(history, { horizonSteps: 8 });
  assert.equal(fc.history.length, 5);
  assert.equal(fc.projections.length, 8);
  assert.equal(fc.projections[0].period_label, '2026 Q2');
  assert.equal(fc.projections[7].period_label, '2028 Q1');
  assert.ok(fc.projections.every((p) => p.provenance === 'FORECAST'));
  const w1 = fc.projections[0].upper80 - fc.projections[0].lower80;
  const w8 = fc.projections[7].upper80 - fc.projections[7].lower80;
  assert.ok(w8 > w1, 'prediction interval should widen with forecast horizon');
  assert.ok(fc.projections[7].upper95 > fc.projections[7].upper80);
});

test('buildSvgPath returns valid SVG cubic path and coordinates', () => {
  const res = buildSvgPath([
    { value: 70, period_label: '2025 Q1' },
    { value: 80, period_label: '2025 Q2' },
    { value: 90, period_label: '2025 Q3' }
  ], 600, 180, 12, 16);
  assert.ok(res.d.startsWith('M '));
  assert.ok(res.d.includes('C '));
  assert.equal(res.coords.length, 3);
});

test('computeCagr computes accurate compound annual growth', () => {
  const cagr = computeCagr(100, 121, 2);
  assert.ok(Math.abs(cagr - 10) < 1e-6);
});
