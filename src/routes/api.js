const express = require('express');
const { z } = require('zod');
const store = require('../data/store');
const config = require('../config');
const { requireAuth, requireRole, signToken, publicUser } = require('../middleware/auth');
const { verifyAadhaarRegistration, verifyFace, sendOtp } = require('../services/identity');
const { haversineMeters, geofenceDecision } = require('../utils/geofence');

const router = express.Router();
const id = (p) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const today = () => new Date().toISOString().slice(0, 10);

function validate(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.issues.map((i) => i.message) });
    req.body = parsed.data;
    return next();
  };
}

router.get('/health', (req, res) => res.json({ ok: true, app: 'GeoAttend', mode: config.isProduction ? 'production' : 'demo', time: new Date().toISOString() }));

router.get('/locations', (req, res) => res.json({ locations: store.db.locations }));

// ---------- Registration (Aadhaar demo verification, nodal approval) ----------
const registerSchema = z.object({
  name: z.string().min(2).max(100),
  mobile: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number'),
  employeeCode: z.string().min(2).max(30),
  locationId: z.string().min(1),
  aadhaarLast4: z.string().regex(/^\d{4}$/, 'Only Aadhaar last 4 digits (demo)'),
  authMode: z.enum(['aadhaar_face', 'own_face']).default('aadhaar_face'),
});

router.post('/auth/register', validate(registerSchema), async (req, res, next) => {
  try {
    const b = req.body;
    if (!store.db.locations.find((l) => l.id === b.locationId)) return res.status(400).json({ error: 'Invalid location' });
    if (store.db.users.find((u) => u.mobile === b.mobile)) return res.status(409).json({ error: 'Mobile already registered' });
    const aadhaar = await verifyAadhaarRegistration(b);
    if (!aadhaar.ok) return res.status(400).json({ error: aadhaar.reason });
    const user = { id: id('usr'), ...b, role: 'employee', status: 'pending', aadhaarRef: aadhaar.referenceKey, deviceId: null, createdAt: new Date().toISOString() };
    store.db.users.push(user);
    store.audit(user.id, 'employee.registered', { employeeCode: b.employeeCode, locationId: b.locationId });
    store.persist();
    return res.status(201).json({ message: 'Registration received. Nodal officer approval is pending.', user: publicUser(user) });
  } catch (e) { return next(e); }
});

// ---------- OTP login ----------
router.post('/auth/otp/request', validate(z.object({ mobile: z.string().regex(/^[6-9]\d{9}$/) })), async (req, res, next) => {
  try {
    const user = store.db.users.find((u) => u.mobile === req.body.mobile);
    if (!user) return res.status(404).json({ error: 'Mobile not registered' });
    if (user.status !== 'approved') return res.status(403).json({ error: 'Registration approval pending' });
    const otp = await sendOtp(req.body.mobile);
    store.db.otps[req.body.mobile] = { otp, expiresAt: Date.now() + 5 * 60 * 1000 };
    return res.json({ message: 'OTP sent', ...(config.isProduction ? {} : { devOtp: otp }) });
  } catch (e) { return next(e); }
});

router.post('/auth/otp/verify', validate(z.object({ mobile: z.string(), otp: z.string().min(4).max(6), deviceId: z.string().optional() })), (req, res) => {
  const rec = store.db.otps[req.body.mobile];
  // Demo mode: the fixed dummy OTP always works, even after a backend
  // restart or the 5-minute window. Production uses real SMS OTP only.
  const demoOk = !config.isProduction && req.body.otp === config.devOtp;
  if (!demoOk && (!rec || rec.otp !== req.body.otp || rec.expiresAt < Date.now())) return res.status(401).json({ error: 'Invalid or expired OTP' });
  delete store.db.otps[req.body.mobile];
  const user = store.db.users.find((u) => u.mobile === req.body.mobile);
  if (req.body.deviceId) {
    // Demo mode allows switching between phone and emulator for testing.
    // Production keeps one-device binding; nodal officer resets it.
    if (config.isProduction && user.deviceId && user.deviceId !== req.body.deviceId) return res.status(403).json({ error: 'Another device is already bound. Ask nodal officer to reset device.' });
    user.deviceId = req.body.deviceId;
  }
  store.audit(user.id, 'auth.login', {});
  store.persist();
  const location = store.db.locations.find((l) => l.id === user.locationId);
  return res.json({ token: signToken(user), user: publicUser(user), location });
});

router.get('/me', requireAuth, (req, res) => {
  const location = store.db.locations.find((l) => l.id === req.user.locationId);
  res.json({ user: publicUser(req.user), location });
});

// ---------- Admin / nodal: locations & employees ----------
router.post('/locations', requireAuth, requireRole('admin', 'nodal'), validate(z.object({
  name: z.string().min(2), type: z.enum(['office', 'school', 'hospital', 'field']),
  district: z.string().min(1), block: z.string().optional().default(''),
  lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180),
  radiusMeters: z.number().min(50).max(2000).default(500),
})), (req, res) => {
  const loc = { id: id('loc'), parentId: null, ...req.body };
  store.db.locations.push(loc);
  store.audit(req.user.id, 'location.created', { locationId: loc.id });
  store.persist();
  res.status(201).json({ location: loc });
});

router.get('/employees', requireAuth, requireRole('admin', 'nodal'), (req, res) => {
  res.json({ employees: store.db.users.map(publicUser) });
});

router.patch('/employees/:id/status', requireAuth, requireRole('admin', 'nodal'), validate(z.object({ status: z.enum(['approved', 'pending', 'rejected']) })), (req, res) => {
  const user = store.db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Employee not found' });
  user.status = req.body.status;
  store.audit(req.user.id, 'employee.status', { employeeId: user.id, status: user.status });
  store.persist();
  return res.json({ user: publicUser(user) });
});

router.patch('/employees/:id/reset-device', requireAuth, requireRole('admin', 'nodal'), (req, res) => {
  const user = store.db.users.find((u) => u.id === req.params.id);
  if (!user) return res.status(404).json({ error: 'Employee not found' });
  user.deviceId = null;
  store.audit(req.user.id, 'employee.device_reset', { employeeId: user.id });
  store.persist();
  return res.json({ ok: true });
});

// ---------- Attendance ----------
const attendanceSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).max(10000).default(0),
  mockLocation: z.boolean().default(false),
  mode: z.enum(['aadhaar_face', 'own_face']),
  faceToken: z.string().min(1),
});

async function markAttendance(kind, req, res, next) {
  try {
    const b = req.body;
    const location = store.db.locations.find((l) => l.id === req.user.locationId);
    if (!location) return res.status(400).json({ error: 'Assigned location not found' });
    if (b.mockLocation) return res.status(400).json({ error: 'Mock location detected. Attendance blocked.' });

    const face = await verifyFace({ mode: b.mode, faceToken: b.faceToken });
    if (!face.ok) return res.status(401).json({ error: face.reason });

    const distance = Math.round(haversineMeters(b.lat, b.lng, location.lat, location.lng));
    const decision = geofenceDecision({ distance, accuracy: b.accuracy, radius: location.radiusMeters });

    if (decision === 'fail') {
      store.audit(req.user.id, `attendance.${kind}.rejected_outside`, { distance });
      return res.status(403).json({ error: `Outside ${location.radiusMeters}m radius`, distance, decision });
    }

    const date = today();
    let record = store.db.attendance.find((a) => a.userId === req.user.id && a.date === date);
    if (kind === 'check-in' && record && record.checkInAt && record.status === 'present') {
      return res.status(409).json({ error: 'Already checked in today', record });
    }
    if (kind === 'check-out' && (!record || !record.checkInAt)) {
      return res.status(409).json({ error: 'Check-in first' });
    }
    if (!record) {
      record = { id: id('att'), userId: req.user.id, locationId: location.id, date, status: 'present', checkInAt: null, checkOutAt: null, events: [] };
      store.db.attendance.push(record);
    }
    const event = { kind, at: new Date().toISOString(), lat: b.lat, lng: b.lng, accuracy: b.accuracy, distance, decision, mode: b.mode, provider: face.provider, mockLocation: b.mockLocation };
    record.events.push(event);
    if (kind === 'check-in') record.checkInAt = event.at; else record.checkOutAt = event.at;
    record.status = decision === 'uncertain' ? 'pending_exception' : 'present';

    if (decision === 'uncertain') {
      const ex = { id: id('exc'), userId: req.user.id, attendanceId: record.id, date, reason: `GPS uncertain: distance ${distance}m, accuracy ${b.accuracy}m`, status: 'pending', createdAt: event.at };
      store.db.exceptions.push(ex);
      store.audit(req.user.id, `attendance.${kind}.uncertain`, { distance, exceptionId: ex.id });
      store.persist();
      return res.status(202).json({ message: 'Location uncertain. Sent for nodal approval.', record, exception: ex, distance, decision });
    }

    store.audit(req.user.id, `attendance.${kind}`, { distance, mode: b.mode });
    store.persist();
    return res.json({ message: kind === 'check-in' ? 'Checked in' : 'Checked out', record, distance, decision });
  } catch (e) { return next(e); }
}

router.post('/attendance/check-in', requireAuth, validate(attendanceSchema), (req, res, next) => markAttendance('check-in', req, res, next));
router.post('/attendance/check-out', requireAuth, validate(attendanceSchema), (req, res, next) => markAttendance('check-out', req, res, next));

router.get('/attendance/me', requireAuth, (req, res) => {
  res.json({ attendance: store.db.attendance.filter((a) => a.userId === req.user.id).sort((x, y) => y.date.localeCompare(x.date)) });
});

// ---------- Reports & exceptions ----------
router.get('/reports/daily', requireAuth, requireRole('admin', 'nodal'), (req, res) => {
  const date = req.query.date || today();
  const employees = store.db.users.filter((u) => u.role === 'employee' && u.status === 'approved');
  const rows = employees.map((u) => {
    const rec = store.db.attendance.find((a) => a.userId === u.id && a.date === date);
    const loc = store.db.locations.find((l) => l.id === u.locationId);
    return { employeeCode: u.employeeCode, name: u.name, location: loc ? loc.name : '', district: loc ? loc.district : '', status: rec ? rec.status : 'absent', checkInAt: rec?.checkInAt || null, checkOutAt: rec?.checkOutAt || null };
  });
  const summary = { date, total: rows.length, present: rows.filter((r) => r.status === 'present').length, pendingException: rows.filter((r) => r.status === 'pending_exception').length, absent: rows.filter((r) => r.status === 'absent').length };
  res.json({ summary, rows });
});

router.post('/exceptions', requireAuth, validate(z.object({ reason: z.string().min(3).max(500) })), (req, res) => {
  const ex = { id: id('exc'), userId: req.user.id, attendanceId: null, date: today(), reason: req.body.reason, status: 'pending', createdAt: new Date().toISOString() };
  store.db.exceptions.push(ex);
  store.audit(req.user.id, 'exception.created', { exceptionId: ex.id });
  store.persist();
  res.status(201).json({ exception: ex });
});

router.get('/exceptions', requireAuth, (req, res) => {
  const list = ['admin', 'nodal'].includes(req.user.role) ? store.db.exceptions : store.db.exceptions.filter((e) => e.userId === req.user.id);
  res.json({ exceptions: list.map((e) => ({ ...e, employee: publicUser(store.db.users.find((u) => u.id === e.userId) || {}) })) });
});

router.patch('/exceptions/:id', requireAuth, requireRole('admin', 'nodal'), validate(z.object({ status: z.enum(['approved', 'rejected']) })), (req, res) => {
  const ex = store.db.exceptions.find((e) => e.id === req.params.id);
  if (!ex) return res.status(404).json({ error: 'Exception not found' });
  ex.status = req.body.status;
  ex.decidedBy = req.user.id;
  ex.decidedAt = new Date().toISOString();
  if (ex.attendanceId) {
    const rec = store.db.attendance.find((a) => a.id === ex.attendanceId);
    if (rec) rec.status = req.body.status === 'approved' ? 'present' : 'absent';
  }
  store.audit(req.user.id, 'exception.decided', { exceptionId: ex.id, status: ex.status });
  store.persist();
  return res.json({ exception: ex });
});

router.get('/audit', requireAuth, requireRole('admin'), (req, res) => res.json({ auditLog: store.db.auditLog.slice(0, 200) }));

module.exports = router;
