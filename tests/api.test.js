const test = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');

let server;
let base;

test.before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.on('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

async function call(path, options = {}) {
  const res = await fetch(base + path, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function login(mobile) {
  await call('/api/auth/otp/request', { method: 'POST', body: JSON.stringify({ mobile }) });
  const r = await call('/api/auth/otp/verify', { method: 'POST', body: JSON.stringify({ mobile, otp: '123456' }) });
  assert.strictEqual(r.status, 200);
  return r.body;
}

test('health + locations seed', async () => {
  const h = await call('/api/health');
  assert.strictEqual(h.body.app, 'GeoAttend');
  const l = await call('/api/locations');
  assert.ok(l.body.locations.length >= 5);
});

test('employee login, check-in inside, check-out, history', async () => {
  const { token, location } = await login('7777777777');
  const auth = { Authorization: 'Bearer ' + token };
  const payload = { lat: location.lat, lng: location.lng, accuracy: 10, mockLocation: false, mode: 'aadhaar_face', faceToken: 'demo-face-ok' };
  const ci = await call('/api/attendance/check-in', { method: 'POST', headers: auth, body: JSON.stringify(payload) });
  assert.strictEqual(ci.status, 200);
  assert.strictEqual(ci.body.decision, 'pass');
  const dup = await call('/api/attendance/check-in', { method: 'POST', headers: auth, body: JSON.stringify(payload) });
  assert.strictEqual(dup.status, 409);
  const co = await call('/api/attendance/check-out', { method: 'POST', headers: auth, body: JSON.stringify({ ...payload, mode: 'own_face' }) });
  assert.strictEqual(co.status, 200);
  const hist = await call('/api/attendance/me', { headers: auth });
  assert.strictEqual(hist.body.attendance.length, 1);
});

test('outside radius and mock location are rejected', async () => {
  const { token, location } = await login('9000000010');
  const auth = { Authorization: 'Bearer ' + token };
  const outside = await call('/api/attendance/check-in', { method: 'POST', headers: auth, body: JSON.stringify({ lat: location.lat + 0.02, lng: location.lng, accuracy: 10, mockLocation: false, mode: 'aadhaar_face', faceToken: 'demo-face-ok' }) });
  assert.strictEqual(outside.status, 403);
  const mock = await call('/api/attendance/check-in', { method: 'POST', headers: auth, body: JSON.stringify({ lat: location.lat, lng: location.lng, accuracy: 10, mockLocation: true, mode: 'aadhaar_face', faceToken: 'demo-face-ok' }) });
  assert.strictEqual(mock.status, 400);
});

test('registration pending then admin approval and report', async () => {
  const reg = await call('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Test Person', mobile: '9000000099', employeeCode: 'TEST001', locationId: 'loc-ranchi-dc', aadhaarLast4: '4321', authMode: 'own_face' }) });
  assert.strictEqual(reg.status, 201);
  assert.strictEqual(reg.body.user.status, 'pending');
  const blocked = await call('/api/auth/otp/request', { method: 'POST', body: JSON.stringify({ mobile: '9000000099' }) });
  assert.strictEqual(blocked.status, 403);

  const admin = await login('9999999999');
  const auth = { Authorization: 'Bearer ' + admin.token };
  const approve = await call(`/api/employees/${reg.body.user.id}/status`, { method: 'PATCH', headers: auth, body: JSON.stringify({ status: 'approved' }) });
  assert.strictEqual(approve.status, 200);
  const report = await call('/api/reports/daily', { headers: auth });
  assert.strictEqual(report.status, 200);
  assert.ok(report.body.summary.total >= 29);
});

test('unauthenticated attendance blocked', async () => {
  const r = await call('/api/attendance/check-in', { method: 'POST', body: JSON.stringify({ lat: 0, lng: 0, mode: 'aadhaar_face', faceToken: 'demo-face-ok' }) });
  assert.strictEqual(r.status, 401);
});
