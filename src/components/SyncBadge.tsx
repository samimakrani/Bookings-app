import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { useStore } from '@/lib/store';
import { createStyles, useColors } from '@/lib/theme';

/** Small cloud indicator in the header: saved, uploading, or waiting for internet. */
export function SyncBadge() {
  const C = useColors();
  const s = useStyles();
  const { sync } = useStore();
  const go = () => router.push('/settings');
  if (sync.state === 'syncing') {
    return (
      <Pressable onPress={go} style={s.badge} accessibilityLabel="Syncing">
        <ActivityIndicator size="small" color={C.muted} />
      </Pressable>
    );
  }
  if (sync.state === 'offline') {
    return (
      <Pressable onPress={go} style={[s.badge, { backgroundColor: C.tentativeSoft }]} accessibilityLabel="Not synced">
        <Ionicons name="cloud-offline-outline" size={18} color="#8A5A00" />
        <Text style={[s.text, { color: C.warnText }]}>{sync.pending ? `${sync.pending} waiting` : 'Offline'}</Text>
      </Pressable>
    );
  }
  return (
    <Pressable onPress={go} style={s.badge} accessibilityLabel="Saved to cloud">
      <Ionicons name="cloud-done-outline" size={20} color={C.free} />
    </Pressable>
  );
}

const useStyles = createStyles((C) => ({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: 12, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999 },
  text: { fontSize: 12, fontWeight: '700' },
}));
