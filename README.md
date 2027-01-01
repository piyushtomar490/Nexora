# NEXORA — Open Career Intelligence Website

A publicly accessible, zero-authentication career intelligence platform built directly from the original NEXORA Stitch design (`nexora_creative_interactive_experience`, `nexora_loading_experience`, and `nexora_404_signal_lost`) with **exact animation & physics preservation**, backed by a Node.js 24 + built-in SQLite (`node:sqlite`) API server, real statistical forecasting engine, and live public API data pipeline.

## Key Principles

- **100% Open Public Access**: No login, no signup, no accounts, no onboarding wall, no registration forms.
- **Exact Stitch Animation Replication**: All 8 original `@keyframes` (`nexoraEnter`, `plateSlideIn`, `marqueeScroll`, `pulseBeacon`, `drawCurve`, `skillFadeUp`, `orbitSpin`, `cardPopup`), durations, cubic-bezier curves, transforms, opacities, infinite loops, hover-to-pause marquee, physics-based draggable curved card carousel, rail scrubbing/tooltips, tactile Web Audio `"Tik"` detent sound, rotating hero skill ticker, Live Pulse horizon switcher, scroll snapping, and `prefers-reduced-motion` accessibility support are preserved verbatim.
- **Honest Data Provenance**: Every metric, chart, and API response is tagged with its origin:
  - `LIVE` — fresh observations fetched from public APIs (Remotive Jobs, Stack Exchange, GitHub Search).
  - `HISTORICAL` — official historical time series (U.S. Bureau of Labor Statistics API v2).
  - `FORECAST` — statistically computed projections (`OLS Linear Trend + Damped Holt Smoothing, φ=0.88`, with 80%/95% prediction bands, `R²`, `RMSE`, and `CAGR`).
  - `DEMO` — illustrative baseline reference values seeded from the original Stitch prototype (never presented as live market facts).

## Running Locally

Requires **Node.js >= 22.5** (built with Node 24.19.0; zero external npm dependencies required).

```bash
npm start
```

Open `http://127.0.0.1:3000`.

### Scripts

- `npm start` — Starts the server, seeds `data/nexora.db` on first boot, runs a non-blocking startup refresh against public APIs, and schedules automatic refreshes every 6 hours.
- `npm run dev` — Starts with `node --watch`.
- `npm run refresh` — Manually runs the public API data pipeline from the CLI and updates `data/nexora.db`.
- `npm test` — Runs unit tests (`tests/forecasting.test.js`) and full HTTP integration tests (`tests/api.test.js`).


### Environment Variables

- `PORT` (default `3000`)
- `HOST` (default `127.0.0.1`)
- `NEXORA_DB_PATH` (default `data/nexora.db`)
- `NEXORA_REFRESH_INTERVAL_MS` (default `21600000` = 6 hours)
- `NEXORA_FETCH_TIMEOUT_MS` (default `7000`)
- `NEXORA_SKIP_STARTUP_REFRESH` (set `1` to skip background fetch on boot)


## Public API Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Service status, open-access flag, data mode |
| `GET` | `/api/overview` | Hero horizons, rotating skills, marquee ticker, pipeline meta |
| `GET` | `/api/roles?q=&domain=&sort=` | Search, filter, and sort tracked engineering roles |
| `GET` | `/api/roles/:id` | Detailed role profile, P25/P50/P75 pay, sparkline, forecast |
| `GET` | `/api/compare?ids=a,b,c` | Side-by-side comparison matrix with winners & automation risk |
| `GET` | `/api/trends?series=&horizon=` | Historical series + computed forecast + 80%/95% CI + diagnostics |
| `GET` | `/api/skills` | Rising/cooling skills, longevity half-life, combinations |
| `GET` | `/api/industries` | Sector hiring intensity, emerging opportunities, BLS links |
| `GET` | `/api/transitions?from=&to=` | Career transition simulator & week-by-week roadmaps |
| `GET` | `/api/reports` | Public briefings & archive editions |
| `GET` | `/api/reports/:id` | Full briefing payload with sources |
| `GET` | `/api/reports/:id/download?format=md\|csv\|json` | Downloadable report export |
| `GET` | `/api/pipeline/status` | Refresh run log & latest public API observations |
| `POST` | `/api/pipeline/refresh` | Trigger manual refresh across public API sources |

## Public Pages

- `/` — Main interactive experience (`nexora_creative_interactive_experience`)
- `/loading.html` — Telemetry boot animation experience (`nexora_loading_experience`)
- Any unknown route — Signal Lost 404 screen (`nexora_404_signal_lost`) with HTTP `404` status and interactive route search
