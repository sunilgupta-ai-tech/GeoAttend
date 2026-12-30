/**
 * Identity adapters.
 *
 * DEMO MODE (now): mock verification. Only Aadhaar last-4 is accepted/stored.
 * A full Aadhaar number must NEVER be stored in normal tables.
 *
 * PRODUCTION INTEGRATION POINTS:
 * 1) Aadhaar face mode: department onboards as UIDAI AUA/Sub-AUA through an ASA,
 *    app uses UIDAI Face RD service for capture/liveness, backend calls UIDAI
 *    authentication API and receives yes/no. No biometric data is stored here.
 * 2) Own-face mode: registration verified once via Aadhaar, then employee face
 *    is enrolled in the department's own face service (FACE_SERVICE_URL) with
 *    liveness + template stored encrypted in that service, not in this DB.
 * 3) SMS OTP: connect SMS_PROVIDER_API_KEY provider in sendOtp().
 */
const config = require('../config');

async function verifyAadhaarRegistration({ aadhaarLast4 }) {
  if (!/^\d{4}$/.test(String(aadhaarLast4 || ''))) {
    return { ok: false, reason: 'Aadhaar last 4 digits required (demo mode)' };
  }
  // TODO(production): UIDAI eKYC/auth via AUA/ASA. Return reference key only.
  return { ok: true, referenceKey: `demo-ref-${aadhaarLast4}`, mode: 'demo' };
}

async function verifyFace({ mode, faceToken }) {
  // Demo token issued by the PWA camera step. Production: Face RD / face service.
  if (!config.isProduction && typeof faceToken === 'string' && faceToken.startsWith('demo-face-')) {
    return { ok: true, mode, provider: mode === 'aadhaar_face' ? 'UIDAI Face RD (demo mock)' : 'Own face service (demo mock)' };
  }
  if (faceToken !== 'demo-face-ok') return { ok: false, reason: 'Face verification failed (demo)' };
  return { ok: true, mode, provider: mode === 'aadhaar_face' ? 'UIDAI Face RD (demo mock)' : 'Own face service (demo mock)' };
}

async function sendOtp(mobile) {
  if (config.isProduction) {
    // TODO(production): call SMS provider here; never return the OTP.
    throw new Error('SMS OTP provider not configured');
  }
  console.log(`[GeoAttend DEV] OTP for ${mobile}: ${config.devOtp}`);
  return config.devOtp;
}

module.exports = { verifyAadhaarRegistration, verifyFace, sendOtp };
