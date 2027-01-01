'use strict';

const { createDatabase } = require('../db');
const { seedDatabase } = require('../seed');
const { runRefreshPipeline } = require('./refresh');

(async () => {
  const db = createDatabase();
  seedDatabase(db);
  console.log('Running NEXORA public data refresh pipeline...');
  const result = await runRefreshPipeline(db, 'cli');
  console.log(JSON.stringify(result, null, 2));
  db.close();
})().catch((err) => {
  console.error('Pipeline failed:', err);
  process.exit(1);
});
