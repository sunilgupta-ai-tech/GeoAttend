import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card, Chip, Field, GovtHeader, Notice, PrimaryButton } from '../components/ui';
import { api, ApiError } from '../services/api';
import { getDeviceId } from '../services/storage';
import { colors, spacing } from '../theme';
import type { AuthMode, GeoLocation, Session } from '../types';
import {
  isValidAadhaarLast4,
  isValidEmployeeCode,
  isValidMobile,
  isValidName,
  isValidOtp,
} from '../utils/validation';

export function WelcomeScreen({ onLogin, onRegister }: { onLogin: () => void; onRegister: () => void }) {
  return (
    <View style={styles.flex}>
      <GovtHeader />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>स्वागत है • Welcome</Text>
        <Text style={styles.body}>
          GeoAttend se aap apne assigned office / school / hospital ke{' '}
          <Text style={styles.bold}>500 metre radius</Text> ke andar mobile se biometric
          attendance laga sakte hain.
        </Text>
        <Card>
          <Text style={styles.cardTitle}>Kaise kaam karta hai?</Text>
          <Text style={styles.step}>1. Registration — Aadhaar verification (demo) + nodal officer approval</Text>
          <Text style={styles.step}>2. Login — registered mobile number par OTP</Text>
          <Text style={styles.step}>3. Attendance — GPS location check + face verification</Text>
          <Text style={styles.step}>4. Report — nodal officer daily present/absent report dekhta hai</Text>
        </Card>
        <Notice text="Demo version: dummy data ke saath hai. Asli Aadhaar number kabhi mat daalna — sirf last 4 digit." tone="warning" />
        <PrimaryButton title="Login karein • लॉगिन" onPress={onLogin} />
        <PrimaryButton title="Naya registration • पंजीकरण" variant="outline" onPress={onRegister} />
      </ScrollView>
    </View>
  );
}

export function LoginScreen({
  onBack,
  onRegister,
  onLoggedIn,
}: {
  onBack: () => void;
  onRegister: () => void;
  onLoggedIn: (s: Session) => void;
}) {
  const [mobile, setMobile] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [loading, setLoading] = useState(false);

  async function sendOtp() {
    setError('');
    if (!isValidMobile(mobile)) {
      setFieldError('Sahi 10-digit mobile number daalein (6-9 se shuru)');
      return;
    }
    setFieldError('');
    setLoading(true);
    try {
      const res = await api.requestOtp(mobile.trim());
      setOtpSent(true);
      setDevOtp(res.devOtp ?? null);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'OTP bhejne mein problem hui');
    } finally {
      setLoading(false);
    }
  }

  async function verify() {
    setError('');
    if (!isValidOtp(otp)) {
      setFieldError('6-digit OTP daalein');
      return;
    }
    setFieldError('');
    setLoading(true);
    try {
      const deviceId = await getDeviceId();
      const session = await api.verifyOtp(mobile.trim(), otp.trim(), deviceId);
      onLoggedIn(session);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Login fail ho gaya');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.flex}>
      <GovtHeader subtitle="Employee Login • कर्मचारी लॉगिन" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wapas</Text></Pressable>
        <Text style={styles.title}>Login</Text>
        {error ? <Notice text={error} tone="error" /> : null}
        <Field
          label="Mobile number • मोबाइल नंबर"
          value={mobile}
          onChangeText={(v) => setMobile(v.replace(/\D/g, '').slice(0, 10))}
          keyboardType="phone-pad"
          placeholder="10-digit mobile number"
          error={!otpSent ? fieldError : undefined}
          editable={!otpSent}
          maxLength={10}
        />
        {!otpSent ? (
          <PrimaryButton title="OTP bhejein" onPress={sendOtp} loading={loading} />
        ) : (
          <>
            <Notice
              text={`OTP ${mobile} par bheja gaya hai.${devOtp ? ` Demo OTP screen par dikh raha hai: ${devOtp}` : ''}`}
              tone="success"
            />
            <Field
              label="OTP • ओटीपी"
              value={otp}
              onChangeText={(v) => setOtp(v.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              placeholder="6-digit OTP"
              error={fieldError}
              maxLength={6}
            />
            <PrimaryButton title="Verify karke login karein" onPress={verify} loading={loading} />
            <PrimaryButton
              title="Number badlein / OTP dobara bhejein"
              variant="outline"
              onPress={() => { setOtpSent(false); setOtp(''); setDevOtp(null); }}
            />
          </>
        )}
        <Card>
          <Text style={styles.cardTitle}>Demo login • डेमो लॉगिन (tap karke bharein)</Text>
          {[
            { label: 'Employee — Demo Employee', mobile: '7777777777' },
            { label: 'Nodal Officer — District Nodal Officer', mobile: '8888888888' },
            { label: 'Admin — Department Admin', mobile: '9999999999' },
          ].map((d) => (
            <Pressable
              key={d.mobile}
              onPress={() => { setMobile(d.mobile); setOtpSent(false); setOtp(''); setDevOtp(null); setError(''); setFieldError(''); }}
            >
              <Text style={styles.step}>{d.label} • {d.mobile}</Text>
            </Pressable>
          ))}
          <Text style={styles.step}>Registration se bana account bhi save rehta hai — approval ke baad usi mobile number se login karein.</Text>
        </Card>
        <Text style={styles.linkText}>
          Pehli baar hai?{' '}
          <Text style={styles.link} onPress={onRegister}>Registration karein</Text>
        </Text>
      </ScrollView>
    </View>
  );
}

const DESIGNATIONS = ['Clerk', 'Teacher', 'Health Worker', 'Block Staff', 'Officer', 'Other'];

export function RegisterScreen({
  onBack,
  onRegistered,
}: {
  onBack: () => void;
  onRegistered: (name: string) => void;
}) {
  const [locations, setLocations] = useState<GeoLocation[]>([]);
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [employeeCode, setEmployeeCode] = useState('');
  const [designation, setDesignation] = useState('Clerk');
  const [locationId, setLocationId] = useState('');
  const [aadhaarLast4, setAadhaarLast4] = useState('');
  const [authMode, setAuthMode] = useState<AuthMode>('aadhaar_face');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.locations()
      .then((r) => setLocations(r.locations))
      .catch((e) => setError(e instanceof ApiError ? e.message : 'Locations load nahi hui'));
  }, []);

  function validate(): boolean {
    const e: Record<string, string> = {};
    if (!isValidName(name)) e.name = 'Poora naam sahi se likhein (sirf akshar)';
    if (!isValidMobile(mobile)) e.mobile = 'Sahi 10-digit mobile number daalein';
    if (!isValidEmployeeCode(employeeCode)) e.employeeCode = 'Employee ID daalein (jaise EMP101)';
    if (!locationId) e.locationId = 'Apna office / school / hospital chunein';
    if (!isValidAadhaarLast4(aadhaarLast4)) e.aadhaarLast4 = 'Aadhaar ke sirf last 4 digit daalein';
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit() {
    setError('');
    if (!validate()) return;
    setLoading(true);
    try {
      await api.register({
        name: name.trim(),
        mobile: mobile.trim(),
        employeeCode: employeeCode.trim().toUpperCase(),
        designation,
        locationId,
        aadhaarLast4: aadhaarLast4.trim(),
        authMode,
      });
      onRegistered(name.trim());
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Registration fail ho gaya');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.flex}>
      <GovtHeader subtitle="Employee Registration • पंजीकरण" />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable onPress={onBack}><Text style={styles.back}>‹ Wapas</Text></Pressable>
        <Text style={styles.title}>Registration</Text>
        {error ? <Notice text={error} tone="error" /> : null}
        <Field label="Poora naam • पूरा नाम" value={name} onChangeText={setName} placeholder="Jaise: Ramesh Kumar" error={errors.name} autoCapitalize="words" />
        <Field label="Mobile number" value={mobile} onChangeText={(v) => setMobile(v.replace(/\D/g, '').slice(0, 10))} keyboardType="phone-pad" placeholder="10-digit mobile number" error={errors.mobile} maxLength={10} />
        <Field label="Employee ID" value={employeeCode} onChangeText={setEmployeeCode} placeholder="Jaise: EMP101" error={errors.employeeCode} autoCapitalize="characters" />
        <Text style={styles.label}>Pad / Designation</Text>
        <View style={styles.chipRow}>
          {DESIGNATIONS.map((d) => (
            <Chip key={d} label={d} selected={designation === d} onPress={() => setDesignation(d)} />
          ))}
        </View>
        <Text style={styles.label}>District → Block/Circle → Office/School/Hospital</Text>
        {errors.locationId ? <Text style={styles.fieldError}>{errors.locationId}</Text> : null}
        {locations.map((loc) => (
          <Pressable
            key={loc.id}
            onPress={() => setLocationId(loc.id)}
            style={[styles.locationRow, locationId === loc.id ? styles.locationSelected : null]}
          >
            <Text style={styles.locationName}>{loc.name}</Text>
            <Text style={styles.locationMeta}>
              {loc.district} district • {loc.block || '—'} • {loc.type} • {loc.radiusMeters}m radius
            </Text>
          </Pressable>
        ))}
        <Field
          label="Aadhaar last 4 digit (demo)"
          value={aadhaarLast4}
          onChangeText={(v) => setAadhaarLast4(v.replace(/\D/g, '').slice(0, 4))}
          keyboardType="number-pad"
          placeholder="Sirf last 4 digit"
          hint="Poora Aadhaar number kabhi mat daalna. Production mein UIDAI verification hoga."
          error={errors.aadhaarLast4}
          maxLength={4}
        />
        <Text style={styles.label}>Attendance face mode</Text>
        <View style={styles.chipRow}>
          <Chip label="Aadhaar Face" selected={authMode === 'aadhaar_face'} onPress={() => setAuthMode('aadhaar_face')} />
          <Chip label="Own Face System" selected={authMode === 'own_face'} onPress={() => setAuthMode('own_face')} />
        </View>
        <PrimaryButton title="Registration submit karein" onPress={submit} loading={loading} />
      </ScrollView>
    </View>
  );
}

export function PendingScreen({ name, onLogin }: { name: string; onLogin: () => void }) {
  return (
    <View style={styles.flex}>
      <GovtHeader subtitle="Registration Pending • अनुमोदन लंबित" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>Dhanyavaad, {name} ji</Text>
        <Notice
          text="Aapka registration mil gaya hai. Nodal officer ke approval ke baad aap OTP se login kar sakenge."
          tone="warning"
        />
        <Card>
          <Text style={styles.cardTitle}>Aage kya hoga?</Text>
          <Text style={styles.step}>1. Nodal officer aapki details verify karega</Text>
          <Text style={styles.step}>2. Approval ke baad registered mobile se login karein</Text>
          <Text style={styles.step}>3. Pehle login par aapka phone device bind ho jayega</Text>
        </Card>
        <PrimaryButton title="Login screen par jayein" onPress={onLogin} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.md, paddingBottom: spacing.xl },
  title: { fontSize: 24, fontWeight: '800', color: colors.text, marginVertical: spacing.md },
  body: { fontSize: 15, lineHeight: 22, color: colors.text, marginBottom: spacing.md },
  bold: { fontWeight: '800' },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.primaryDark, marginBottom: spacing.sm },
  step: { fontSize: 14, lineHeight: 21, color: colors.text, marginBottom: 4 },
  back: { color: colors.primary, fontWeight: '700', fontSize: 15, marginTop: spacing.sm },
  linkText: { textAlign: 'center', color: colors.muted, marginTop: spacing.md, fontSize: 14 },
  link: { color: colors.primary, fontWeight: '800' },
  label: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: spacing.sm, marginTop: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  locationRow: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    marginBottom: spacing.sm,
  },
  locationSelected: { borderColor: colors.primary, backgroundColor: colors.successBg, borderWidth: 2 },
  locationName: { fontWeight: '700', color: colors.text, fontSize: 15 },
  locationMeta: { color: colors.muted, fontSize: 12, marginTop: 2 },
  fieldError: { color: colors.danger, fontSize: 12, fontWeight: '600', marginBottom: spacing.sm },
});
