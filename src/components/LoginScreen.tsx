import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { Button, Card, Field, Muted, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { cloudConfigured } from '@/lib/supabase';
import { createStyles, useColors } from '@/lib/theme';

type Mode = 'signin' | 'signup' | 'reset';

export function LoginScreen() {
  const C = useColors();
  const s = useStyles();
  const auth = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  if (!cloudConfigured) {
    return (
      <Screen edges={['top']}>
        <Header />
        <Card>
          <Text style={s.h}>Cloud not set up yet</Text>
          <Muted>
            This copy of the app is not connected to a cloud account. Add your Supabase project URL and key to the .env file as
            described in the README, then restart the app.
          </Muted>
        </Card>
      </Screen>
    );
  }

  const submit = async () => {
    setError('');
    setInfo('');
    if (!email.includes('@')) return setError('Please enter your email address.');
    if (mode !== 'reset' && password.length < 6) return setError('Password must be at least 6 characters.');
    setBusy(true);
    try {
      if (mode === 'signin') {
        const e = await auth.signIn(email, password);
        if (e) setError(e);
      } else if (mode === 'signup') {
        const r = await auth.signUp(email, password);
        if (r.error) setError(r.error);
        else if (r.needsConfirm) {
          setInfo('Account created. Open the confirmation email we sent you, then sign in here.');
          setMode('signin');
        }
      } else {
        const e = await auth.resetPassword(email);
        if (e) setError(e);
        else {
          setInfo('If this email has an account, a password reset link is on its way.');
          setMode('signin');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  const title = { signin: 'Sign in', signup: 'Create account', reset: 'Reset password' }[mode];

  return (
    <Screen edges={['top', 'bottom']}>
      <Header />
      <Card>
        <Text style={s.h}>{title}</Text>
        {mode === 'signup' && <Muted>Use the same email and password on every phone to see the same bookings.</Muted>}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          placeholder="you@example.com"
        />
        {mode !== 'reset' && (
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            placeholder="At least 6 characters"
            onSubmitEditing={submit}
          />
        )}
        {error ? <Text style={s.error}>{error}</Text> : null}
        {info ? <Text style={s.info}>{info}</Text> : null}
        {busy ? <ActivityIndicator color={C.primary} style={{ paddingVertical: 12 }} /> : <Button title={title} onPress={submit} />}
      </Card>

      <View style={{ gap: 14, alignItems: 'center' }}>
        {mode !== 'signin' && <Link text="I already have an account" onPress={() => setMode('signin')} />}
        {mode !== 'signup' && <Link text="New here? Create an account" onPress={() => setMode('signup')} />}
        {mode === 'signin' && <Link text="Forgot password?" onPress={() => setMode('reset')} />}
      </View>
    </Screen>
  );
}

function Header() {
  const s = useStyles();
  return (
    <View style={s.header}>
      <View style={s.logo}>
        <Ionicons name="calendar" size={34} color="#fff" />
      </View>
      <Text style={s.appName}>Bookings</Text>
      <Muted>Wedding bookings, bills and money – safely in the cloud</Muted>
    </View>
  );
}

function Link({ text, onPress }: { text: string; onPress: () => void }) {
  const s = useStyles();
  return (
    <Pressable onPress={onPress} hitSlop={8}>
      <Text style={s.link}>{text}</Text>
    </Pressable>
  );
}

const useStyles = createStyles((C) => ({
  header: { alignItems: 'center', gap: 8, paddingTop: 40, paddingBottom: 12 },
  logo: { width: 68, height: 68, borderRadius: 20, backgroundColor: C.primary, alignItems: 'center', justifyContent: 'center' },
  appName: { fontSize: 28, fontWeight: '800', color: C.text },
  h: { fontSize: 20, fontWeight: '700', color: C.text },
  error: { color: C.booked, fontWeight: '600' },
  info: { color: C.free, fontWeight: '600' },
  link: { color: C.primary, fontSize: 15, fontWeight: '600' },
}));
