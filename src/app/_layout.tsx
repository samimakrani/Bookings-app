import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { StoreProvider } from '@/lib/store';
import { C } from '@/lib/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StoreProvider>
        <StatusBar style="dark" />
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
          <Stack.Screen name="bill/scan" options={{ title: 'Read a bill', presentation: 'modal' }} />
          <Stack.Screen name="bill/[id]" options={{ title: 'Bill' }} />
        </Stack>
      </StoreProvider>
    </SafeAreaProvider>
  );
}
