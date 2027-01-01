'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const DEFAULT_DB_PATH = process.env.NEXORA_DB_PATH || path.join(__dirname, '..', 'data', 'nexora.db');

function createDatabase(dbPath = DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  return db;
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      domain TEXT NOT NULL,
      domain_label TEXT NOT NULL,
      yoy_growth REAL NOT NULL,
      salary_p25 INTEGER NOT NULL,
      salary_median INTEGER NOT NULL,
      salary_p75 INTEGER NOT NULL,
      demand_index INTEGER NOT NULL,
      skill_halflife REAL NOT NULL,
      automation_exposure INTEGER NOT NULL,
      opportunity_score INTEGER NOT NULL,
      open_postings_demo INTEGER NOT NULL DEFAULT 0,
      live_postings_count INTEGER,
      stack_json TEXT NOT NULL,
      keywords TEXT NOT NULL,
      trajectory_note TEXT NOT NULL,
      hiring_drivers_json TEXT NOT NULL,
      sparkline_json TEXT NOT NULL,
      provenance TEXT NOT NULL DEFAULT 'DEMO',
      is_featured INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      direction TEXT NOT NULL,
      yoy_change REAL NOT NULL,
      demand_index INTEGER NOT NULL,
      adoption_pct INTEGER NOT NULL,
      retention_pct INTEGER NOT NULL,
      halflife_years REAL NOT NULL,
      comp_premium_pct REAL NOT NULL,
      posting_share_pct REAL,
      live_mentions INTEGER,
      live_source TEXT,
      summary TEXT NOT NULL,
      ticker_label TEXT,
      provenance TEXT NOT NULL DEFAULT 'DEMO',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skill_combos (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      skills_json TEXT NOT NULL,
      comp_premium_pct REAL NOT NULL,
      halflife_years REAL NOT NULL,
      retention_pct INTEGER NOT NULL,
      summary TEXT NOT NULL,
      is_primary_contrast INTEGER NOT NULL DEFAULT 0,
      provenance TEXT NOT NULL DEFAULT 'DEMO'
    );

    CREATE TABLE IF NOT EXISTS industries (
      id TEXT PRIMARY KEY,
      short_label TEXT NOT NULL,
      name TEXT NOT NULL,
      tag TEXT NOT NULL,
      stack TEXT NOT NULL,
      focus TEXT NOT NULL,
      yoy_growth REAL NOT NULL,
      demand_index INTEGER NOT NULL,
      hiring_pattern TEXT NOT NULL,
      emerging_opportunities_json TEXT NOT NULL,
      live_bls_value REAL,
      live_bls_period TEXT,
      provenance TEXT NOT NULL DEFAULT 'DEMO',
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transitions (
      id TEXT PRIMARY KEY,
      from_key TEXT NOT NULL,
      from_label TEXT NOT NULL,
      to_key TEXT NOT NULL,
      to_label TEXT NOT NULL,
      gap_focus TEXT NOT NULL,
      ramp_weeks TEXT NOT NULL,
      overlap_pct INTEGER NOT NULL,
      salary_delta INTEGER NOT NULL,
      required_skills_json TEXT NOT NULL,
      roadmap_json TEXT NOT NULL,
      provenance TEXT NOT NULL DEFAULT 'DEMO'
    );

    CREATE TABLE IF NOT EXISTS history_points (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      series_key TEXT NOT NULL,
      period_label TEXT NOT NULL,
      period_index INTEGER NOT NULL,
      value REAL NOT NULL,
      source TEXT NOT NULL,
      provenance TEXT NOT NULL,
      collected_at TEXT NOT NULL,
      UNIQUE(series_key, period_label)
    );

    CREATE TABLE IF NOT EXISTS market_waves (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      yoy_growth REAL NOT NULL,
      momentum_pct INTEGER NOT NULL,
      summary TEXT NOT NULL,
      category TEXT NOT NULL,
      provenance TEXT NOT NULL DEFAULT 'DEMO'
    );

    CREATE TABLE IF NOT EXISTS hiring_velocity (
      id TEXT PRIMARY KEY,
      stage TEXT NOT NULL,
      yoy_growth REAL NOT NULL,
      summary TEXT NOT NULL,
      provenance TEXT NOT NULL DEFAULT 'DEMO'
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      edition TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      published_at TEXT NOT NULL,
      is_latest INTEGER NOT NULL DEFAULT 0,
      summary TEXT NOT NULL,
      body_markdown TEXT NOT NULL,
      key_findings_json TEXT NOT NULL,
      sources_json TEXT NOT NULL,
      provenance TEXT NOT NULL DEFAULT 'DEMO'
    );

    CREATE TABLE IF NOT EXISTS pipeline_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      trigger_type TEXT NOT NULL,
      status TEXT NOT NULL,
      started_at TEXT NOT NULL,
      finished_at TEXT,
      sources_attempted_json TEXT NOT NULL,
      sources_succeeded_json TEXT NOT NULL,
      observations_written INTEGER NOT NULL DEFAULT 0,
      error_summary TEXT,
      details_json TEXT
    );

    CREATE TABLE IF NOT EXISTS market_observations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      source TEXT NOT NULL,
      source_url TEXT NOT NULL,
      metric_key TEXT NOT NULL,
      metric_label TEXT NOT NULL,
      metric_value REAL,
      metric_text TEXT,
      payload_json TEXT,
      observed_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
}

module.exports = { createDatabase, DEFAULT_DB_PATH };
