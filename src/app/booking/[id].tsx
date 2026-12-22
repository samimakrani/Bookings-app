import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

import { BillImage } from '@/components/BillImage';
import { DateField } from '@/components/DateField';
import { Button, Card, Chips, Field, Label, Muted, Row, Screen } from '@/components/ui';
import { BillReadError, readBill } from '@/lib/billReader';
import { confirm } from '@/lib/confirm';
import { isValidKey, prettyDate, shortDate, todayKey } from '@/lib/date';
import { money, parseAmount } from '@/lib/format';
import { newId } from '@/lib/id';
import { prepareBillPhoto } from '@/lib/images';
import { bookingMarks } from '@/lib/marks';
import { pickBillPhoto } from '@/lib/pickPhoto';
import { getApiKey } from '@/lib/secrets';
import { clashes, paidFor, useStore } from '@/lib/store';
import { createStyles, R, useColors } from '@/lib/theme';
import { Booking } from '@/lib/types';

const STATUS = ['Confirmed', 'Tentative'] as const;
type Msg = { kind: 'ok' | 'warn'; text: string } | null;
const num = (n: number | null) => (n === null || n === undefined ? '' : String(n));

export default function BookingScreen() {
  const C = useColors();
  const s = useStyles();
  const params = useLocalSearchParams<{ id: string; date?: string; photoUri?: string; photoWidth?: string }>();
  const store = useStore();
  const existing = store.bookings.find((b) => b.id === params.id);
  const isNew = !existing;
  const startDate = params.date ?? todayKey();
  const cur = store.settings.currency;

  const [customerName, setCustomerName] = useState(existing?.customerName ?? '');
  const [phone, setPhone] = useState(existing?.phone ?? '');
  const [address, setAddress] = useState(existing?.address ?? '');
  const [event, setEvent] = useState(existing?.event ?? '');
  const [date, setDate] = useState(existing?.date ?? startDate);
  const [endDate, setEndDate] = useState(existing?.endDate ?? startDate);
  const [status, setStatus] = useState<(typeof STATUS)[number]>(existing?.status === 'tentative' ? 'Tentative' : 'Confirmed');
  const [total, setTotal] = useState(existing?.totalAmount ? String(existing.totalAmount) : '');
  const [advance, setAdvance] = useState('');
  const [notes, setNotes] = useState(existing?.notes ?? '');
  const [error, setError] = useState('');

  // Bill photo: either already saved on the booking, or a new one waiting to be saved.
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const autoStarted = useRef(false);

  const { marks } = useMemo(() => bookingMarks(store.bookings, existing?.id), [store.bookings, existing?.id]);
  const overlap = clashes(store.bookings, date, endDate < date ? date : endDate, existing?.id);
  const payments = existing
    ? store.transactions.filter((t) => t.bookingId === existing.id).sort((a, b) => a.date.localeCompare(b.date))
    : [];
  const paid = existing ? paidFor(store.transactions, existing.id) : 0;
  const totalNum = parseAmount(total);
  const remaining = Math.max(totalNum - (isNew ? parseAmount(advance) : paid), 0);

  const scan = useCallback(async (picked: { uri: string; width: number }) => {
    setMsg(null);
    setReading(true);
    try {
      const p = await prepareBillPhoto(picked.uri, picked.width);
      setPhoto(p);
      const key = await getApiKey();
      if (!key) {
        setMsg({ kind: 'warn', text: 'Bill photo attached. To fill the details automatically, add a free Gemini key in Settings.' });
        return;
      }
      const r = await readBill(key, p.base64);
      if (r.customer_name) setCustomerName(r.customer_name);
      if (r.phone) setPhone(r.phone);
      if (r.address) setAddress(r.address);
      if (r.bill_amount !== null) setTotal(num(r.bill_amount));
      else if (r.advance !== null && r.remaining !== null) setTotal(num(r.advance + r.remaining));
      if (r.advance !== null) setAdvance(num(r.advance));
      if (isValidKey(r.event_date)) {
        setDate(r.event_date);
        setEndDate(r.event_date);
      }
      const notes: string[] = [];
      if (r.bill_amount !== null && r.advance !== null && r.remaining !== null && Math.abs(r.bill_amount - r.advance - r.remaining) > 0.5) {
        notes.push(`on the bill, advance ${money(r.advance, cur)} + remaining ${money(r.remaining, cur)} does not equal ${money(r.bill_amount, cur)}`);
      }
      if (r.unclear) notes.push(r.unclear);
      if (!isValidKey(r.event_date)) notes.push('no date on the bill, so choose the booking date below');
      setMsg(
        notes.length
          ? { kind: 'warn', text: `Bill read. Please check: ${notes.join('; ')}.` }
          : { kind: 'ok', text: 'Bill read. Check the details, then save.' },
      );
    } catch (e) {
      setMsg({ kind: 'warn', text: e instanceof BillReadError ? e.message : `Could not read the bill: ${String(e)}` });
    } finally {
      setReading(false);
    }
  }, [cur]);

  // Opened from the Bills tab with a photo already chosen.
  useEffect(() => {
    if (autoStarted.current || !params.photoUri) return;
    autoStarted.current = true;
    scan({ uri: params.photoUri, width: Number(params.photoWidth) || 0 });
  }, [params.photoUri, params.photoWidth, scan]);

  const pickAndScan = async (source: 'camera' | 'library') => {
    const picked = await pickBillPhoto(source);
    if (picked) scan(picked);
  };

  const save = async () => {
    if (!customerName.trim()) return setError('Please enter the customer name.');
    const end = endDate < date ? date : endDate;
    const id = existing?.id ?? newId();
    let billPath = existing?.billPath;
    if (photo) {
      try {
        if (billPath) store.removeBillPhoto(billPath);
        billPath = await store.saveBillPhoto(id, photo.uri, photo.base64);
      } catch (e) {
        return setError(`Could not save the bill photo: ${String(e)}`);
      }
    }
    const booking: Booking = {
      id,
      date,
      endDate: end,
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      event: event.trim(),
      status: status === 'Confirmed' ? 'confirmed' : 'tentative',
      totalAmount: totalNum,
      notes: notes.trim(),
      billPath,
      createdAt: existing?.createdAt ?? new Date().toISOString(),
    };
    store.saveBooking(booking);
    const adv = parseAmount(advance);
    if (isNew && adv > 0) {
      store.saveTransaction({
        id: newId(),
        type: 'income',
        amount: adv,
        category: 'Advance',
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

  const hasPhoto = !!(photo || existing?.billPath);

  return (
    <Screen>
      <Stack.Screen options={{ title: isNew ? 'New booking' : 'Booking' }} />

      <Card>
        <Label>Booking bill</Label>
        {photo ? (
          <Image source={{ uri: photo.uri }} style={s.photo} contentFit="contain" />
        ) : existing?.billPath ? (
          <BillImage path={existing.billPath} style={s.photo} contentFit="contain" />
        ) : (
          <Muted>Scan the handwritten bill and the details below are filled in for you.</Muted>
        )}
        {reading && (
          <Row style={{ justifyContent: 'center', paddingVertical: 6 }}>
            <ActivityIndicator color={C.primary} />
            <Text style={s.reading}>Reading the bill…</Text>
          </Row>
        )}
        {msg && (
          <View style={[s.msg, { backgroundColor: msg.kind === 'ok' ? C.freeSoft : C.tentativeSoft }]}>
            <Ionicons name={msg.kind === 'ok' ? 'checkmark-circle' : 'alert-circle'} size={20} color={msg.kind === 'ok' ? C.free : C.warnText} />
            <Text style={{ flex: 1, color: msg.kind === 'ok' ? C.free : C.warnText }}>{msg.text}</Text>
          </View>
        )}
        <Row>
          <Button style={{ flex: 1 }} variant="secondary" icon="camera" title={hasPhoto ? 'Rescan' : 'Scan bill'} onPress={() => pickAndScan('camera')} disabled={reading} />
          <Button style={{ flex: 1 }} variant="ghost" icon="images-outline" title="Gallery" onPress={() => pickAndScan('library')} disabled={reading} />
        </Row>
      </Card>

      {overlap.length > 0 && (
        <View style={s.warn}>
          <Ionicons name="warning" size={20} color={C.booked} />
          <Text style={s.warnText}>
            Already booked: {overlap.map((b) => `${b.customerName} (${shortDate(b.date)}${b.endDate !== b.date ? '–' + shortDate(b.endDate) : ''})`).join(', ')}
          </Text>
        </View>
      )}

      <Card>
        <Field label="Customer name *" value={customerName} onChangeText={setCustomerName} placeholder="Name on the bill" />
        <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="Mobile number" />
        <Field label="Address" value={address} onChangeText={setAddress} multiline placeholder="Customer address" />
      </Card>

      <Card>
        <DateField label="Booking date" value={date} marks={marks} onChange={(k) => { setDate(k); if (endDate < k) setEndDate(k); }} />
        <DateField label="Till (last day)" value={endDate < date ? date : endDate} marks={marks} onChange={setEndDate} />
        <Label>Status</Label>
        <Chips options={STATUS} value={status} onChange={setStatus} colors={{ Confirmed: C.booked, Tentative: C.tentative }} />
      </Card>

      <Card>
        <Field label={`Bill amount (${cur})`} value={total} onChangeText={setTotal} keyboardType="decimal-pad" placeholder="0" />
        {isNew ? (
          <Field label={`Advance paid (${cur})`} value={advance} onChangeText={setAdvance} keyboardType="decimal-pad" placeholder="0" />
        ) : (
          <>
            <Row style={{ justifyContent: 'space-between' }}>
              <Muted>Paid so far</Muted>
              <Text style={[s.amt, { color: C.free }]}>{money(paid, cur)}</Text>
            </Row>
            {payments.map((p) => (
              <Row key={p.id} style={{ justifyContent: 'space-between' }}>
                <Muted>
                  {shortDate(p.date)} · {p.note || p.category}
                </Muted>
                <Text style={s.small}>{money(p.amount, cur)}</Text>
              </Row>
            ))}
          </>
        )}
        <View style={[s.remaining, { backgroundColor: remaining > 0 ? C.bookedSoft : C.freeSoft }]}>
          <Text style={s.remainingLabel}>Remaining payment</Text>
          <Text style={[s.remainingValue, { color: remaining > 0 ? C.booked : C.free }]}>
            {remaining > 0 ? money(remaining, cur) : 'Fully paid'}
          </Text>
        </View>
        {!isNew && remaining > 0 && (
          <Button
            icon="cash-outline"
            title="Record a payment"
            onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: 'new', type: 'income', bookingId: existing!.id } })}
          />
        )}
      </Card>

      <Card>
        <Field label="Function (optional)" value={event} onChangeText={setEvent} placeholder="Wedding, reception, mehndi…" />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline placeholder="Anything to remember" />
      </Card>

      {error ? <Text style={{ color: C.booked, fontWeight: '600' }}>{error}</Text> : null}
      <Button title={isNew ? 'Save booking' : 'Save changes'} icon="checkmark" onPress={save} disabled={reading} />
      {!isNew && <Button title="Delete booking" icon="trash-outline" variant="danger" onPress={remove} />}
    </Screen>
  );
}

const useStyles = createStyles((C) => ({
  photo: { width: '100%', height: 240, borderRadius: R.md, backgroundColor: '#111' },
  reading: { fontSize: 15, fontWeight: '600', color: C.text },
  msg: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: R.md, alignItems: 'center' },
  warn: { flexDirection: 'row', gap: 8, backgroundColor: C.bookedSoft, padding: 12, borderRadius: 12, alignItems: 'center' },
  warnText: { flex: 1, color: C.booked, fontWeight: '600' },
  amt: { fontSize: 16, fontWeight: '700' },
  small: { fontSize: 14, color: C.text },
  remaining: { borderRadius: R.md, padding: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  remainingLabel: { fontSize: 15, fontWeight: '600', color: C.text },
  remainingValue: { fontSize: 20, fontWeight: '800' },
}));
