import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LoginScreen, PendingScreen, RegisterScreen, WelcomeScreen } from '../screens/AuthScreens';
import { DashboardScreen, HistoryScreen, ProfileScreen, ReportScreen } from '../screens/MainScreens';
import { api, setAuthToken } from '../services/api';
import { clearSession, loadSession, saveSession } from '../services/storage';
import { colors } from '../theme';
import type { Session } from '../types';

type AuthRoute = 'welcome' | 'login' | 'register' | 'pending';
type Tab = 'dashboard' | 'history' | 'report' | 'profile';

/**
 * Simple state routing (no navigation library) so the codebase stays easy
 * to read and modify. Swap for React Navigation when the app grows.
 */
export default function AppRoot() {
  const [booting, setBooting] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [authRoute, setAuthRoute] = useState<AuthRoute>('welcome');
  const [pendingName, setPendingName] = useState('');
  const [tab, setTab] = useState<Tab>('dashboard');

  useEffect(() => {
    (async () => {
      const saved = await loadSession();
      if (saved) {
        setAuthToken(saved.token);
        try {
          const me = await api.me();
          const fresh = { token: saved.token, user: me.user, location: me.location };
          setSession(fresh);
          await saveSession(fresh);
        } catch {
          // Backend unreachable or token expired: keep saved session for
          // offline viewing; actions will show a clear server error.
          setSession(saved);
        }
      }
      setBooting(false);
    })();
  }, []);

  async function handleLoggedIn(s: Session) {
    setAuthToken(s.token);
    setSession(s);
    setTab('dashboard');
    await saveSession(s);
  }

  async function handleLogout() {
    setAuthToken(null);
    setSession(null);
    setAuthRoute('welcome');
    await clearSession();
  }

  if (booting) {
    return (
      <View style={styles.boot}>
        <StatusBar style="dark" />
        <Text style={styles.bootTitle}>GeoAttend</Text>
        <Text style={styles.bootSub}>झारखंड सरकार • विभागीय उपस्थिति प्रणाली</Text>
        <ActivityIndicator color={colors.primary} style={{ marginTop: 24 }} />
      </View>
    );
  }

  if (!session) {
    return (
      <View style={styles.flex}>
        <StatusBar style="light" />
        {authRoute === 'welcome' && (
          <WelcomeScreen onLogin={() => setAuthRoute('login')} onRegister={() => setAuthRoute('register')} />
        )}
        {authRoute === 'login' && (
          <LoginScreen
            onBack={() => setAuthRoute('welcome')}
            onRegister={() => setAuthRoute('register')}
            onLoggedIn={handleLoggedIn}
          />
        )}
        {authRoute === 'register' && (
          <RegisterScreen
            onBack={() => setAuthRoute('welcome')}
            onRegistered={(name) => { setPendingName(name); setAuthRoute('pending'); }}
          />
        )}
        {authRoute === 'pending' && (
          <PendingScreen name={pendingName} onLogin={() => setAuthRoute('login')} />
        )}
      </View>
    );
  }

  const isAdmin = session.user.role === 'admin' || session.user.role === 'nodal';
  const tabs: Array<{ key: Tab; label: string; icon: string }> = [
    { key: 'dashboard', label: 'Attendance', icon: '◎' },
    { key: 'history', label: 'History', icon: '☰' },
    ...(isAdmin ? [{ key: 'report' as Tab, label: 'Report', icon: '▦' }] : []),
    { key: 'profile', label: 'Profile', icon: '◉' },
  ];

  return (
    <View style={styles.flex}>
      <StatusBar style="light" />
      <View style={styles.flex}>
        {tab === 'dashboard' && <DashboardScreen session={session} />}
        {tab === 'history' && <HistoryScreen />}
        {tab === 'report' && isAdmin && <ReportScreen />}
        {tab === 'profile' && <ProfileScreen session={session} onLogout={handleLogout} />}
      </View>
      <View style={styles.tabBar}>
        {tabs.map((t) => (
          <Pressable key={t.key} style={styles.tabItem} onPress={() => setTab(t.key)}>
            <Text style={[styles.tabIcon, tab === t.key ? styles.tabActive : null]}>{t.icon}</Text>
            <Text style={[styles.tabLabel, tab === t.key ? styles.tabActive : null]}>{t.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  boot: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background, padding: 24 },
  bootTitle: { fontSize: 36, fontWeight: '800', color: colors.primaryDark },
  bootSub: { color: colors.muted, marginTop: 8, fontWeight: '600', textAlign: 'center' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#fff',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingBottom: 18,
    paddingTop: 8,
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabIcon: { fontSize: 20, color: colors.muted },
  tabLabel: { fontSize: 11, fontWeight: '700', color: colors.muted, marginTop: 2 },
  tabActive: { color: colors.primary },
});
