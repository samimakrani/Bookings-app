import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { Button, Card, Empty, Muted, Row, Screen, Title } from '@/components/ui';
import { notify } from '@/lib/confirm';
import { shortDate } from '@/lib/date';
import { money } from '@/lib/format';
import { useStore } from '@/lib/store';
import { C, R } from '@/lib/theme';

export default function BillsScreen() {
  const { bills, settings } = useStore();
  const sorted = [...bills].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const total = bills.reduce((s, b) => s + b.total, 0);

  const pick = async (source: 'camera' | 'library') => {
    let result: ImagePicker.ImagePickerResult;
    if (source === 'camera' && Platform.OS !== 'web') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) return notify('Camera blocked', 'Allow camera access in your phone settings to scan bills.');
      result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
    } else {
      result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
    }
    if (result.canceled || !result.assets?.[0]) return;
    const a = result.assets[0];
    router.push({ pathname: '/bill/scan', params: { uri: a.uri, width: String(a.width) } });
  };

  return (
    <Screen>
      <Card style={{ backgroundColor: C.primarySoft, borderColor: C.primarySoft }}>
        <Row>
          <Ionicons name="scan" size={28} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Title>Bill reader</Title>
            <Muted>Take a photo of a handwritten bill. The app reads the items and total, you check them, and it's saved as an expense.</Muted>
          </View>
        </Row>
        <Button icon="camera" title="Scan bill with camera" onPress={() => pick('camera')} />
        <Button icon="images-outline" variant="ghost" title="Choose photo from gallery" onPress={() => pick('library')} />
      </Card>

      <Row style={{ justifyContent: 'space-between' }}>
        <Title>Saved bills ({bills.length})</Title>
        <Text style={s.total}>{money(total, settings.currency)}</Text>
      </Row>

      {sorted.length === 0 ? (
        <Empty icon="receipt-outline" text="No bills yet. Scan your first bill above." />
      ) : (
        sorted.map((b) => (
          <Pressable
            key={b.id}
            onPress={() => router.push({ pathname: '/bill/[id]', params: { id: b.id } })}
            style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}>
            <Image source={{ uri: b.imageUri }} style={s.thumb} contentFit="cover" />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={s.vendor} numberOfLines={1}>
                {b.vendor || 'Unknown shop'}
              </Text>
              <Muted>
                {shortDate(b.date)} · {b.items.length} item{b.items.length === 1 ? '' : 's'}
              </Muted>
            </View>
            <Text style={s.amount}>{money(b.total, settings.currency)}</Text>
          </Pressable>
        ))
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  total: { fontSize: 16, fontWeight: '700', color: C.expense },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.card,
    borderRadius: R.md,
    padding: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  thumb: { width: 56, height: 56, borderRadius: R.sm, backgroundColor: C.bg },
  vendor: { fontSize: 16, fontWeight: '700', color: C.text },
  amount: { fontSize: 16, fontWeight: '700', color: C.expense },
});
