import { Image } from 'expo-image';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { BillDraft, BillForm } from '@/components/BillForm';
import { Button, Empty, Screen } from '@/components/ui';
import { confirm } from '@/lib/confirm';
import { parseAmount } from '@/lib/format';
import { deleteBillPhoto } from '@/lib/images';
import { useStore } from '@/lib/store';
import { R } from '@/lib/theme';
import { EXPENSE_CATEGORIES } from '@/lib/types';

export default function BillScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const store = useStore();
  const bill = store.bills.find((b) => b.id === id);
  const tx = store.transactions.find((t) => t.billId === id);
  const [draft, setDraft] = useState<BillDraft | null>(() =>
    bill
      ? {
          vendor: bill.vendor,
          billNumber: bill.billNumber,
          date: bill.date,
          items: bill.items.map((i) => ({
            description: i.description,
            quantity: i.quantity === null ? '' : String(i.quantity),
            amount: i.amount === null ? '' : String(i.amount),
          })),
          total: String(bill.total),
          category: tx?.category ?? EXPENSE_CATEGORIES[0],
          notes: bill.notes,
        }
      : null,
  );

  if (!bill || !draft) return <Empty icon="receipt-outline" text="This bill no longer exists." />;

  const save = () => {
    const total = parseAmount(draft.total);
    store.saveBill({
      ...bill,
      vendor: draft.vendor.trim(),
      billNumber: draft.billNumber.trim(),
      date: draft.date,
      items: draft.items.map((i) => ({
        description: i.description.trim(),
        quantity: i.quantity ? parseAmount(i.quantity) : null,
        amount: i.amount ? parseAmount(i.amount) : null,
      })),
      total,
      notes: draft.notes.trim(),
    });
    if (tx) {
      store.saveTransaction({
        ...tx,
        amount: total,
        date: draft.date,
        category: draft.category,
        note: draft.vendor.trim() ? `Bill: ${draft.vendor.trim()}` : 'Bill',
      });
    }
    router.back();
  };

  const remove = async () => {
    if (await confirm('Delete bill?', 'The bill photo and its expense entry will be removed.')) {
      deleteBillPhoto(bill.imageUri);
      store.deleteBill(bill.id);
      router.back();
    }
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: bill.vendor || 'Bill' }} />
      <Image source={{ uri: bill.imageUri }} style={s.photo} contentFit="contain" />
      <BillForm draft={draft} onChange={setDraft} currency={store.settings.currency} />
      <Button title="Save changes" icon="checkmark" onPress={save} />
      <Button title="Delete bill" icon="trash-outline" variant="danger" onPress={remove} />
    </Screen>
  );
}

const s = StyleSheet.create({
  photo: { width: '100%', height: 360, borderRadius: R.lg, backgroundColor: '#111' },
});
