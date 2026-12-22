import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Button, Card, Empty, Muted, Row, Screen, Title } from '@/components/ui';
import { fromKey, MONTHS, shortDate, todayKey } from '@/lib/date';
import { money } from '@/lib/format';
import { paidFor, useStore } from '@/lib/store';
import { createStyles, R, useColors } from '@/lib/theme';

export default function MoneyScreen() {
  const C = useColors();
  const s = useStyles();
  const { transactions, bookings, settings } = useStore();
  const cur = settings.currency;
  const t = fromKey(todayKey());
  const [ym, setYm] = useState({ y: t.getFullYear(), m: t.getMonth() });
  const prefix = `${ym.y}-${String(ym.m + 1).padStart(2, '0')}`;
  const go = (d: number) => {
    const n = new Date(ym.y, ym.m + d, 1);
    setYm({ y: n.getFullYear(), m: n.getMonth() });
  };

  const monthTx = transactions.filter((x) => x.date.startsWith(prefix)).sort((a, b) => b.date.localeCompare(a.date));
  const income = monthTx.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
  const expense = monthTx.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0);
  const profit = income - expense;

  const byCat: Record<string, number> = {};
  monthTx.filter((x) => x.type === 'expense').forEach((x) => (byCat[x.category] = (byCat[x.category] ?? 0) + x.amount));
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);

  const dues = bookings
    .map((b) => ({ b, due: b.totalAmount - paidFor(transactions, b.id) }))
    .filter((x) => x.due > 0)
    .sort((a, b) => a.b.date.localeCompare(b.b.date));
  const totalDue = dues.reduce((s, x) => s + x.due, 0);

  const allIn = transactions.filter((x) => x.type === 'income').reduce((s, x) => s + x.amount, 0);
  const allOut = transactions.filter((x) => x.type === 'expense').reduce((s, x) => s + x.amount, 0);

  return (
    <Screen>
      <Row style={{ justifyContent: 'space-between' }}>
        <Pressable onPress={() => go(-1)} style={s.nav} accessibilityLabel="Previous month">
          <Ionicons name="chevron-back" size={22} color={C.text} />
        </Pressable>
        <Title>
          {MONTHS[ym.m]} {ym.y}
        </Title>
        <Pressable onPress={() => go(1)} style={s.nav} accessibilityLabel="Next month">
          <Ionicons name="chevron-forward" size={22} color={C.text} />
        </Pressable>
      </Row>

      <View style={s.tiles}>
        <Tile label="Money in" value={money(income, cur)} color={C.income} />
        <Tile label="Money out" value={money(expense, cur)} color={C.expense} />
      </View>
      <View style={[s.profit, { backgroundColor: profit >= 0 ? C.freeSoft : C.bookedSoft }]}>
        <Text style={s.tileLabel}>{profit >= 0 ? 'Profit this month' : 'Loss this month'}</Text>
        <Text style={[s.profitValue, { color: profit >= 0 ? C.income : C.expense }]}>{money(profit, cur)}</Text>
      </View>

      <Row>
        <Button style={{ flex: 1 }} icon="arrow-down-circle-outline" title="Money in" onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: 'new', type: 'income' } })} />
        <Button style={{ flex: 1 }} variant="danger" icon="arrow-up-circle-outline" title="Money out" onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: 'new', type: 'expense' } })} />
      </Row>

      {cats.length > 0 && (
        <Card>
          <Title>Where the money went</Title>
          {cats.map(([cat, amt]) => (
            <View key={cat} style={{ gap: 4 }}>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={s.cat}>{cat}</Text>
                <Text style={s.cat}>{money(amt, cur)}</Text>
              </Row>
              <View style={s.barTrack}>
                <View style={[s.bar, { width: `${(amt / expense) * 100}%` }]} />
              </View>
            </View>
          ))}
        </Card>
      )}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Title>Pending from customers</Title>
          <Text style={[s.cat, { color: C.booked }]}>{money(totalDue, cur)}</Text>
        </Row>
        {dues.length === 0 ? (
          <Muted>Nothing pending. All bookings are paid.</Muted>
        ) : (
          dues.map(({ b, due }) => (
            <Pressable key={b.id} onPress={() => router.push({ pathname: '/booking/[id]', params: { id: b.id } })}>
              <Row style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                <Text style={s.txTitle}>
                  {b.customerName} <Text style={s.txSub}>· {shortDate(b.date)}</Text>
                </Text>
                <Text style={[s.cat, { color: C.booked }]}>{money(due, cur)}</Text>
              </Row>
            </Pressable>
          ))
        )}
      </Card>

      <Card>
        <Title>Entries this month</Title>
        {monthTx.length === 0 ? (
          <Empty icon="wallet-outline" text="No money entries this month." />
        ) : (
          monthTx.map((x) => (
            <Pressable
              key={x.id}
              onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: x.id } })}
              style={({ pressed }) => [s.tx, pressed && { opacity: 0.7 }]}>
              <Ionicons
                name={x.type === 'income' ? 'arrow-down-circle' : 'arrow-up-circle'}
                size={26}
                color={x.type === 'income' ? C.income : C.expense}
              />
              <View style={{ flex: 1 }}>
                <Text style={s.txTitle} numberOfLines={1}>
                  {x.note || x.category}
                </Text>
                <Text style={s.txSub}>
                  {shortDate(x.date)} · {x.category}
                </Text>
              </View>
              <Text style={[s.cat, { color: x.type === 'income' ? C.income : C.expense }]}>
                {x.type === 'income' ? '+' : '−'}
                {money(x.amount, cur)}
              </Text>
            </Pressable>
          ))
        )}
      </Card>

      <Muted style={{ textAlign: 'center' }}>
        All time: in {money(allIn, cur)} · out {money(allOut, cur)} · balance {money(allIn - allOut, cur)}
      </Muted>
    </Screen>
  );
}

function Tile({ label, value, color }: { label: string; value: string; color: string }) {
  const s = useStyles();
  return (
    <View style={s.tile}>
      <Text style={s.tileLabel}>{label}</Text>
      <Text style={[s.tileValue, { color }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
    </View>
  );
}

const useStyles = createStyles((C) => ({
  nav: { padding: 8, borderRadius: 999, backgroundColor: C.card, borderWidth: 1, borderColor: C.border },
  tiles: { flexDirection: 'row', gap: 12 },
  tile: { flex: 1, backgroundColor: C.card, borderRadius: R.lg, padding: 14, borderWidth: 1, borderColor: C.border, gap: 4 },
  tileLabel: { fontSize: 13, color: C.muted, fontWeight: '600' },
  tileValue: { fontSize: 22, fontWeight: '800' },
  profit: { borderRadius: R.lg, padding: 14, gap: 4 },
  profitValue: { fontSize: 28, fontWeight: '800' },
  cat: { fontSize: 15, fontWeight: '700', color: C.text },
  barTrack: { height: 8, borderRadius: 4, backgroundColor: C.bg, overflow: 'hidden' },
  bar: { height: 8, borderRadius: 4, backgroundColor: C.expense },
  tx: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  txTitle: { fontSize: 15, fontWeight: '600', color: C.text },
  txSub: { fontSize: 13, color: C.muted, fontWeight: '400' },
}));
