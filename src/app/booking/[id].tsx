import { Ionicons } from '@expo/vector-icons';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { Button, Card, Chips, Field, Label, Muted, Row, Screen } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { prettyDate, shortDate, todayKey } from '@/lib/date';
import { money, parseAmount } from '@/lib/format';
import { newId } from '@/lib/id';
import { bookingMarks } from '@/lib/marks';
import { clashes, paidFor, useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { Booking } from '@/lib/types';

const STATUS = ['Confirmed', 'Tentative'] as const;

export default function BookingScreen() {
  const params = useLocalSearchParams<{ id: string; date?: string }>();
  const store = useStore();
  const existing = store.bookings.find((b) => b.id === params.id);
  const isNew = !existing;
  const startDate = params.date ?? todayKey();

  const [customerName, setCustomerName] = useState(existing?.customerName ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [event, setEvent] = useState(existing?.event ?? '');
  const [date, setDate] = useState(existing?.date ?? startDate);
  const [endDate, setEndDate] = useState(existing?.endDate ?? startDate);
  const [status, setStatus] = useState<(typeof STATUS)[number]>(existing?.status === 'tentative' ? 'Tentative' : 'Confirmed');
  const [total, setTotal] = useState(existing?.totalAmount ? String(existing.totalAmount) : '');
  const [advance, setAdvance] = useState('');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState('');

  const { marks } = useMemo(() => bookingMarks(store.bookings, existing?.id), [store.bookings, existing?.id]);
  const overlap = clashes(store.bookings, date, endDate < date ? date : endDate, existing?.id);
  const payments = existing
    ? store.transactions.filter((t) => t.bookingId === existing.id).sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const paid = existing ? paidFor(store.transactions, existing.id) : 0;
  const cur = store.settings.currency;

  const save = () => {
    if (!customerName.trim()) return setError('Please enter the customer name.');
    const end = endDate < date ? date : endDate;
    const booking: Booking = {
      id: existing?.id ?? newId(),
      date,
      endDate: end,
      customerName: customerName.trim(),
      phone: phone.trim(),
      event: event.trim(),
      status: status === 'Confirmed' ? 'confirmed' : 'tentative',
      totalAmount: parseAmount(total),
      notes: notes.trim(),
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    store.saveBooking(booking);
    const adv = parseAmount(advance);
    if (isNew && adv > 0) {
      store.saveTransaction({
        id: newId(),
        type: 'income',
        amount: adv,
        category: 'Booking payment',
        date: todayKey(),
        note: `Advance from ${booking.customerName}`,
        bookingId: booking.id,
      });
    }
    router.back();
  };

  const remove = async () => {
    if (!existing) return;
    if (await confirm('Delete booking?', `${existing.customerName} on ${prettyDate(existing.date)} will be removed. Payments stay in Money.`)) {
      store.deleteBooking(existing.id);
      router.back();
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew ? 'New booking' : 'Edit booking' }} />

      {overlap.length > 0 && (
        <View style={s.warn}>
          <Ionicons name="warning" size={20} color={C.booked} />
          <Text style={s.warnText}>
            Already booked: {overlap.map((b) => `${b.customerName} (${shortDate(b.date)}${b.endDate !== b.date ? '–' + shortDate(b.endDate) : ''})`).join(', ')}
          </Text>
        </View>
      )}

      <Card>
        <Field label="Customer name *" value={customerName} onChangeText={setCustomerName} placeholder="e.g. Ahmed Khan" />
        <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Mobile number" />
        <Field label="Event / purpose" value={event} onChangeText={setEvent} placeholder="Wedding, birthday, stay…" />
      </Card>

      <Card>
        <DateField label="From" value={date} marks={marks} onChange={(k) => { setDate(k); if (endDate < k) setEndDate(k); }} />
        <DateField label="To (last day)" value={endDate < date ? date : endDate} marks={marks} onChange={setEndDate} />
        <Label>Status</Label>
        <Chips options={STATUS} value={status} onChange={setStatus} colors={{ Confirmed: C.booked, Tentative: C.tentative }} />
      </Card>

      <Card>
        <Field label={`Total price (${cur})`} value={total} onChangeText={setTotal} keyboardType="decimal-pad" placeholder="0" />
        {isNew && (
          <Field label={`Advance received now (${cur})`} value={advance} onChangeText={setAdvance} keyboardType="decimal-pad" placeholder="0" />
        )}
        {!isNew && (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Muted>Received</Muted>
              <Text style={[s.amt, { color: C.free }]}>{money(paid, cur)}</Text>
            </Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Muted>Balance due</Muted>
              <Text style={[s.amt, { color: C.booked }]}>{money(Math.max(parseAmount(total) - paid, 0), cur)}</Text>
            </Row>
            {payments.map((p) => (
              <Row key={p.id} style={{ justifyContent: 'space-between' }}>
                <Muted>
                  {shortDate(p.date)} · {p.note || p.category}
                </Muted>
                <Text style={s.small}>{money(p.amount, cur)}</Text>
              </Row>
            ))}
            <Button
              variant="secondary"
              icon="cash-outline"
              title="Record a payment"
              onPress={() =>
                router.push({ pathname: '/transaction/[id]', params: { id: 'new', type: 'income', bookingId: existing!.id } })
              }
            />
          </>
        )}
      </Card>

      <Card>
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Anything to remember" />
      </Card>

      {error ? <Text style={{ color: C.booked, fontWeight: '600' }}>{error}</Text> : null}
      <Button title={isNew ? 'Save booking' : 'Save changes'} icon="checkmark" onPress={save} />
      {!isNew && <Button title="Delete booking" icon="trash-outline" variant="danger" onPress={remove} />}
    </Screen>
  );
}

const s = StyleSheet.create({
  warn: { flexDirection: 'row', gap: 8, backgroundColor: C.bookedSoft, padding: 12, borderRadius: 12, alignItems: 'center' },
  warnText: { flex: 1, color: C.booked, fontWeight: '600' },
  amt: { fontSize: 16, fontWeight: '700' },
  small: { fontSize: 14, color: C.text },
});
