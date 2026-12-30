import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { colors, radius, spacing } from '../theme';

export function GovtHeader({ subtitle }: { subtitle?: string }) {
  return (
    <View style={styles.header}>
      <View style={styles.emblem}>
        <Text style={styles.emblemText}>GA</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.headerTitle}>GeoAttend</Text>
        <Text style={styles.headerSub}>
          {subtitle ?? 'झारखंड सरकार • विभागीय उपस्थिति प्रणाली'}
        </Text>
        <Text style={styles.headerSub2}>Government of Jharkhand • Department Attendance</Text>
      </View>
    </View>
  );
}

export function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Field({
  label,
  error,
  hint,
  ...props
}: { label: string; error?: string; hint?: string } & TextInputProps) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor="#9aa79d"
        style={[styles.input, error ? styles.inputError : null]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!error && hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading,
  disabled,
  variant = 'primary',
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'saffron' | 'outline' | 'danger';
}) {
  const bg =
    variant === 'saffron'
      ? colors.saffronDark
      : variant === 'danger'
        ? colors.danger
        : variant === 'outline'
          ? 'transparent'
          : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1 },
        variant === 'outline' ? styles.buttonOutline : null,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={variant === 'outline' ? colors.primary : '#fff'} />
      ) : (
        <Text style={[styles.buttonText, variant === 'outline' ? { color: colors.primary } : null]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.chip, selected ? styles.chipSelected : null]}
    >
      <Text style={[styles.chipText, selected ? styles.chipTextSelected : null]}>{label}</Text>
    </Pressable>
  );
}

export function StatusPill({ status }: { status: string }) {
  const map: Record<string, { bg: string; fg: string; label: string }> = {
    present: { bg: colors.successBg, fg: colors.success, label: 'Present • उपस्थित' },
    absent: { bg: colors.dangerBg, fg: colors.danger, label: 'Absent • अनुपस्थित' },
    pending_exception: { bg: colors.warningBg, fg: colors.warning, label: 'Pending approval' },
    pending: { bg: colors.warningBg, fg: colors.warning, label: 'Pending' },
    approved: { bg: colors.successBg, fg: colors.success, label: 'Approved' },
    rejected: { bg: colors.dangerBg, fg: colors.danger, label: 'Rejected' },
    not_marked: { bg: colors.infoBg, fg: colors.navy, label: 'Not marked yet' },
  };
  const s = map[status] ?? { bg: colors.infoBg, fg: colors.navy, label: status };
  return (
    <View style={[styles.pill, { backgroundColor: s.bg }]}>
      <Text style={[styles.pillText, { color: s.fg }]}>{s.label}</Text>
    </View>
  );
}

export function Notice({ text, tone = 'info' }: { text: string; tone?: 'info' | 'error' | 'success' | 'warning' }) {
  const bg =
    tone === 'error' ? colors.dangerBg : tone === 'success' ? colors.successBg : tone === 'warning' ? colors.warningBg : colors.infoBg;
  const fg = tone === 'error' ? colors.danger : tone === 'success' ? colors.success : tone === 'warning' ? colors.warning : colors.navy;
  return (
    <View style={[styles.notice, { backgroundColor: bg }]}>
      <Text style={[styles.noticeText, { color: fg }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.primaryDark,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderBottomWidth: 3,
    borderBottomColor: colors.saffron,
  },
  emblem: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.saffron,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  emblemText: { color: colors.primaryDark, fontWeight: '800', fontSize: 18 },
  headerTitle: { color: '#fff', fontSize: 24, fontWeight: '800' },
  headerSub: { color: '#d9ead9', fontSize: 13, fontWeight: '600' },
  headerSub2: { color: '#a9c4ab', fontSize: 11 },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  fieldWrap: { marginBottom: spacing.md },
  label: { fontSize: 13, fontWeight: '700', color: colors.text, marginBottom: spacing.xs },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    backgroundColor: '#fff',
    color: colors.text,
  },
  inputError: { borderColor: colors.danger },
  error: { color: colors.danger, fontSize: 12, marginTop: 4, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 12, marginTop: 4 },
  button: {
    borderRadius: radius.sm,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    minHeight: 50,
  },
  buttonOutline: { borderWidth: 1.5, borderColor: colors.primary },
  buttonText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontWeight: '600', fontSize: 13 },
  chipTextSelected: { color: '#fff' },
  pill: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '700' },
  notice: { borderRadius: radius.sm, padding: 12, marginBottom: spacing.md },
  noticeText: { fontSize: 13, fontWeight: '600', lineHeight: 18 },
});
