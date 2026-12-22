import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { BookingCard } from '@/components/BookingCard';
import { Legend, MonthCalendar } from '@/components/MonthCalendar';
import { Button, Card, Muted, Screen, Title } from '@/components/ui';
import { fromKey, monthGrid, prettyDate, todayKey } from '@/lib/date';
import { bookingMarks } from '@/lib/marks';
import { bookingsOn, useStore } from '@/lib/store';
import { createStyles, R, useColors } from '@/lib/theme';

export default function CalendarScreen() {
  const C = useColors();
  const s = useStyles();
  const { bookings } = useStore();
  const today = todayKey();
  const [selected, setSelected] = useState(today);
  const t = fromKey(today);
  const [ym, setYm] = useState({ y: t.getFullYear(), m: t.getMonth() });

  const { marks, labels } = useMemo(() => bookingMarks(bookings), [bookings]);
  const onDay = bookingsOn(bookings, selected);
  const status = onDay.some((b) => b.status === 'confirmed') ? 'booked' : onDay.length ? 'tentative' : 'free';

  const monthDays = monthGrid(ym.y, ym.m).filter(Boolean) as string[];
  const bookedCount = monthDays.filter((k) => marks[k]).length;

  const upcoming = bookings
    .filter((b) => b.endDate >= today)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5);

  const banner = {
    booked: { bg: C.booked, icon: 'close-circle' as const, text: 'BOOKED' },
    tentative: { bg: C.tentative, icon: 'help-circle' as const, text: 'TENTATIVE (not confirmed)' },
    free: { bg: C.free, icon: 'checkmark-circle' as const, text: 'AVAILABLE' },
  }[status];

  return (
    <Screen>
      <Card>
        <MonthCalendar
          year={ym.y}
          month={ym.m}
          onChangeMonth={(y, m) => setYm({ y, m })}
          selected={selected}
          onSelect={setSelected}
          marks={marks}
          labels={labels}
        />
        <Legend />
        <Muted style={{ textAlign: 'center' }}>
          {bookedCount} of {monthDays.length} days booked this month
        </Muted>
      </Card>

      <View style={[s.banner, { backgroundColor: banner.bg }]}>
        <Ionicons name={banner.icon} size={34} color="#fff" />
        <View style={{ flex: 1 }}>
          <Text style={s.bannerDate}>{prettyDate(selected)}</Text>
          <Text style={s.bannerStatus}>{banner.text}</Text>
        </View>
      </View>

      {onDay.map((b) => (
        <BookingCard key={b.id} booking={b} />
      ))}

      <Button
        icon="add-circle-outline"
        title={status === 'free' ? 'Book this date' : 'Add another booking on this date'}
        variant={status === 'free' ? 'primary' : 'secondary'}
        onPress={() => router.push({ pathname: '/booking/[id]', params: { id: 'new', date: selected } })}
      />

      <Card>
        <Title>Upcoming bookings</Title>
        {upcoming.length === 0 ? (
          <Muted>No upcoming bookings yet. Tap a date above to add one.</Muted>
        ) : (
          upcoming.map((b) => <BookingCard key={b.id} booking={b} />)
        )}
      </Card>
    </Screen>
  );
}

const useStyles = createStyles((C) => ({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: R.lg },
  bannerDate: { color: '#fff', fontSize: 15, fontWeight: '600', opacity: 0.95 },
  bannerStatus: { color: '#fff', fontSize: 24, fontWeight: '800', letterSpacing: 0.5 },
}));
