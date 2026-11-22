import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DateField } from '@/components/DateField';
import { Button, Card, Chips, Field, Label, Row } from '@/components/ui';
import { money, parseAmount } from '@/lib/format';
import { C, R } from '@/lib/theme';
import { EXPENSE_CATEGORIES } from '@/lib/types';

export type ItemDraft = { description: string; quantity: string; amount: string };

export type BillDraft = {
  vendor: string;
  billNumber: string;
  date: string;
  items: ItemDraft[];
  total: string;
  category: string;
  notes: string;
};

export function BillForm({ draft, onChange, currency }: { draft: BillDraft; onChange: (d: BillDraft) => void; currency: string }) {
  const set = (patch: Partial<BillDraft>) => onChange({ ...draft, ...patch });
  const setItem = (i: number, patch: Partial<ItemDraft>) =>
    set({ items: draft.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });
  const itemsSum = draft.items.reduce((s, it) => s + parseAmount(it.amount), 0);
  const total = parseAmount(draft.total);
  const mismatch = draft.items.length > 0 && Math.abs(itemsSum - total) > 0.01;

  return (
    <>
      <Card>
        <Field label="Shop / supplier" value={draft.vendor} onChangeText={(v) => set({ vendor: v })} placeholder="Name on the bill" />
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Field label="Bill no." value={draft.billNumber} onChangeText={(v) => set({ billNumber: v })} placeholder="—" />
          </View>
        </Row>
        <DateField label="Bill date" value={draft.date} onChange={(v) => set({ date: v })} />
      </Card>

      <Card>
        <Label>Items</Label>
        <Row>
          <Text style={[s.head, { flex: 1 }]}>Item</Text>
          <Text style={[s.head, { width: 52 }]}>Qty</Text>
          <Text style={[s.head, { width: 84 }]}>Amount</Text>
          <View style={{ width: 26 }} />
        </Row>
        {draft.items.map((it, i) => (
          <Row key={i}>
            <TextInput style={[s.cell, { flex: 1, minWidth: 0 }]} value={it.description} onChangeText={(v) => setItem(i, { description: v })} placeholder="Item" placeholderTextColor="#A0A4AB" />
            <TextInput style={[s.cell, { width: 52 }]} value={it.quantity} onChangeText={(v) => setItem(i, { quantity: v })} keyboardType="decimal-pad" placeholder="–" placeholderTextColor="#A0A4AB" />
            <TextInput style={[s.cell, { width: 84 }]} value={it.amount} onChangeText={(v) => setItem(i, { amount: v })} keyboardType="decimal-pad" placeholder="0" placeholderTextColor="#A0A4AB" />
            <Pressable onPress={() => set({ items: draft.items.filter((_, j) => j !== i) })} hitSlop={8} accessibilityLabel="Remove item">
              <Ionicons name="close-circle" size={22} color={C.muted} />
            </Pressable>
          </Row>
        ))}
        <Button
          variant="ghost"
          icon="add"
          title="Add item"
          onPress={() => set({ items: [...draft.items, { description: '', quantity: '', amount: '' }] })}
        />
        <Field label={`Total (${currency})`} value={draft.total} onChangeText={(v) => set({ total: v })} keyboardType="decimal-pad" style={{ fontSize: 22, fontWeight: '700' }} />
        {mismatch && (
          <View style={s.warn}>
            <Text style={s.warnText}>
              Items add up to {money(itemsSum, currency)} but total is {money(total, currency)}.
            </Text>
            <Pressable onPress={() => set({ total: String(itemsSum) })}>
              <Text style={s.fix}>Use {money(itemsSum, currency)}</Text>
            </Pressable>
          </View>
        )}
      </Card>

      <Card>
        <Label>Expense category</Label>
        <Chips options={EXPENSE_CATEGORIES} value={draft.category} onChange={(v) => set({ category: v })} />
        <Field label="Notes" value={draft.notes} onChangeText={(v) => set({ notes: v })} multiline placeholder="Optional" />
      </Card>
    </>
  );
}

const s = StyleSheet.create({
  head: { fontSize: 12, fontWeight: '600', color: C.muted },
  cell: {
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: R.sm,
    paddingHorizontal: 8,
    paddingVertical: 8,
    fontSize: 15,
    color: C.text,
    backgroundColor: C.card,
  },
  warn: { backgroundColor: C.tentativeSoft, borderRadius: R.sm, padding: 10, gap: 4 },
  warnText: { color: '#8A5A00', fontSize: 14 },
  fix: { color: C.primary, fontWeight: '700', fontSize: 14 },
});
