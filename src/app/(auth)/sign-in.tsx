import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { ApiError, PORTAL_URL } from '@/api/client';
import { useAuth } from '@/auth/AuthProvider';
import { AppText, Button, Notice, Screen, TextField, type TextInputRef } from '@/components/ui';
import { Logo } from '@/components/Logo';
import { space, useTheme } from '@/theme';

export default function SignIn() {
  const t = useTheme();
  const { login } = useAuth();
  const [studentId, setStudentId] = useState('');
  const [password, setPassword] = useState('');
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
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await login(studentId.trim(), password);
      router.replace('/');
    } catch (e) {
      setFormError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen edges={['top', 'bottom']}>
        <View style={[styles.brand, { backgroundColor: t.brand }]}>
          <Logo size={48} />
          <AppText variant="small" color="#cfe8dc" style={{ fontWeight: '600', letterSpacing: 1 }}>
            KNUST · GIV OFFICE
          </AppText>
          <AppText variant="title" color="#ffffff">
            Ability Connect
          </AppText>
          <AppText color="#e3f1eb">Follow your registration, ask the GIV Office for support, and see every reply.</AppText>
        </View>

        <AppText variant="heading">Sign in</AppText>
        {formError ? (
          <Notice tone="error" title="Couldn't sign you in">
            {formError}
          </Notice>
        ) : null}

        <TextField
          label="Student ID"
          hint="The number on your student ID card"
          value={studentId}
          onChangeText={setStudentId}
          keyboardType="number-pad"
          autoComplete="username"
          textContentType="username"
          returnKeyType="next"
          onSubmitEditing={() => passwordRef.current?.focus()}
          error={errors.studentId}
        />
        <TextField
          ref={passwordRef}
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          error={errors.password}
        />
        <Button label={busy ? 'Signing in…' : 'Sign in'} icon="log-in-outline" onPress={submit} busy={busy} />

        <View style={{ gap: space.sm }}>
          <AppText variant="small" muted>
            Forgotten your password? Contact the GIV Office and an officer will help you.
          </AppText>
          <Button
            variant="ghost"
            label="About the GIV Office"
            icon="information-circle-outline"
            onPress={() => router.push('/about')}
          />
          <Button
            variant="ghost"
            label="Open the student portal on the web"
            icon="open-outline"
            onPress={() => void WebBrowser.openBrowserAsync(PORTAL_URL)}
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  brand: { borderRadius: 24, padding: space.xl, gap: space.sm },
});
