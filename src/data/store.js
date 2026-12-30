const fs = require('fs');
const path = require('path');
const { seed } = require('./seed');

/**
 * Demo store: dummy seed data + registrations saved to data/db.json,
 * so a registration done in the app survives backend restarts and the
 * same employee can log in later. Set GEOATTEND_PERSIST=0 to disable.
 * Production path: replace this module with a PostgreSQL/PostGIS repository
 * using db/migrations/001_init.sql - route/service code stays the same shape.
 */
const DATA_FILE = path.join(__dirname, '..', '..', 'data', 'db.json');
const PERSIST = process.env.NODE_ENV !== 'test' && process.env.GEOATTEND_PERSIST !== '0';

function load() {
  if (PERSIST && fs.existsSync(DATA_FILE)) {
    try {
      const saved = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
      if (saved && Array.isArray(saved.users) && Array.isArray(saved.locations)) {
        return { ...seed(), ...saved, otps: {} };
      }
    } catch (e) {
      console.warn('Saved demo data could not be read, starting from dummy seed:', e.message);
    }
  }
  return seed();
}

let db = load();

function persist() {
  if (!PERSIST) return;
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
