const test = require('node:test');
const assert = require('node:assert');
const { haversineMeters, geofenceDecision } = require('../src/utils/geofence');

test('haversine: same point is 0m', () => {
  assert.strictEqual(Math.round(haversineMeters(23.3441, 85.3096, 23.3441, 85.3096)), 0);
});

test('geofence pass when distance + accuracy <= 500', () => {
  assert.strictEqual(geofenceDecision({ distance: 450, accuracy: 50, radius: 500 }), 'pass');
});

test('geofence uncertain when accuracy crosses radius', () => {
  assert.strictEqual(geofenceDecision({ distance: 480, accuracy: 50, radius: 500 }), 'uncertain');
});

test('geofence fail when certainly outside', () => {
  assert.strictEqual(geofenceDecision({ distance: 600, accuracy: 50, radius: 500 }), 'fail');
});
