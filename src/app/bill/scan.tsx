import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';

import { BillDraft, BillForm } from '@/components/BillForm';
import { Button, Card, Muted, Row, Screen } from '@/components/ui';
import { BillReadError, readBill } from '@/lib/billReader';
import { isValidKey, todayKey } from '@/lib/date';
import { parseAmount } from '@/lib/format';
import { newId } from '@/lib/id';
import { persistBillPhoto, prepareBillPhoto } from '@/lib/images';
import { getApiKey } from '@/lib/secrets';
import { useStore } from '@/lib/store';
import { C, R } from '@/lib/theme';
import { EXPENSE_CATEGORIES } from '@/lib/types';

type Phase = 'preparing' | 'reading' | 'review';

const blankDraft = (): BillDraft => ({
  vendor: '',
  billNumber: '',
  date: todayKey(),
  items: [{ description: '', quantity: '', amount: '' }],
  total: '',
  category: EXPENSE_CATEGORIES[0],
  notes: '',
});

const str = (n: number | null) => (n === null || n === undefined ? '' : String(n));

export default function ScanBillScreen() {
  const { uri, width } = useLocalSearchParams<{ uri: string; width?: string }>();
  const store = useStore();
  const [phase, setPhase] = useState<Phase>('preparing');
  const [photo, setPhoto] = useState<{ uri: string; base64: string } | null>(null);
  const [draft, setDraft] = useState<BillDraft>(blankDraft);
  const [message, setMessage] = useState<{ kind: 'ok' | 'warn'; text: string } | null>(null);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [addExpense, setAddExpense] = useState(true);
  const [saving, setSaving] = useState(false);
  const started = useRef(false);

  const runReader = useCallback(async (p: { uri: string; base64: string }) => {
    const key = await getApiKey();
    setHasKey(!!key);
    if (!key) {
      setPhase('review');
      return;
    }
    setPhase('reading');
    setMessage(null);
    try {
      const r = await readBill(key, p.base64);
      setDraft({
        vendor: r.vendor,
        billNumber: r.bill_number,
        date: isValidKey(r.date) ? r.date : todayKey(),
        items: r.items.length
          ? r.items.map((i) => ({ description: i.description, quantity: str(i.quantity), amount: str(i.amount) }))
          : blankDraft().items,
        total: str(r.total),
        category: EXPENSE_CATEGORIES.includes(r.category) ? r.category : 'Other',
        notes: r.notes,
      });
      setMessage({
        kind: r.notes ? 'warn' : 'ok',
        text: r.notes ? `Please double-check: ${r.notes}` : 'Bill read. Check the details below, then save.',
      });
    } catch (e) {
      setMessage({ kind: 'warn', text: e instanceof BillReadError ? e.message : `Could not read the bill: ${String(e)}` });
    } finally {
      setPhase('review');
    }
  }, []);

  useEffect(() => {
    if (started.current || !uri) return;
    started.current = true;
    prepareBillPhoto(uri, Number(width) || 0)
      .then((p) => {
        setPhoto(p);
        return runReader(p);
      })
      .catch((e) => {
        setMessage({ kind: 'warn', text: `Could not open the photo: ${String(e)}` });
        setPhase('review');
      });
  }, [uri, width, runReader]);

  // Re-check the key when coming back from Settings.
  useFocusEffect(
    useCallback(() => {
      if (hasKey === false) getApiKey().then((k) => setHasKey(!!k));
    }, [hasKey]),
  );

  const save = async () => {
    if (!photo) return;
    const total = parseAmount(draft.total) || draft.items.reduce((s, i) => s + parseAmount(i.amount), 0);
    if (total <= 0) return setMessage({ kind: 'warn', text: 'Please enter the bill total before saving.' });
    setSaving(true);
    try {
      const id = newId();
      const imageUri = await persistBillPhoto(id, photo.uri, photo.base64);
      const vendor = draft.vendor.trim();
      store.saveBill({
        id,
        imageUri,
        vendor,
        billNumber: draft.billNumber.trim(),
        date: draft.date,
        items: draft.items
          .filter((i) => i.description.trim() || i.amount)
          .map((i) => ({
            description: i.description.trim(),
            quantity: i.quantity ? parseAmount(i.quantity) : null,
            amount: i.amount ? parseAmount(i.amount) : null,
          })),
        total,
        notes: draft.notes.trim(),
        createdAt: new Date().toISOString(),
      });
      if (addExpense) {
        store.saveTransaction({
          id: newId(),
          type: 'expense',
          amount: total,
          category: draft.category,
          date: draft.date,
          note: vendor ? `Bill: ${vendor}` : 'Bill',
          billId: id,
        });
      }
      router.back();
    } catch (e) {
      setMessage({ kind: 'warn', text: `Could not save: ${String(e)}` });
      setSaving(false);
    }
  };

  return (
    <Screen>
      {photo ? (
        <Image source={{ uri: photo.uri }} style={s.photo} contentFit="contain" />
      ) : (
        <View style={[s.photo, s.center]}>
          <ActivityIndicator color={C.primary} />
        </View>
      )}

      {phase !== 'review' && (
        <Card style={s.center}>
          <ActivityIndicator size="large" color={C.primary} />
          <Text style={s.reading}>{phase === 'preparing' ? 'Preparing photo…' : 'Reading the handwriting…'}</Text>
          <Muted>This usually takes a few seconds.</Muted>
        </Card>
      )}

      {phase === 'review' && hasKey === false && (
        <Card style={{ backgroundColor: C.tentativeSoft, borderColor: C.tentativeSoft }}>
          <Row>
            <Ionicons name="key-outline" size={20} color="#8A5A00" />
            <Text style={{ flex: 1, color: '#8A5A00' }}>
              Automatic reading is off. Add your Claude API key in Settings to turn it on, or type the bill in below.
            </Text>
          </Row>
          <Row>
            <Button style={{ flex: 1 }} variant="secondary" title="Open Settings" onPress={() => router.push('/settings')} />
            <Button style={{ flex: 1 }} variant="secondary" title="Read now" onPress={() => photo && runReader(photo)} />
          </Row>
        </Card>
      )}

      {message && (
        <View style={[s.msg, { backgroundColor: message.kind === 'ok' ? C.freeSoft : C.tentativeSoft }]}>
          <Ionicons
            name={message.kind === 'ok' ? 'checkmark-circle' : 'alert-circle'}
            size={20}
            color={message.kind === 'ok' ? C.free : '#8A5A00'}
          />
          <Text style={{ flex: 1, color: message.kind === 'ok' ? C.free : '#8A5A00' }}>{message.text}</Text>
        </View>
      )}

      {phase === 'review' && (
        <>
          <BillForm draft={draft} onChange={setDraft} currency={store.settings.currency} />
          <Pressable onPress={() => setAddExpense((v) => !v)}>
            <Card>
              <Row style={{ justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 15, fontWeight: '600', color: C.text, flex: 1 }}>Add this bill as an expense in Money</Text>
                <Switch value={addExpense} onValueChange={setAddExpense} />
              </Row>
            </Card>
          </Pressable>
          {hasKey && photo && <Button variant="ghost" icon="refresh" title="Read again" onPress={() => runReader(photo)} />}
          <Button title={saving ? 'Saving…' : 'Save bill'} icon="checkmark" onPress={save} disabled={saving || !photo} />
        </>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  photo: { width: '100%', height: 260, borderRadius: R.lg, backgroundColor: '#111' },
  center: { alignItems: 'center', justifyContent: 'center' },
  reading: { fontSize: 17, fontWeight: '700', color: C.text },
  msg: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: R.md, alignItems: 'center' },
});
