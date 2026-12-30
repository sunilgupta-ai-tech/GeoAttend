const fs = require('fs');
const path = require('path');
const { seed } = require('./seed');

/**
 * Demo store: in-memory with optional JSON persistence (data/db.json).
 * Production path: replace this module with a PostgreSQL/PostGIS repository
 * using db/migrations/001_init.sql - route/service code stays the same shape.
 */
const DATA_FILE = path.join(__dirname, '..', '..', 'data', 'db.json');
let db = seed();

function persist() {
  if (process.env.GEOATTEND_PERSIST !== '1') return;
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const { otps, ...rest } = db;
  fs.writeFileSync(DATA_FILE, JSON.stringify(rest, null, 2));
}

function audit(actorId, action, details = {}) {
  db.auditLog.unshift({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    actorId, action, details, at: new Date().toISOString(),
  });
  persist();
}

module.exports = { db, persist, audit, reset: () => { db = seed(); module.exports.db = db; } };
