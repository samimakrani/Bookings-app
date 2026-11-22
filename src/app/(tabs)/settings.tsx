import { useEffect, useState } from 'react';
import { Linking, Share, Text } from 'react-native';

import { Button, Card, Chips, Field, Muted, Row, Screen, Title } from '@/components/ui';
import { confirm, notify } from '@/lib/confirm';
import { getApiKey, setApiKey } from '@/lib/secrets';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { AppData } from '@/lib/types';

const CURRENCIES = ['₹', '$', '€', '£', 'AED ', 'SAR ', 'Rs '] as const;

export default function SettingsScreen() {
  const store = useStore();
  const [name, setName] = useState(store.settings.businessName);
  const [key, setKey] = useState('');
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [importText, setImportText] = useState('');

  useEffect(() => {
    getApiKey().then(setSavedKey);
  }, []);
  useEffect(() => setName(store.settings.businessName), [store.settings.businessName]);

  const saveKey = async () => {
    const k = key.trim();
    if (!k) return;
    await setApiKey(k);
    setSavedKey(k);
    setKey('');
    notify('Saved', 'Bill reading is now on.');
  };

  const removeKey = async () => {
    await setApiKey(null);
    setSavedKey(null);
  };

  const exportData = async () => {
    const data: AppData = {
      bookings: store.bookings,
      transactions: store.transactions,
      bills: store.bills,
      settings: store.settings,
    };
    await Share.share({ message: JSON.stringify(data), title: 'Bookings backup' });
  };

  const importData = async () => {
    try {
      const d = JSON.parse(importText) as AppData;
      if (!Array.isArray(d.bookings) || !Array.isArray(d.transactions)) throw new Error('Not a backup');
      if (!(await confirm('Replace all data?', 'Everything in the app will be replaced with this backup.', 'Replace'))) return;
      store.replaceAll({ bookings: d.bookings, transactions: d.transactions, bills: d.bills ?? [], settings: { ...store.settings, ...d.settings } });
      setImportText('');
      notify('Restored', 'Your backup has been loaded.');
    } catch {
      notify('Could not import', 'That text is not a valid backup.');
    }
  };

  return (
    <Screen>
      <Card>
        <Title>Business</Title>
        <Field label="Business name" value={name} onChangeText={setName} onBlur={() => store.updateSettings({ businessName: name.trim() || 'My Bookings' })} />
        <Muted>Currency</Muted>
        <Chips
          options={CURRENCIES}
          value={(CURRENCIES as readonly string[]).includes(store.settings.currency) ? (store.settings.currency as (typeof CURRENCIES)[number]) : '₹'}
          onChange={(c) => store.updateSettings({ currency: c })}
        />
      </Card>

      <Card>
        <Title>Bill reader</Title>
        <Muted>
          Handwritten bills are read by Claude, an AI model. Paste your Claude API key here to turn it on. The key is stored only on
          this phone. Each bill costs a small amount on your Anthropic account. Without a key you can still save bills by typing them.
        </Muted>
        {savedKey ? (
          <>
            <Text style={{ color: C.free, fontWeight: '700' }}>✓ Key saved (…{savedKey.slice(-4)})</Text>
            <Button variant="danger" title="Remove key" onPress={removeKey} />
          </>
        ) : (
          <>
            <Field label="Claude API key" value={key} onChangeText={setKey} placeholder="sk-ant-…" autoCapitalize="none" autoCorrect={false} secureTextEntry />
            <Row>
              <Button style={{ flex: 1 }} title="Save key" onPress={saveKey} disabled={!key.trim()} />
              <Button style={{ flex: 1 }} variant="ghost" title="Get a key" onPress={() => Linking.openURL('https://platform.claude.com/settings/keys')} />
            </Row>
          </>
        )}
      </Card>

      <Card>
        <Title>Backup</Title>
        <Muted>Send a backup of bookings and money to WhatsApp, email or notes. Bill photos are not included.</Muted>
        <Button variant="secondary" icon="share-outline" title="Export backup" onPress={exportData} />
        <Field label="Restore from backup" value={importText} onChangeText={setImportText} multiline placeholder="Paste backup text here" />
        <Button variant="secondary" title="Restore" onPress={importData} disabled={!importText.trim()} />
      </Card>

      <Muted style={{ textAlign: 'center' }}>
        {store.bookings.length} bookings · {store.transactions.length} money entries · {store.bills.length} bills
      </Muted>
    </Screen>
  );
}
