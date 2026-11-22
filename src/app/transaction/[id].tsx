import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { DateField } from '@/components/DateField';
import { Button, Card, Chips, Field, Label, Muted, Screen } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { todayKey } from '@/lib/date';
import { parseAmount } from '@/lib/format';
import { newId } from '@/lib/id';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, TxType } from '@/lib/types';

const TYPES = ['Income', 'Expense'] as const;

export default function TransactionScreen() {
  const params = useLocalSearchParams<{ id: string; type?: TxType; bookingId?: string }>();
  const store = useStore();
  const existing = store.transactions.find((t) => t.id === params.id);
  const bookingId = existing?.bookingId ?? params.bookingId;
  const booking = store.bookings.find((b) => b.id === bookingId);

  const [type, setType] = useState<TxType>(existing?.type ?? params.type ?? 'expense');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const cats = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const [category, setCategory] = useState(existing?.category ?? (booking ? 'Booking payment' : cats[0]));
  const [date, setDate] = useState(existing?.date ?? todayKey());
  const [note, setNote] = useState(existing?.note ?? (booking ? `Payment from ${booking.customerName}` : ''));
  const [error, setError] = useState('');

  const changeType = (t: TxType) => {
    setType(t);
    const list = t === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
    if (!list.includes(category)) setCategory(list[0]);
  };

  const save = () => {
    const amt = parseAmount(amount);
    if (amt <= 0) return setError('Please enter an amount.');
    store.saveTransaction({
      id: existing?.id ?? newId(),
      type,
      amount: amt,
      category,
      date,
      note: note.trim(),
      bookingId: type === 'income' ? bookingId : undefined,
      billId: existing?.billId,
    });
    router.back();
  };

  const remove = async () => {
    if (existing && (await confirm('Delete entry?', 'This money entry will be removed.'))) {
      store.deleteTransaction(existing.id);
      router.back();
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: existing ? 'Edit entry' : type === 'income' ? 'Money in' : 'Money out' }} />
      {booking && <Muted>For booking: {booking.customerName}</Muted>}
      <Card>
        <Chips
          options={TYPES}
          value={type === 'income' ? 'Income' : 'Expense'}
          onChange={(v) => changeType(v === 'Income' ? 'income' : 'expense')}
          colors={{ Income: C.income, Expense: C.expense }}
        />
        <Field
          label={`Amount (${store.settings.currency})`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0"
          autoFocus={!existing}
          style={{ fontSize: 24, fontWeight: '700' }}
        />
        <DateField label="Date" value={date} onChange={setDate} />
      </Card>
      <Card>
        <Label>Category</Label>
        <Chips options={cats} value={category} onChange={setCategory} />
        <Field label="Note" value={note} onChangeText={setNote} placeholder="What was it for?" />
      </Card>
      {existing?.billId && (
        <Button
          variant="secondary"
          icon="receipt-outline"
          title="View bill photo"
          onPress={() => router.push({ pathname: '/bill/[id]', params: { id: existing.billId! } })}
        />
      )}
      {error ? <Text style={{ color: C.booked, fontWeight: '600' }}>{error}</Text> : null}
      <Button title="Save" icon="checkmark" onPress={save} />
      {existing && <Button title="Delete entry" icon="trash-outline" variant="danger" onPress={remove} />}
    </Screen>
  );
}
