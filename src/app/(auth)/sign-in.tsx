import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ApiError } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { EyeIcon, EyeSlashIcon, PersonSimpleCircleIcon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { AppText, Button, IconButton, Notice, TextField, TextLink, type TextInputRef } from '@/components/ui';
import { giv } from '@/content/site';
import { haptic } from '@/lib/haptics';
import { openPortal } from '@/lib/links';
import { radius, space, useTheme } from '@/theme';

export default function SignIn() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { login } = useAuth();
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [errors, setErrors] = useState<{ studentId?: string; password?: string }>({});
  const [formError, setFormError] = useState('');
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputRef>(null);

  async function submit() {
    const next: typeof errors = {};
    if (!/^\d{6,10}$/.test(studentId.trim())) next.studentId = 'Enter your Student ID. It is a number, for example 20761234.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    setFormError('');
    if (Object.keys(next).length) return haptic.warning();
    setBusy(true);
    try {
      await login(studentId.trim(), password);
      haptic.success();
      router.replace('/');
    } catch (e) {
      haptic.warning();
      setFormError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.brand }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled" bounces={false}>
        <View style={[styles.brand, { paddingTop: insets.top + space.lg }]}>
          <View style={styles.brandTop}>
            <Logo size={56} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Accessibility settings"
              accessibilityHint="Text size, contrast, easy-read font and more"
              onPress={() => router.push('/accessibility' as never)}
              hitSlop={4}
              style={({ pressed }) => [styles.a11y, { backgroundColor: pressed ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.14)' }]}
            >
              <PersonSimpleCircleIcon size={26} color={t.onBrand} weight="bold" />
            </Pressable>
          </View>
          <View style={{ gap: space.xs }}>
            <AppText variant="display" color={t.onBrand}>
              Ability Connect
            </AppText>
            <AppText color={t.onBrandMuted}>Your link to the KNUST {giv.short}</AppText>
          </View>
        </View>

        <View style={[styles.sheet, { backgroundColor: t.canvas, paddingBottom: insets.bottom + space.xl }]}>
          <View style={styles.inner}>
            <View style={{ gap: space.xs }}>
              <AppText variant="title">Sign in</AppText>
              <AppText muted>Use the same details as the student portal.</AppText>
            </View>

            {formError ? (
              <Notice tone="error" title="Couldn't sign you in">
                {formError}
              </Notice>
            ) : null}

            <TextField
              label="Student ID"
              value={studentId}
              onChangeText={setStudentId}
              keyboardType="number-pad"
              autoComplete="username"
              textContentType="username"
              returnKeyType="next"
              placeholder="e.g. 20761234"
              onSubmitEditing={() => passwordRef.current?.focus()}
              error={errors.studentId}
            />
            <TextField
              ref={passwordRef}
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!show}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={submit}
              error={errors.password}
              trailing={
                <IconButton
                  tone="plain"
                  icon={show ? EyeSlashIcon : EyeIcon}
                  label={show ? 'Hide password' : 'Show password'}
                  onPress={() => setShow((s) => !s)}
                />
              }
            />
            <Button label={busy ? 'Signing in…' : 'Sign in'} busy={busy} onPress={submit} />

            <AppText variant="small" muted style={{ textAlign: 'center' }}>
              Forgotten your password? Call the GIV Office on {giv.phone}.
            </AppText>

            <View style={styles.links}>
              <TextLink label="About the GIV Office" onPress={() => router.push('/about')} />
              <AppText muted importantForAccessibility="no">
                ·
              </AppText>
              <TextLink label="Student portal" accessibilityLabel="Open the student portal on the web" onPress={() => openPortal()} />
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  brand: { paddingHorizontal: space.xl, paddingBottom: space.xxl + space.lg, gap: space.xl },
  brandTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: space.md },
  a11y: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  sheet: { flex: 1, borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl, marginTop: -space.lg, paddingTop: space.xl },
  inner: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: space.xl, gap: space.lg },
  links: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' },
});
