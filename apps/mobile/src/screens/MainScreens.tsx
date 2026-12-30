import * as Location from 'expo-location';
import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, Chip, GovtHeader, Notice, PrimaryButton, StatusPill } from '../components/ui';
import { api, ApiError, API_BASE_URL } from '../services/api';
import { colors, spacing } from '../theme';
import type { AttendanceRecord, AuthMode, DailyReport, Session, User } from '../types';
import { formatDate, formatTime, haversineMeters, todayKey } from '../utils/validation';

interface GpsFix {
  lat: number;
  lng: number;
  accuracy: number;
  source: 'gps' | 'demo-inside' | 'demo-outside';
}

export function DashboardScreen({ session }: { session: Session }) {
  const { user, location } = session;
  const [today, setToday] = useState<AttendanceRecord | null>(null);
  const [mode, setMode] = useState<AuthMode>(user.authMode ?? 'aadhaar_face');
  const [fix, setFix] = useState<GpsFix | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);
  const [faceOpen, setFaceOpen] = useState(false);
  const [facePhoto, setFacePhoto] = useState<string | null>(null);
  const [pendingKind, setPendingKind] = useState<'check-in' | 'check-out'>('check-in');
  const [facing, setFacing] = useState<'front' | 'back'>('front');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');

  const loadToday = useCallback(async () => {
    try {
      const r = await api.myAttendance();
      setToday(r.attendance.find((a) => a.date === todayKey()) ?? null);
    } catch {
      // dashboard still usable; error shown on action
    }
  }, []);

  useEffect(() => { loadToday(); }, [loadToday]);

  const distance =
    fix && location ? haversineMeters(fix.lat, fix.lng, location.lat, location.lng) : null;
  const inside = distance !== null && location ? distance + fix!.accuracy <= location.radiusMeters : null;

  async function useRealGps() {
    setError(''); setMessage('');
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') {
      setError('Location permission nahi mili. Settings mein GeoAttend ko location allow karein.');
      return;
    }
    setBusy(true);
    try {
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      setFix({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracy: Math.round(pos.coords.accuracy ?? 0),
        source: 'gps',
      });
    } catch {
      setError('GPS location nahi mil rahi. Khule area mein try karein ya demo location use karein.');
    } finally {
      setBusy(false);
    }
  }

  function useDemo(kind: 'inside' | 'outside') {
    if (!location) return;
    setError(''); setMessage('');
    // ~100m from centre = inside; ~2km north = outside the 500m radius.
    const offset = kind === 'inside' ? 0.0009 : 0.018;
    setFix({ lat: location.lat + offset, lng: location.lng, accuracy: 10, source: kind === 'inside' ? 'demo-inside' : 'demo-outside' });
  }

  async function mark(kind: 'check-in' | 'check-out') {
    setError(''); setMessage('');
    if (!fix) {
      setError('Pehle GPS location lein (ya demo location chunein).');
      return;
    }
    if (!cameraPermission?.granted) {
      const res = await requestCameraPermission();
      if (!res.granted) {
        setError('Face verification ke liye camera permission chahiye.');
        return;
      }
    }
    setPendingKind(kind);
    setFacePhoto(null);
    setFacing('front');
    setCameraReady(false);
    setCameraError('');
    setFaceOpen(true);
  }

  async function captureFace() {
    try {
      const photo = await cameraRef.current?.takePictureAsync({ quality: 0.5 });
      if (photo?.uri) setFacePhoto(photo.uri);
    } catch {
      setError('Photo nahi li ja saki. Dobara try karein.');
      setFaceOpen(false);
    }
  }

  async function confirmFace() {
    if (!fix) return;
    setFaceOpen(false);
    setBusy(true);
    try {
      // Demo face token from the captured photo. Production: UIDAI Face RD
      // (aadhaar_face) or department face service with liveness (own_face).
      const payload = {
        lat: fix.lat,
        lng: fix.lng,
        accuracy: fix.accuracy,
        mockLocation: false,
        mode,
        faceToken: `demo-face-${Date.now()}`,
      };
      const res = pendingKind === 'check-in' ? await api.checkIn(payload) : await api.checkOut(payload);
      setMessage(`${res.message} • Office se doori: ${res.distance}m`);
      await loadToday();
    } catch (e) {
      if (e instanceof ApiError && e.status === 202) {
        setMessage(e.message);
        await loadToday();
      } else {
        setError(e instanceof ApiError ? e.message : 'Attendance fail ho gayi');
      }
    } finally {
      setBusy(false);
    }
  }

  const checkedIn = Boolean(today?.checkInAt);
  const checkedOut = Boolean(today?.checkOutAt);

  return (
    <View style={styles.flex}>
      <GovtHeader subtitle="Attendance Dashboard • उपस्थिति" />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await loadToday(); setRefreshing(false); }} />}
      >
        <Card>
          <Text style={styles.empName}>{user.name}</Text>
          <Text style={styles.meta}>
            {user.employeeCode} • {user.role === 'employee' ? 'Employee' : user.role === 'nodal' ? 'Nodal Officer' : 'Admin'}
            {user.designation ? ` • ${user.designation}` : ''}
          </Text>
          <Text style={styles.meta}>
            📍 {location ? `${location.name}, ${location.district}` : 'Location assigned nahi hai'}
          </Text>
          <Text style={styles.meta}>Radius: {location?.radiusMeters ?? 500} metre ke andar attendance lagegi</Text>
          <View style={{ marginTop: spacing.sm }}>
            <StatusPill status={today ? today.status : 'not_marked'} />
          </View>
          <View style={styles.timeRow}>
            <View style={styles.timeBox}>
              <Text style={styles.timeLabel}>Check-in</Text>
              <Text style={styles.timeValue}>{formatTime(today?.checkInAt ?? null)}</Text>
            </View>
            <View style={styles.timeBox}>
              <Text style={styles.timeLabel}>Check-out</Text>
              <Text style={styles.timeValue}>{formatTime(today?.checkOutAt ?? null)}</Text>
            </View>
          </View>
        </Card>

        {message ? <Notice text={message} tone="success" /> : null}
        {error ? <Notice text={error} tone="error" /> : null}

        <Card>
          <Text style={styles.cardTitle}>1. Location check</Text>
          {fix ? (
            <Text style={styles.body}>
              {fix.source === 'gps' ? 'GPS location mili' : fix.source === 'demo-inside' ? 'Demo location: office ke andar' : 'Demo location: office ke bahar'}
              {'\n'}Office se doori: <Text style={styles.bold}>{distance}m</Text> • GPS accuracy: {fix.accuracy}m
              {'\n'}
              <Text style={{ color: inside ? colors.success : colors.danger, fontWeight: '800' }}>
                {inside ? '✓ Radius ke andar hain' : '✗ Radius ke bahar hain'}
              </Text>
            </Text>
          ) : (
            <Text style={styles.body}>Attendance se pehle apni location check karein.</Text>
          )}
          <PrimaryButton title="GPS location lein" variant="outline" onPress={useRealGps} loading={busy} />
          <View style={styles.row}>
            <View style={styles.half}><PrimaryButton title="Demo: andar" variant="outline" onPress={() => useDemo('inside')} /></View>
            <View style={styles.half}><PrimaryButton title="Demo: bahar" variant="outline" onPress={() => useDemo('outside')} /></View>
          </View>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>2. Face verification mode</Text>
          <View style={styles.chipRow}>
            <Chip label="Aadhaar Face" selected={mode === 'aadhaar_face'} onPress={() => setMode('aadhaar_face')} />
            <Chip label="Own Face System" selected={mode === 'own_face'} onPress={() => setMode('own_face')} />
          </View>
          <Text style={styles.meta}>
            {mode === 'aadhaar_face'
              ? 'Production mein UIDAI Face RD se Aadhaar face match hoga. Demo mein mock verification hai.'
              : 'Production mein department face service + liveness check hoga. Demo mein mock verification hai.'}
          </Text>
        </Card>

        <Card>
          <Text style={styles.cardTitle}>3. Attendance lagayein</Text>
          {!checkedIn ? (
            <PrimaryButton title="Check-In karein" onPress={() => mark('check-in')} loading={busy} />
          ) : !checkedOut ? (
            <PrimaryButton title="Check-Out karein" variant="saffron" onPress={() => mark('check-out')} loading={busy} />
          ) : (
            <Notice text="Aaj ki attendance complete hai. Dhanyavaad!" tone="success" />
          )}
        </Card>
      </ScrollView>
      <Modal visible={faceOpen} animationType="slide" onRequestClose={() => setFaceOpen(false)}>
        <View style={styles.faceWrap}>
          <Text style={styles.faceTitle}>Face Verification • चेहरा सत्यापन</Text>
          <Text style={styles.faceHint}>
            {mode === 'aadhaar_face' ? 'Aadhaar Face mode (demo)' : 'Own Face System mode (demo)'} — chehra gol ghare mein rakhein, achhi roshni mein photo lein.
          </Text>
          {cameraError ? <Notice text={cameraError} tone="error" /> : null}
          {!cameraPermission?.granted ? (
            <Card>
              <Text style={styles.body}>Face verification ke liye camera permission chahiye.</Text>
              <PrimaryButton title="Camera permission dein" onPress={async () => { const r = await requestCameraPermission(); if (!r.granted) setCameraError('Camera permission nahi mili. Phone Settings > Apps > Expo Go > Permissions > Camera allow karein, phir app dobara kholein.'); }} />
            </Card>
          ) : facePhoto ? (
            <Image source={{ uri: facePhoto }} style={styles.facePreview} />
          ) : (
            <View style={styles.faceCameraBox}>
              <CameraView
                key={facing}
                ref={cameraRef}
                style={styles.faceCamera}
                facing={facing}
                active={faceOpen}
                onCameraReady={() => setCameraReady(true)}
                onMountError={(e) => setCameraError(`Camera start nahi hua: ${e.message}. Neeche camera badal kar try karein.`)}
              />
              <View style={styles.faceCircle} pointerEvents="none" />
              {!cameraReady ? <Text style={styles.faceLoading}>Camera khul raha hai…</Text> : null}
            </View>
          )}
          {facePhoto ? (
            <>
              <PrimaryButton title="Verify karke attendance lagayein" onPress={confirmFace} loading={busy} />
              <PrimaryButton title="Dobara photo lein" variant="outline" onPress={() => setFacePhoto(null)} />
            </>
          ) : (
            <>
              <PrimaryButton title="Photo lein • Capture" onPress={captureFace} loading={!cameraReady && Boolean(cameraPermission?.granted)} />
              <PrimaryButton title={facing === 'front' ? 'Back camera try karein' : 'Front camera try karein'} variant="outline" onPress={() => { setCameraReady(false); setCameraError(''); setFacing(facing === 'front' ? 'back' : 'front'); }} />
            </>
          )}
          <PrimaryButton title="Cancel" variant="outline" onPress={() => setFaceOpen(false)} />
        </View>
      </Modal>
    </View>
  );
}

export function HistoryScreen() {
  const [rows, setRows] = useState<AttendanceRecord[]>([]);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await api.myAttendance();
      setRows(r.attendance);
      setError('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'History load nahi hui');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <View style={styles.flex}>
      <GovtHeader subtitle="My Attendance • मेरी उपस्थिति" />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <Text style={styles.title}>Attendance History</Text>
        {error ? <Notice text={error} tone="error" /> : null}
        {rows.length === 0 && !error ? (
          <Notice text="Abhi tak koi attendance record nahi hai. Dashboard se check-in karein." />
        ) : null}
        {rows.map((r) => (
          <Card key={r.id}>
            <View style={styles.rowBetween}>
              <Text style={styles.bold}>{formatDate(r.date)}</Text>
              <StatusPill status={r.status} />
            </View>
            <Text style={styles.meta}>
              Check-in: {formatTime(r.checkInAt)} • Check-out: {formatTime(r.checkOutAt)}
            </Text>
            {(r.events ?? []).map((ev, i) => (
              <Text key={i} style={styles.meta}>
                {ev.kind} • doori {ev.distance}m • {ev.mode === 'aadhaar_face' ? 'Aadhaar Face' : 'Own Face'}
              </Text>
            ))}
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

export function ProfileScreen({ session, onLogout }: { session: Session; onLogout: () => void }) {
  const { user, location } = session;
  return (
    <View style={styles.flex}>
      <GovtHeader subtitle="Profile • प्रोफ़ाइल" />
      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <Text style={styles.empName}>{user.name}</Text>
          <Text style={styles.meta}>Employee ID: {user.employeeCode}</Text>
          <Text style={styles.meta}>Mobile: {user.mobile}</Text>
          <Text style={styles.meta}>Role: {user.role}</Text>
          {user.designation ? <Text style={styles.meta}>Designation: {user.designation}</Text> : null}
          <Text style={styles.meta}>
            Assigned location: {location ? `${location.name}, ${location.district}` : '—'}
          </Text>
          <Text style={styles.meta}>
            Aadhaar: {user.aadhaarLast4 ? `XXXX XXXX ${user.aadhaarLast4}` : '—'} (sirf last 4)
          </Text>
          <Text style={styles.meta}>
            Face mode: {user.authMode === 'own_face' ? 'Own Face System' : 'Aadhaar Face'}
          </Text>
        </Card>
        <Card>
          <Text style={styles.cardTitle}>App jaankari</Text>
          <Text style={styles.meta}>GeoAttend v1.0.0 (Demo)</Text>
          <Text style={styles.meta}>Server: {API_BASE_URL}</Text>
          <Text style={styles.meta}>
            Yeh demo version hai. Production mein UIDAI approval, SMS OTP aur government hosting lagega.
          </Text>
        </Card>
        <PrimaryButton title="Logout" variant="danger" onPress={onLogout} />
      </ScrollView>
    </View>
  );
}

export function ReportScreen() {
  const [report, setReport] = useState<DailyReport | null>(null);
  const [pending, setPending] = useState<User[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [rep, emp] = await Promise.all([api.dailyReport(), api.employees()]);
      setReport(rep);
      setPending(emp.employees.filter((u) => u.status === 'pending'));
      setError('');
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Report load nahi hui');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function decide(user: User, status: 'approved' | 'rejected') {
    try {
      await api.setEmployeeStatus(user.id, status);
      setMessage(`${user.name} ka registration ${status === 'approved' ? 'approve' : 'reject'} ho gaya.`);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Action fail ho gaya');
    }
  }

  return (
    <View style={styles.flex}>
      <GovtHeader subtitle="Nodal / Admin Report • रिपोर्ट" />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false); }} />}
      >
        <Text style={styles.title}>Aaj ki Report</Text>
        {error ? <Notice text={error} tone="error" /> : null}
        {message ? <Notice text={message} tone="success" /> : null}
        {report ? (
          <>
            <View style={styles.summaryRow}>
              <View style={[styles.summaryBox, { backgroundColor: colors.infoBg }]}>
                <Text style={styles.summaryNum}>{report.summary.total}</Text>
                <Text style={styles.summaryLabel}>Total</Text>
              </View>
              <View style={[styles.summaryBox, { backgroundColor: colors.successBg }]}>
                <Text style={[styles.summaryNum, { color: colors.success }]}>{report.summary.present}</Text>
                <Text style={styles.summaryLabel}>Present</Text>
              </View>
              <View style={[styles.summaryBox, { backgroundColor: colors.warningBg }]}>
                <Text style={[styles.summaryNum, { color: colors.warning }]}>{report.summary.pendingException}</Text>
                <Text style={styles.summaryLabel}>Pending</Text>
              </View>
              <View style={[styles.summaryBox, { backgroundColor: colors.dangerBg }]}>
                <Text style={[styles.summaryNum, { color: colors.danger }]}>{report.summary.absent}</Text>
                <Text style={styles.summaryLabel}>Absent</Text>
              </View>
            </View>
            {report.rows.map((r) => (
              <Card key={r.employeeCode}>
                <View style={styles.rowBetween}>
                  <Text style={styles.bold}>{r.name}</Text>
                  <StatusPill status={r.status} />
                </View>
                <Text style={styles.meta}>{r.employeeCode} • {r.location}, {r.district}</Text>
                <Text style={styles.meta}>In: {formatTime(r.checkInAt)} • Out: {formatTime(r.checkOutAt)}</Text>
              </Card>
            ))}
          </>
        ) : null}

        <Text style={styles.title}>Pending Registration Approval</Text>
        {pending.length === 0 ? <Notice text="Koi pending registration nahi hai." tone="success" /> : null}
        {pending.map((u) => (
          <Card key={u.id}>
            <Text style={styles.bold}>{u.name}</Text>
            <Text style={styles.meta}>{u.employeeCode} • {u.mobile}</Text>
            <View style={styles.row}>
              <View style={styles.half}><PrimaryButton title="Approve" onPress={() => decide(u, 'approved')} /></View>
              <View style={styles.half}><PrimaryButton title="Reject" variant="danger" onPress={() => decide(u, 'rejected')} /></View>
            </View>
          </Card>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, paddingBottom: spacing.xl },
  title: { fontSize: 22, fontWeight: '800', color: colors.text, marginVertical: spacing.md },
  empName: { fontSize: 20, fontWeight: '800', color: colors.primaryDark },
  meta: { color: colors.muted, fontSize: 13, marginTop: 4, lineHeight: 18 },
  body: { fontSize: 14, lineHeight: 21, color: colors.text, marginBottom: spacing.sm },
  bold: { fontWeight: '800', color: colors.text },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.primaryDark, marginBottom: spacing.sm },
  timeRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  timeBox: { flex: 1, backgroundColor: colors.background, borderRadius: 10, padding: 12, alignItems: 'center' },
  timeLabel: { fontSize: 12, color: colors.muted, fontWeight: '700' },
  timeValue: { fontSize: 18, fontWeight: '800', color: colors.text, marginTop: 2 },
  row: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.sm },
  summaryRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  summaryBox: { flex: 1, borderRadius: 12, padding: 12, alignItems: 'center' },
  summaryNum: { fontSize: 22, fontWeight: '800', color: colors.navy },
  summaryLabel: { fontSize: 11, fontWeight: '700', color: colors.muted },
  faceWrap: { flex: 1, backgroundColor: colors.background, padding: spacing.md, justifyContent: 'center' },
  faceTitle: { fontSize: 22, fontWeight: '800', color: colors.primaryDark, textAlign: 'center', marginBottom: spacing.sm },
  faceHint: { fontSize: 14, color: colors.muted, textAlign: 'center', marginBottom: spacing.md, lineHeight: 20 },
  faceCameraBox: { height: 380, borderRadius: 16, overflow: 'hidden', marginBottom: spacing.md, backgroundColor: '#000' },
  faceCamera: { flex: 1 },
  faceCircle: { position: 'absolute', alignSelf: 'center', top: 55, width: 250, height: 250, borderRadius: 125, borderWidth: 3, borderColor: '#ffffff' },
  facePreview: { height: 380, borderRadius: 16, marginBottom: spacing.md },
  faceLoading: { position: 'absolute', alignSelf: 'center', bottom: 16, color: '#ffffff', fontWeight: '800', backgroundColor: 'rgba(0,0,0,0.55)', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
});
