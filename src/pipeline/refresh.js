'use strict';

const {
  fetchRemotiveJobs,
  fetchStackExchangeTags,
  fetchBlsEmployment,
  fetchGitHubMomentum
} = require('./sources');

let activeRefreshPromise = null;

async function runRefreshPipeline(db, triggerType = 'manual') {
  if (activeRefreshPromise) {
    return activeRefreshPromise;
  }

  activeRefreshPromise = (async () => {
    const startedAt = new Date().toISOString();
    const sourcesAttempted = ['remotive', 'stackexchange', 'bls', 'github'];
    const sourcesSucceeded = [];
    const errors = [];
    const details = {};
    let observationsWritten = 0;

    const runInsert = db.prepare(`
      INSERT INTO pipeline_runs (
        trigger_type, status, started_at, sources_attempted_json, sources_succeeded_json
      ) VALUES (?, 'running', ?, ?, '[]')
    `);
    const runInfo = runInsert.run(triggerType, startedAt, JSON.stringify(sourcesAttempted));
    const runId = Number(runInfo.lastInsertRowid);

    const insertObs = db.prepare(`
      INSERT INTO market_observations (
        source, source_url, metric_key, metric_label, metric_value, metric_text, payload_json, observed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const upsertMeta = db.prepare(`
      INSERT INTO app_meta (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);

    const now = () => new Date().toISOString();

    // 1. Remotive Remote Software Jobs API
    try {
      const remotive = await fetchRemotiveJobs();
      sourcesSucceeded.push('remotive');
      details.remotive = { sampled: remotive.totalSampled };
      const ts = now();

      insertObs.run(
        remotive.source,
        remotive.url,
        'remotive_software_jobs_sample',
        'Live Remote Software Jobs Sampled',
        remotive.totalSampled,
        `${remotive.totalSampled} active postings sampled`,
        JSON.stringify(remotive.sampleTitles),
        ts
      );
      observationsWritten += 1;

      const updateRoleLive = db.prepare(`
        UPDATE roles SET live_postings_count = ?, updated_at = ? WHERE id = ?
      `);
      for (const [roleId, count] of Object.entries(remotive.roleCounts)) {
        updateRoleLive.run(count, ts, roleId);
        insertObs.run(
          remotive.source, remotive.url, `role_live_${roleId}`,
          `Live sample mentions (${roleId})`, count, null, null, ts
        );
        observationsWritten += 1;
      }

      const updateSkillLive = db.prepare(`
        UPDATE skills SET live_mentions = ?, live_source = ?, updated_at = ? WHERE id = ?
      `);
      for (const [skillId, count] of Object.entries(remotive.skillCounts)) {
        updateSkillLive.run(count, remotive.source, ts, skillId);
      }
    } catch (err) {
      errors.push(`remotive: ${err.message}`);
    }

    // 2. Stack Exchange Public API
    try {
      const se = await fetchStackExchangeTags();
      sourcesSucceeded.push('stackexchange');
      details.stackexchange = se.tagCounts;
      const ts = now();

      const tagToSkill = {
        'python': 'python-pytorch',
        'rust': 'rust-async',
        'typescript': 'ts-react',
        'kubernetes': 'k8s-ebpf',
        'security': 'cloud-sec-skill'
      };
      const updateSkillSe = db.prepare(`
        UPDATE skills SET live_mentions = ?, live_source = ?, updated_at = ? WHERE id = ?
      `);
      for (const [tag, count] of Object.entries(se.tagCounts)) {
        insertObs.run(
          se.source, se.url, `so_tag_${tag}`,
          `Stack Overflow questions tagged '${tag}'`, count, null, null, ts
        );
        observationsWritten += 1;
        if (tagToSkill[tag]) {
          updateSkillSe.run(count, se.source, ts, tagToSkill[tag]);
        }
      }
    } catch (err) {
      errors.push(`stackexchange: ${err.message}`);
    }

    // 3. U.S. BLS Public Data API v2
    try {
      const bls = await fetchBlsEmployment();
      sourcesSucceeded.push('bls');
      const ts = now();
      const upsertHist = db.prepare(`
        INSERT INTO history_points (series_key, period_label, period_index, value, source, provenance, collected_at)
        VALUES (?, ?, ?, ?, ?, 'HISTORICAL', ?)
        ON CONFLICT(series_key, period_label) DO UPDATE SET
          value = excluded.value, source = excluded.source, provenance = 'HISTORICAL', collected_at = excluded.collected_at
      `);

      const seriesMap = {
        CES5000000001: 'bls_information_employment_k',
        CES6054150001: 'bls_computer_systems_design_k'
      };
      for (const [blsId, pts] of Object.entries(bls.series)) {
        const key = seriesMap[blsId] || blsId;
        // Convert monthly BLS data to quarterly averages
        const qBuckets = new Map();
        for (const p of pts) {
          const q = Math.ceil(p.month / 3);
          const label = `${p.year} Q${q}`;
          if (!qBuckets.has(label)) qBuckets.set(label, []);
          qBuckets.get(label).push(p.value);
        }
        let idx = 0;
        for (const [qLabel, vals] of qBuckets.entries()) {
          const avg = Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
          upsertHist.run(key, qLabel, idx++, avg, `${bls.source} · ${blsId}`, ts);
          observationsWritten += 1;
        }
        const latest = pts[pts.length - 1];
        details[blsId] = latest;
        if (blsId === 'CES6054150001') {
          db.prepare(`UPDATE industries SET live_bls_value = ?, live_bls_period = ?, updated_at = ? WHERE id = 'it'`)
            .run(latest.value, latest.period, ts);
        }
        insertObs.run(
          bls.source, bls.url, `bls_${blsId}_latest`,
          `BLS Employment (${blsId}, thousands)`, latest.value, latest.period, null, ts
        );
      }
    } catch (err) {
      errors.push(`bls: ${err.message}`);
    }

    // 4. GitHub Public Search API
    try {
      const gh = await fetchGitHubMomentum();
      sourcesSucceeded.push('github');
      details.github = { llmEvalRepoCount: gh.llmEvalRepoCount };
      insertObs.run(
        gh.source, gh.url, 'github_llm_eval_repos',
        'GitHub llm-evaluation repos (>50 stars)', gh.llmEvalRepoCount, null, null, now()
      );
      observationsWritten += 1;
    } catch (err) {
      errors.push(`github: ${err.message}`);
    }

    const finishedAt = now();
    const status = sourcesSucceeded.length === sourcesAttempted.length
      ? 'success'
      : (sourcesSucceeded.length > 0 ? 'partial' : 'offline_fallback');
    const errorSummary = errors.length ? errors.join(' | ') : null;

    db.prepare(`
      UPDATE pipeline_runs SET
        status = ?, finished_at = ?, sources_succeeded_json = ?,
        observations_written = ?, error_summary = ?, details_json = ?
      WHERE id = ?
    `).run(
      status, finishedAt, JSON.stringify(sourcesSucceeded),
      observationsWritten, errorSummary, JSON.stringify(details), runId
    );

    upsertMeta.run('last_refresh_at', finishedAt, finishedAt);
    upsertMeta.run('last_refresh_status', status, finishedAt);
    upsertMeta.run(
      'data_mode',
      sourcesSucceeded.length > 0 ? 'HYBRID_LIVE_AND_DEMO' : 'DEMO_BASELINE',
      finishedAt
    );

    return {
      runId,
      triggerType,
      status,
      startedAt,
      finishedAt,
      sourcesAttempted,
      sourcesSucceeded,
      observationsWritten,
      errorSummary,
      details
    };
  })().finally(() => {
    activeRefreshPromise = null;
  });

  return activeRefreshPromise;
}

module.exports = { runRefreshPipeline };
