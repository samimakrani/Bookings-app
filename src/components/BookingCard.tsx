import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { prettyDate, shortDate } from '@/lib/date';
import { money } from '@/lib/format';
import { paidFor, useStore } from '@/lib/store';
import { createStyles, R, useColors } from '@/lib/theme';
import { Booking } from '@/lib/types';

export function BookingCard({ booking }: { booking: Booking }) {
  const C = useColors();
  const s = useStyles();
  const { transactions, settings } = useStore();
  const paid = paidFor(transactions, booking.id);
  const due = Math.max(booking.totalAmount - paid, 0);
  const color = booking.status === 'confirmed' ? C.booked : C.tentative;
  const range =
    booking.date === booking.endDate ? prettyDate(booking.date) : `${shortDate(booking.date)} → ${prettyDate(booking.endDate)}`;

  return (
    <Pressable
      onPress={() => router.push({ pathname: '/booking/[id]', params: { id: booking.id } })}
      style={({ pressed }) => [s.card, { borderLeftColor: color, opacity: pressed ? 0.85 : 1 }]}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={s.name}>{booking.customerName || 'Unnamed booking'}</Text>
        {booking.event ? <Text style={s.sub}>{booking.event}</Text> : null}
        <Text style={s.sub}>{range}</Text>
        {booking.address ? (
          <Text style={s.sub} numberOfLines={1}>
            <Ionicons name="location-outline" size={12} /> {booking.address}
          </Text>
        ) : null}
        {booking.phone ? (
          <Text style={s.sub}>
            <Ionicons name="call-outline" size={12} /> {booking.phone}
          </Text>
        ) : null}
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={[s.badge, { backgroundColor: color }]}>{booking.status === 'confirmed' ? 'Booked' : 'Tentative'}</Text>
        {booking.totalAmount > 0 && (
          <Text style={[s.money, { color: due > 0 ? C.booked : C.free }]}>
            {due > 0 ? `Due ${money(due, settings.currency)}` : 'Fully paid'}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const useStyles = createStyles((C) => ({
  card: {
    flexDirection: 'row',
    gap: 10,
    backgroundColor: C.card,
    borderRadius: R.md,
    padding: 14,
    borderWidth: 1,
    borderColor: C.border,
    borderLeftWidth: 5,
  },
  name: { fontSize: 16, fontWeight: '700', color: C.text },
  sub: { fontSize: 13, color: C.muted },
  badge: { color: '#fff', fontSize: 12, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  money: { fontSize: 13, fontWeight: '700' },
}));
