import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useMemo } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoginScreen } from '@/components/LoginScreen';
import { AuthProvider, useAuth } from '@/lib/auth';
import { StoreProvider, useStore } from '@/lib/store';
import { ThemeProvider, useColors, useThemePref } from '@/lib/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <Themed>
          <AuthProvider>
            <Gate />
          </AuthProvider>
        </Themed>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** Applies the chosen colours to the navigation bars, status bar and the phone's window background. */
function Themed({ children }: { children: React.ReactNode }) {
  const C = useColors();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(C.bg).catch(() => {});
  }, [C.bg]);
  const navTheme = useMemo(() => {
    const base = C.scheme === 'dark' ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: { ...base.colors, primary: C.primary, background: C.bg, card: C.card, text: C.text, border: C.border },
    };
  }, [C]);
  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={C.scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </NavThemeProvider>
  );
}

function Gate() {
  const { session, loading } = useAuth();
  if (loading) return <Loading text="" />;
  if (!session) return <LoginScreen />;
  return (
    // key: switching accounts starts from a clean store
    <StoreProvider key={session.user.id} userId={session.user.id}>
      <App />
    </StoreProvider>
  );
}

function App() {
  const C = useColors();
  const { ready, sync, settings } = useStore();
  const [pref, setPref] = useThemePref();
  // A theme chosen on another phone (or before reinstalling) comes back from the cloud.
  useEffect(() => {
    if (settings.theme && settings.theme !== pref) setPref(settings.theme);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.theme]);
  // First time on this phone: wait for the cloud copy instead of showing an empty calendar.
  if (!ready || (sync.lastSync === null && sync.state === 'syncing')) return <Loading text="Loading your bookings…" />;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.card },
        headerTintColor: C.text,
        headerTitleStyle: { fontWeight: '700' },
        contentStyle: { backgroundColor: C.bg },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="booking/[id]" options={{ title: 'Booking', presentation: 'modal' }} />
      <Stack.Screen name="transaction/[id]" options={{ title: 'Money entry', presentation: 'modal' }} />
    </Stack>
  );
}

function Loading({ text }: { text: string }) {
  const C = useColors();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: C.bg }}>
      <ActivityIndicator size="large" color={C.primary} />
      {text ? <Text style={{ color: C.muted, fontSize: 15 }}>{text}</Text> : null}
    </View>
  );
}
