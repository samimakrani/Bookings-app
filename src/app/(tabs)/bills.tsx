import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { BillImage } from '@/components/BillImage';
import { Button, Card, Empty, Muted, Row, Screen, Title } from '@/components/ui';
import { shortDate } from '@/lib/date';
import { money } from '@/lib/format';
import { pickBillPhoto } from '@/lib/pickPhoto';
import { paidFor, useStore } from '@/lib/store';
import { createStyles, R, useColors } from '@/lib/theme';

export default function BillsScreen() {
  const C = useColors();
  const s = useStyles();
  const { bookings, transactions, settings } = useStore();
  const [q, setQ] = useState('');
  const query = q.trim().toLowerCase();
  const withBills = bookings
    .filter((b) => b.billPath)
    .filter((b) => !query || `${b.customerName} ${b.phone} ${b.address}`.toLowerCase().includes(query))
    .sort((a, b) => b.date.localeCompare(a.date));

  const scan = async (source: 'camera' | 'library') => {
    const p = await pickBillPhoto(source);
    if (p) router.push({ pathname: '/booking/[id]', params: { id: 'new', photoUri: p.uri, photoWidth: String(p.width) } });
  };

  return (
    <Screen>
      <Card style={{ backgroundColor: C.primarySoft, borderColor: C.primarySoft }}>
        <Row>
          <Ionicons name="scan" size={28} color={C.primary} />
          <View style={{ flex: 1 }}>
            <Title>Scan a booking bill</Title>
            <Muted>
              Take a photo of the handwritten bill. Name, phone, address, bill amount, advance and remaining are read for you. Then
              pick the date and save.
            </Muted>
          </View>
        </Row>
        <Button icon="camera" title="Scan bill with camera" onPress={() => scan('camera')} />
        <Button icon="images-outline" variant="ghost" title="Choose photo from gallery" onPress={() => scan('library')} />
      </Card>

      <Title>Saved bills ({bookings.filter((b) => b.billPath).length})</Title>
      <TextInput style={s.search} value={q} onChangeText={setQ} placeholder="Search name, phone or address" placeholderTextColor={C.placeholder} keyboardAppearance={C.scheme} />

      {withBills.length === 0 ? (
        <Empty icon="receipt-outline" text={query ? 'No bill matches your search.' : 'No bills yet. Scan your first bill above.'} />
      ) : (
        withBills.map((b) => {
          const due = Math.max(b.totalAmount - paidFor(transactions, b.id), 0);
          return (
            <Pressable
              key={b.id}
              onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id } })}
              style={({ pressed }) => [s.row, pressed && { opacity: 0.8 }]}>
              <BillImage path={b.billPath!} style={s.thumb} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={s.name} numberOfLines={1}>
                  {b.customerName}
                </Text>
                <Muted>
                  {shortDate(b.date)}
                  {b.phone ? ` · ${b.phone}` : ''}
                </Muted>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.amount}>{money(b.totalAmount, settings.currency)}</Text>
                <Text style={[s.due, { color: due > 0 ? C.booked : C.free }]}>
                  {due > 0 ? `Due ${money(due, settings.currency)}` : 'Paid'}
                </Text>
              </View>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}

const useStyles = createStyles((C) => ({
  search: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 16,
    color: C.text,
  },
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
  name: { fontSize: 16, fontWeight: '700', color: C.text },
  amount: { fontSize: 16, fontWeight: '700', color: C.text },
  due: { fontSize: 13, fontWeight: '700' },
}));
