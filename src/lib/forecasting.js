'use strict';

/**
 * Statistical forecasting engine operating on historical time series stored in SQLite.
 * Combines Ordinary Least Squares (OLS) linear trend regression with damped Holt's
 * exponential smoothing and produces 80% / 95% prediction intervals.
 */

function linearRegression(points) {
  const n = points.length;
  if (n < 2) {
    const val = n === 1 ? points[0].value : 0;
    return { slope: 0, intercept: val, rSquared: 0, rmse: 0 };
  }
  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  for (const p of points) {
    sumX += p.x;
    sumY += p.y;
    sumXY += p.x * p.y;
    sumXX += p.x * p.x;
  }
  const denom = n * sumXX - sumX * sumX;
  const slope = denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;

  const meanY = sumY / n;
  let ssRes = 0;
  let ssTot = 0;
  for (const p of points) {
    const pred = intercept + slope * p.x;
    const err = p.y - pred;
    ssRes += err * err;
    const diff = p.y - meanY;
    ssTot += diff * diff;
  }
  const rSquared = ssTot === 0 ? 1 : Math.max(0, 1 - ssRes / ssTot);
  const rmse = Math.sqrt(ssRes / Math.max(1, n - 2));

  return { slope, intercept, rSquared, rmse };
}

function holtDampedSmooth(values, alpha = 0.52, beta = 0.28, phi = 0.88) {
  if (!values.length) return { level: 0, trend: 0, fitted: [], phi };
  if (values.length === 1) return { level: values[0], trend: 0, fitted: [values[0]], phi };

  let level = values[0];
  let trend = values[1] - values[0];
  const fitted = [values[0]];

  for (let i = 1; i < values.length; i++) {
    const y = values[i];
    const forecast = level + phi * trend;
    fitted.push(forecast);
    const prevLevel = level;
    level = alpha * y + (1 - alpha) * (level + phi * trend);
    trend = beta * (level - prevLevel) + (1 - beta) * phi * trend;
  }

  return { level, trend, fitted, phi };
}

function formatPeriodLabel(startYear, startQuarter, stepsAhead) {
  const totalQ = startYear * 4 + (startQuarter - 1) + stepsAhead;
  const year = Math.floor(totalQ / 4);
  const quarter = (totalQ % 4) + 1;
  return `${year} Q${quarter}`;
}

function parseQuarterLabel(label) {
  const m = /^(\d{4})\s*Q([1-4])$/i.exec(String(label || '').trim());
  if (!m) return null;
  return { year: Number(m[1]), quarter: Number(m[2]) };
}

function computeCagr(firstVal, lastVal, years) {
  if (firstVal <= 0 || lastVal <= 0 || years <= 0) return 0;
  return (Math.pow(lastVal / firstVal, 1 / years) - 1) * 100;
}

/**
 * Generates multi-horizon forecast from ordered historical rows ({ period_label, period_index, value, provenance, source }).
 */
function forecastSeries(historyRows, options = {}) {
  const horizonSteps = Number.isInteger(options.horizonSteps) ? options.horizonSteps : 16; // 16 quarters = 4 yrs (through 2030)
  const sorted = [...historyRows].sort((a, b) => a.period_index - b.period_index);
  if (!sorted.length) {
    return {
      history: [],
      projections: [],
      model: { method: 'Insufficient Data', rSquared: 0, rmse: 0, slopePerQuarter: 0, cagrPct: 0 }
    };
  }

  const regPoints = sorted.map((row, idx) => ({ x: idx, y: Number(row.value) }));
  const values = regPoints.map((p) => p.y);
  const reg = linearRegression(regPoints);
  const holt = holtDampedSmooth(values);

  // Compute in-sample RMSE of blended model
  let sqErr = 0;
  for (let i = 1; i < values.length; i++) {
    const olsVal = reg.intercept + reg.slope * i;
    const blended = 0.45 * olsVal + 0.55 * holt.fitted[i];
    const diff = values[i] - blended;
    sqErr += diff * diff;
  }
  const blendedRmse = Math.sqrt(sqErr / Math.max(1, values.length - 1));

  const lastRow = sorted[sorted.length - 1];
  const parsedLast = parseQuarterLabel(lastRow.period_label) || { year: 2026, quarter: 4 };
  const lastIdx = sorted.length - 1;
  const lastVal = Number(lastRow.value);

  const projections = [];
  let phiSum = 0;
  for (let h = 1; h <= horizonSteps; h++) {
    phiSum += Math.pow(holt.phi, h);
    const olsForecast = reg.intercept + reg.slope * (lastIdx + h);
    const holtForecast = holt.level + phiSum * holt.trend;
    const weightOls = Math.min(0.65, 0.35 + h * 0.02);
    const rawPoint = weightOls * olsForecast + (1 - weightOls) * holtForecast;
    const point = Number(Math.max(0, rawPoint).toFixed(2));
    // Prediction interval widens with sqrt(h)
    const sigma = Math.max(blendedRmse, Math.abs(lastVal) * 0.015) * Math.sqrt(1 + h * 0.28);
    const lower80 = Number(Math.max(0, point - 1.2816 * sigma).toFixed(2));
    const upper80 = Number((point + 1.2816 * sigma).toFixed(2));
    const lower95 = Number(Math.max(0, point - 1.96 * sigma).toFixed(2));
    const upper95 = Number((point + 1.96 * sigma).toFixed(2));

    projections.push({
      period_label: formatPeriodLabel(parsedLast.year, parsedLast.quarter, h),
      period_index: lastRow.period_index + h,
      value: point,
      lower80,
      upper80,
      lower95,
      upper95,
      step: h,
      provenance: 'FORECAST'
    });
  }

  const endProj = projections[projections.length - 1] || { value: lastVal };
  const cagrPct = Number(computeCagr(values[0], endProj.value, (sorted.length + horizonSteps - 1) / 4).toFixed(1));
  const lastGrowthVsFirst = values[0] > 0 ? Number((((endProj.value - values[0]) / values[0]) * 100).toFixed(1)) : 0;

  return {
    history: sorted.map((r) => ({
      period_label: r.period_label,
      period_index: r.period_index,
      value: Number(r.value),
      source: r.source,
      provenance: r.provenance
    })),
    projections,
    model: {
      method: 'OLS Linear Trend + Damped Holt Smoothing (φ=0.88)',
      rSquared: Number(reg.rSquared.toFixed(3)),
      rmse: Number(blendedRmse.toFixed(2)),
      slopePerQuarter: Number(reg.slope.toFixed(2)),
      cagrPct,
      totalProjectedDeltaPct: lastGrowthVsFirst
    }
  };
}

/**
 * Generates an SVG cubic-ish path string fitting the exact Stitch viewBox dimensions.
 */
function buildSvgPath(points, width, height, padX = 10, padY = 12, minVal = null, maxVal = null) {
  if (!points.length) return { d: '', coords: [], minV: 0, maxV: 100 };
  const vals = points.map((p) => p.value);
  const lo = minVal !== null ? minVal : Math.min(...vals) * 0.96;
  const hi = maxVal !== null ? maxVal : Math.max(...vals) * 1.03;
  const span = Math.max(1e-6, hi - lo);
  const usableW = Math.max(1, width - padX * 2);
  const usableH = Math.max(1, height - padY * 2);

  const coords = points.map((p, i) => {
    const x = padX + (points.length === 1 ? usableW / 2 : (i / (points.length - 1)) * usableW);
    const y = height - padY - ((p.value - lo) / span) * usableH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)), ...p };
  });

  if (coords.length === 1) {
    return { d: `M ${coords[0].x} ${coords[0].y}`, coords, minV: lo, maxV: hi };
  }

  // Smooth Catmull-Rom-inspired quadratic/cubic spline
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

  return { d, coords, minV: Number(lo.toFixed(2)), maxV: Number(hi.toFixed(2)) };
}

module.exports = {
  linearRegression,
  holtDampedSmooth,
  forecastSeries,
  buildSvgPath,
  computeCagr
};
