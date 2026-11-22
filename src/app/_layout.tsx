import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { LoginScreen } from '@/components/LoginScreen';
import { AuthProvider, useAuth } from '@/lib/auth';
import { StoreProvider, useStore } from '@/lib/store';
import { C } from '@/lib/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <Gate />
      </AuthProvider>
    </SafeAreaProvider>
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
  const { ready, sync } = useStore();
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
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: C.bg }}>
      <ActivityIndicator size="large" color={C.primary} />
      {text ? <Text style={{ color: C.muted, fontSize: 15 }}>{text}</Text> : null}
    </View>
  );
}
