import { useEffect, useState } from 'react';
import { Linking, Share, Text } from 'react-native';

import { Button, Card, Chips, Field, Muted, Row, Screen, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { confirm, notify } from '@/lib/confirm';
import { prettyDate, toKey } from '@/lib/date';
import { getApiKey, setApiKey } from '@/lib/secrets';
import { useStore } from '@/lib/store';
import { C } from '@/lib/theme';
import { AppData } from '@/lib/types';

const CURRENCIES = ['₹', '$', '€', '£', 'AED ', 'SAR ', 'Rs '] as const;

export default function SettingsScreen() {
  const store = useStore();
  const auth = useAuth();
  const [name, setName] = useState(store.settings.businessName);
  const [key, setKey] = useState('');
  const [savedKey, setSavedKey] = useState<string | null>(null);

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
      settings: store.settings,
    };
    await Share.share({ message: JSON.stringify(data), title: 'Bookings backup' });
  };

  const signOut = async () => {
    const warn = store.sync.pending
      ? `${store.sync.pending} change(s) have not reached the cloud yet and will be lost. Connect to the internet and wait for the green cloud first.`
      : 'You can sign in again any time; your data stays in the cloud.';
    if (!(await confirm('Sign out?', warn, 'Sign out'))) return;
    await store.clearLocal();
    await auth.signOut();
  };

  const syncText =
    store.sync.state === 'syncing'
      ? 'Saving to cloud…'
      : store.sync.state === 'offline'
        ? `Not connected. ${store.sync.pending} change(s) waiting – they upload automatically when you are online.`
        : 'Everything is saved in the cloud.';
  const last = store.sync.lastSync ? new Date(store.sync.lastSync) : null;

  return (
    <Screen>
      <Card>
        <Title>Account</Title>
        <Muted>Signed in as {auth.session?.user.email}</Muted>
        <Text style={{ color: store.sync.state === 'offline' ? '#8A5A00' : C.free, fontWeight: '600' }}>{syncText}</Text>
        {last && (
          <Muted>
            Last synced {prettyDate(toKey(last))}, {last.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Muted>
        )}
        {store.sync.state === 'offline' && store.sync.error ? <Muted>Reason: {store.sync.error}</Muted> : null}
        <Row>
          <Button style={{ flex: 1 }} variant="secondary" icon="sync" title="Sync now" onPress={() => store.syncNow()} />
          <Button style={{ flex: 1 }} variant="danger" icon="log-out-outline" title="Sign out" onPress={signOut} />
        </Row>
      </Card>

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
          Handwritten booking bills are read by Claude, an AI model. Paste your Claude API key here to turn it on. The key is stored only on
          this phone, so add it again on a new phone. Each bill costs a small amount on your Anthropic account. Without a key you can still attach the bill photo and type the details.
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
        <Title>Extra copy</Title>
        <Muted>Your data is already in the cloud. If you also want a copy in WhatsApp or email, export it here.</Muted>
        <Button variant="secondary" icon="share-outline" title="Export a copy" onPress={exportData} />
      </Card>

      <Muted style={{ textAlign: 'center' }}>
        {store.bookings.length} bookings · {store.transactions.length} money entries
      </Muted>
    </Screen>
  );
}
