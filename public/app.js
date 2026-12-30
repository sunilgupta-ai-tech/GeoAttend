const $ = (id) => document.getElementById(id);
let token = localStorage.getItem('geoattend_token') || '';
let me = null;
let demoCoords = null;
const deviceId = localStorage.getItem('geoattend_device') || (() => { const v = 'web-' + Math.random().toString(36).slice(2); localStorage.setItem('geoattend_device', v); return v; })();

function msg(text) { $('msg').textContent = typeof text === 'string' ? text : JSON.stringify(text, null, 2); }
async function api(path, options = {}) {
  const res = await fetch(path, { ...options, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...(options.headers || {}) } });
  const data = await res.json().catch(() => ({}));
  if (!res.ok && res.status !== 202) throw new Error(data.error || ('HTTP ' + res.status));
  return data;
}

async function loadLocations() {
  const { locations } = await api('/api/locations');
  $('regLocation').innerHTML = locations.map((l) => `<option value="${l.id}">${l.name} (${l.district})</option>`).join('');
}

$('tabLogin').onclick = () => { $('loginForm').classList.remove('hidden'); $('registerForm').classList.add('hidden'); $('tabLogin').classList.add('active'); $('tabRegister').classList.remove('active'); };
$('tabRegister').onclick = () => { $('registerForm').classList.remove('hidden'); $('loginForm').classList.add('hidden'); $('tabRegister').classList.add('active'); $('tabLogin').classList.remove('active'); };

$('otpBtn').onclick = async () => { try { const d = await api('/api/auth/otp/request', { method: 'POST', body: JSON.stringify({ mobile: $('loginMobile').value }) }); msg('OTP sent. Demo OTP: ' + (d.devOtp || '123456')); $('loginOtp').value = d.devOtp || ''; } catch (e) { msg(e.message); } };

$('loginForm').onsubmit = async (e) => { e.preventDefault(); try { const d = await api('/api/auth/otp/verify', { method: 'POST', body: JSON.stringify({ mobile: $('loginMobile').value, otp: $('loginOtp').value, deviceId }) }); token = d.token; localStorage.setItem('geoattend_token', token); await showApp(); msg('Login successful'); } catch (err) { msg(err.message); } };

$('registerForm').onsubmit = async (e) => { e.preventDefault(); try { const d = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: $('regName').value, mobile: $('regMobile').value, employeeCode: $('regCode').value, locationId: $('regLocation').value, aadhaarLast4: $('regAadhaar').value, authMode: $('regMode').value }) }); msg(d.message); } catch (err) { msg(err.message); } };

async function showApp() {
  const d = await api('/api/me');
  me = d;
  $('authCard').classList.add('hidden');
  $('appCard').classList.remove('hidden');
  $('userName').textContent = d.user.name;
  $('userMeta').textContent = `${d.user.role} • ${d.user.employeeCode} • ${d.location ? d.location.name : ''} • radius ${d.location ? d.location.radiusMeters : 500}m`;
  $('mode').value = d.user.authMode || 'aadhaar_face';
  if (['admin', 'nodal'].includes(d.user.role)) { $('adminCard').classList.remove('hidden'); loadAdmin(); }
  loadMyAttendance();
}

$('logoutBtn').onclick = () => { token = ''; localStorage.removeItem('geoattend_token'); location.reload(); };

$('cameraBtn').onclick = async () => {
  try { const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } }); $('camera').srcObject = stream; $('camera').classList.remove('hidden'); msg('Camera opened. Demo face token will be sent with attendance.'); }
  catch { msg('Camera not available. Demo face token will still be used for local checking.'); }
};

$('demoInsideBtn').onclick = () => { if (me?.location) { demoCoords = { lat: me.location.lat, lng: me.location.lng, accuracy: 10 }; $('gpsText').textContent = 'GPS demo: inside office'; } };
$('demoOutsideBtn').onclick = () => { if (me?.location) { demoCoords = { lat: me.location.lat + 0.02, lng: me.location.lng, accuracy: 10 }; $('gpsText').textContent = 'GPS demo: outside radius'; } };

function getCoords() {
  if (demoCoords) return Promise.resolve(demoCoords);
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
    (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy || 0 }),
    () => reject(new Error('GPS permission denied. Use demo location button for local check.')),
    { enableHighAccuracy: true, timeout: 10000 }
  ));
}

async function mark(kind) {
  try {
    const c = await getCoords();
    $('gpsText').textContent = `GPS: ${c.lat.toFixed(6)}, ${c.lng.toFixed(6)} accuracy ${Math.round(c.accuracy)}m`;
    const d = await api('/api/attendance/' + kind, { method: 'POST', body: JSON.stringify({ ...c, mockLocation: false, mode: $('mode').value, faceToken: 'demo-face-ok' }) });
    msg(`${d.message}. Distance: ${d.distance}m, decision: ${d.decision}`);
    loadMyAttendance();
  } catch (e) { msg(e.message); }
}
$('checkInBtn').onclick = () => mark('check-in');
$('checkOutBtn').onclick = () => mark('check-out');

async function loadMyAttendance() {
  try { const d = await api('/api/attendance/me'); $('myAttendance').innerHTML = d.attendance.length ? d.attendance.map((a) => `<div class="item">${a.date} • ${a.status}<br>In: ${a.checkInAt || '-'}<br>Out: ${a.checkOutAt || '-'}</div>`).join('') : '<p class="hint">No attendance yet</p>'; } catch {}
}

$('exceptionForm').onsubmit = async (e) => { e.preventDefault(); try { await api('/api/exceptions', { method: 'POST', body: JSON.stringify({ reason: $('exceptionReason').value }) }); msg('Exception request sent'); $('exceptionReason').value = ''; } catch (err) { msg(err.message); } };

async function loadAdmin() {
  const [emp, exc] = await Promise.all([api('/api/employees'), api('/api/exceptions')]);
  const pending = emp.employees.filter((u) => u.status === 'pending');
  $('pendingEmployees').innerHTML = pending.length ? pending.map((u) => `<div class="item">${u.name} (${u.employeeCode})<br><button onclick="decideEmployee('${u.id}','approved')">Approve</button><button onclick="decideEmployee('${u.id}','rejected')">Reject</button></div>`).join('') : '<p class="hint">No pending employees</p>';
  const pendingExc = exc.exceptions.filter((x) => x.status === 'pending');
  $('exceptions').innerHTML = pendingExc.length ? pendingExc.map((x) => `<div class="item">${x.employee?.name || ''}: ${x.reason}<br><button onclick="decideException('${x.id}','approved')">Approve</button><button onclick="decideException('${x.id}','rejected')">Reject</button></div>`).join('') : '<p class="hint">No pending exceptions</p>';
}
window.decideEmployee = async (id, status) => { await api('/api/employees/' + id + '/status', { method: 'PATCH', body: JSON.stringify({ status }) }); loadAdmin(); };
window.decideException = async (id, status) => { await api('/api/exceptions/' + id, { method: 'PATCH', body: JSON.stringify({ status }) }); loadAdmin(); };

$('reportBtn').onclick = async () => {
  const d = await api('/api/reports/daily');
  $('report').innerHTML = `<p><b>${d.summary.date}</b> Total ${d.summary.total} • Present ${d.summary.present} • Pending ${d.summary.pendingException} • Absent ${d.summary.absent}</p>` +
    '<table><tr><th>Code</th><th>Name</th><th>Location</th><th>Status</th></tr>' +
    d.rows.map((r) => `<tr><td>${r.employeeCode}</td><td>${r.name}</td><td>${r.location}</td><td>${r.status}</td></tr>`).join('') + '</table>';
};

$('locationForm').onsubmit = async (e) => { e.preventDefault(); try { await api('/api/locations', { method: 'POST', body: JSON.stringify({ name: $('locName').value, type: $('locType').value, district: $('locDistrict').value, block: $('locBlock').value, lat: Number($('locLat').value), lng: Number($('locLng').value), radiusMeters: 500 }) }); msg('Location added'); loadLocations(); } catch (err) { msg(err.message); } };

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
loadLocations().catch((e) => msg(e.message));
if (token) showApp().catch(() => { token = ''; localStorage.removeItem('geoattend_token'); });
