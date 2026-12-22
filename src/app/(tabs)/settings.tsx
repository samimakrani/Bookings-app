import { useEffect, useState } from 'react';
import { Linking, Share, Text } from 'react-native';

import { Button, Card, Chips, Field, Muted, Row, Screen, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { readerFor } from '@/lib/billReader';
import { confirm, notify } from '@/lib/confirm';
import { prettyDate, toKey } from '@/lib/date';
import { getApiKey, setApiKey } from '@/lib/secrets';
import { useStore } from '@/lib/store';
import { ThemePref, useColors, useThemePref } from '@/lib/theme';
import { AppData } from '@/lib/types';

const THEME_LABEL: Record<ThemePref, string> = { auto: 'Auto', light: 'Light', dark: 'Dark' };
const THEME_LABELS = ['Auto', 'Light', 'Dark'] as const;

const CURRENCIES = ['₹', '$', '€', '£', 'AED ', 'SAR ', 'Rs '] as const;

export default function SettingsScreen() {
  const C = useColors();
  const [themePref, setThemePref] = useThemePref();
  const store = useStore();
  const auth = useAuth();
  const [name, setName] = useState(store.settings.businessName);
  const [key, setKey] = useState('');
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [keyError, setKeyError] = useState('');

  useEffect(() => {
    getApiKey().then(setSavedKey);
  }, []);
  useEffect(() => setName(store.settings.businessName), [store.settings.businessName]);

  const saveKey = async () => {
    const k = key.trim();
    if (!k) return;
    if (!readerFor(k)) return setKeyError('That does not look like a Gemini key (AIza…) or a Claude key (sk-ant-…).');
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
        <Text style={{ color: store.sync.state === 'offline' ? C.warnText : C.free, fontWeight: '600' }}>{syncText}</Text>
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
        <Title>Appearance</Title>
        <Chips
          options={THEME_LABELS}
          value={THEME_LABEL[themePref]}
          onChange={(label) => {
            const p = (Object.keys(THEME_LABEL) as ThemePref[]).find((k) => THEME_LABEL[k] === label) ?? 'auto';
            setThemePref(p);
            store.updateSettings({ theme: p });
          }}
        />
        <Muted>
          {themePref === 'auto' ? 'Follows your phone: dark when the phone is in dark mode.' : `Always ${themePref}, whatever the phone is set to.`}
        </Muted>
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
          Bills are read by an AI model. Paste a free Gemini key from Google AI Studio (starts with AIza) or a paid Claude key
          (starts with sk-ant-). The key is stored only on this phone, so add it again on a new phone. Without a key you can still
          attach the bill photo and type the details.
        </Muted>
        {savedKey ? (
          <>
            <Text style={{ color: C.free, fontWeight: '700' }}>
              ✓ {readerFor(savedKey) === 'gemini' ? 'Gemini' : 'Claude'} key saved (…{savedKey.slice(-4)})
            </Text>
            {readerFor(savedKey) === 'gemini' && (
              <Muted>
                On Google's free tier, Google may use what you send (bill photos with customer names, phones and addresses) to
                improve its products. Turn on billing in Google AI Studio if you don't want that.
              </Muted>
            )}
            <Button variant="danger" title="Remove key" onPress={removeKey} />
          </>
        ) : (
          <>
            <Field label="Gemini or Claude API key" value={key} onChangeText={(v) => { setKey(v); setKeyError(''); }} placeholder="AIza… or sk-ant-…" autoCapitalize="none" autoCorrect={false} secureTextEntry />
            {keyError ? <Text style={{ color: C.booked, fontWeight: '600' }}>{keyError}</Text> : null}
            <Button title="Save key" onPress={saveKey} disabled={!key.trim()} />
            <Row>
              <Button style={{ flex: 1 }} variant="ghost" title="Free Gemini key" onPress={() => Linking.openURL('https://aistudio.google.com/apikey')} />
              <Button style={{ flex: 1 }} variant="ghost" title="Claude key" onPress={() => Linking.openURL('https://platform.claude.com/settings/keys')} />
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
