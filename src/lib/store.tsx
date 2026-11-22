import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { deleteLocalBill, saveLocalBill } from './images';
import { enqueue, Op, pullAll, runOp } from './sync';
import { AppData, Booking, Settings, Transaction } from './types';

const LEGACY_KEY = 'bookings-app-data-v1';
const dataKey = (uid: string) => `bookings-data-v2:${uid}`;
const queueKey = (uid: string) => `bookings-queue-v2:${uid}`;
const syncedKey = (uid: string) => `bookings-synced-v2:${uid}`;

export const DEFAULT_SETTINGS: Settings = { businessName: 'My Bookings', currency: '₹' };
const EMPTY: AppData = { bookings: [], transactions: [], settings: DEFAULT_SETTINGS };

export type SyncState = {
  /** idle = everything is in the cloud */
  state: 'idle' | 'syncing' | 'offline';
  pending: number;
  lastSync: string | null;
  error: string | null;
};

type Store = AppData & {
  ready: boolean;
  userId: string;
  sync: SyncState;
  syncNow: () => Promise<void>;
  saveBooking: (b: Booking) => void;
  deleteBooking: (id: string) => void;
  saveTransaction: (t: Transaction) => void;
  deleteTransaction: (id: string) => void;
  updateSettings: (s: Partial<Settings>) => void;
  /** Store a bill photo on the phone and queue its upload. Returns the cloud path to keep on the booking. */
  saveBillPhoto: (bookingId: string, uri: string, base64: string) => Promise<string>;
  /** Delete a bill photo from the phone and the cloud. */
  removeBillPhoto: (path: string) => void;
  /** Local data URI of a photo still waiting to upload (web). */
  pendingPhoto: (path: string) => string | null;
  /** Forget this account's data on this phone (used when signing out). */
  clearLocal: () => Promise<void>;
};

const Ctx = createContext<Store | null>(null);

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [...list, item];
  const copy = list.slice();
  copy[i] = item;
  return copy;
}

function normalizeBooking(b: Booking): Booking {
  return { ...b, address: b.address ?? '', phone: b.phone ?? '', event: b.event ?? '', notes: b.notes ?? '' };
}

/** Changes that have not reached the cloud yet still have to show up after a download. */
function applyQueue(data: AppData, queue: Op[]): AppData {
  let d = data;
  for (const op of queue) {
    if (op.t === 'upsert' && op.table === 'bookings') d = { ...d, bookings: upsert(d.bookings, op.data as Booking) };
    if (op.t === 'upsert' && op.table === 'transactions') d = { ...d, transactions: upsert(d.transactions, op.data as Transaction) };
    if (op.t === 'delete' && op.table === 'bookings') d = { ...d, bookings: d.bookings.filter((b) => b.id !== op.id) };
    if (op.t === 'delete' && op.table === 'transactions') d = { ...d, transactions: d.transactions.filter((t) => t.id !== op.id) };
    if (op.t === 'settings') d = { ...d, settings: op.data };
  }
  return d;
}

export function StoreProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY);
  const [queue, setQueue] = useState<Op[]>([]);
  const [ready, setReady] = useState(false);
  const [sync, setSync] = useState<SyncState>({ state: 'syncing', pending: 0, lastSync: null, error: null });

  const dataRef = useRef(data);
  const queueRef = useRef(queue);
  const loaded = useRef(false);
  const running = useRef<Promise<void> | null>(null);
  const again = useRef(false);

  const commitData = useCallback((fn: (d: AppData) => AppData) => {
    dataRef.current = fn(dataRef.current);
    setData(dataRef.current);
  }, []);
  const commitQueue = useCallback((q: Op[]) => {
    queueRef.current = q;
    setQueue(q);
  }, []);

  // Save to the phone after every change.
  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(dataKey(userId), JSON.stringify(data)).catch(() => {});
  }, [data, userId]);
  useEffect(() => {
    if (loaded.current) AsyncStorage.setItem(queueKey(userId), JSON.stringify(queue)).catch(() => {});
    setSync((s) => ({ ...s, pending: queue.length }));
  }, [queue, userId]);

  /** Upload waiting changes; when nothing is waiting, download the latest from the cloud. */
  const runSync = useCallback(
    async (pull: boolean) => {
      setSync((s) => ({ ...s, state: 'syncing' }));
      try {
        while (queueRef.current.length) {
          const op = queueRef.current[0];
          await runOp(op, userId);
          // drop it, unless it was replaced by a newer edit while uploading
          commitQueue(queueRef.current[0] === op ? queueRef.current.slice(1) : queueRef.current.filter((q) => q !== op));
        }
        if (pull) {
          const cloud = await pullAll();
          const fresh: AppData = {
            bookings: cloud.bookings.map(normalizeBooking),
            transactions: cloud.transactions,
            settings: { ...DEFAULT_SETTINGS, ...cloud.settings },
          };
          commitData(() => applyQueue(fresh, queueRef.current));
        }
        const now = new Date().toISOString();
        AsyncStorage.setItem(syncedKey(userId), now).catch(() => {});
        setSync({ state: 'idle', pending: queueRef.current.length, lastSync: now, error: null });
      } catch (e) {
        setSync((s) => ({ ...s, state: 'offline', error: e instanceof Error ? e.message : String(e) }));
      }
    },
    [userId, commitData, commitQueue],
  );

  const syncNow = useCallback(
    (pull = true): Promise<void> => {
      if (running.current) {
        again.current = true;
        return running.current;
      }
      running.current = (async () => {
        do {
          again.current = false;
          await runSync(pull);
        } while (again.current);
        running.current = null;
      })();
      return running.current;
    },
    [runSync],
  );

  const push = useCallback(
    (op: Op) => {
      commitQueue(enqueue(queueRef.current, op));
      syncNow(false);
    },
    [commitQueue, syncNow],
  );

  // Load what is on the phone, then sync with the cloud.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [rawData, rawQueue, lastSync, legacy] = await Promise.all([
        AsyncStorage.getItem(dataKey(userId)),
        AsyncStorage.getItem(queueKey(userId)),
        AsyncStorage.getItem(syncedKey(userId)),
        AsyncStorage.getItem(LEGACY_KEY),
      ]).catch(() => [null, null, null, null] as const);
      if (cancelled) return;

      let local: AppData = EMPTY;
      let q: Op[] = [];
      try {
        if (rawData) local = { ...EMPTY, ...JSON.parse(rawData) };
        if (rawQueue) q = JSON.parse(rawQueue);
      } catch {}

      // Bookings saved before logins existed: move them into this account.
      if (legacy) {
        try {
          const old = JSON.parse(legacy) as Partial<AppData> & { bookings?: (Booking & { billImageUri?: string })[] };
          for (const ob of old.bookings ?? []) {
            const { billImageUri, ...rest } = ob;
            const b = normalizeBooking(rest as Booking);
            if (billImageUri) {
              const name = billImageUri.startsWith('data:') ? `${b.id}.jpg` : billImageUri.split('/').pop()!;
              b.billPath = `${userId}/${name}`;
              q = enqueue(q, { t: 'upload', path: b.billPath, localUri: billImageUri });
            }
            local = { ...local, bookings: upsert(local.bookings, b) };
            q = enqueue(q, { t: 'upsert', table: 'bookings', id: b.id, data: b });
          }
          for (const t of old.transactions ?? []) {
            const { billId: _drop, ...tx } = t as Transaction & { billId?: string };
            local = { ...local, transactions: upsert(local.transactions, tx) };
            q = enqueue(q, { t: 'upsert', table: 'transactions', id: tx.id, data: tx });
          }
          if (old.settings) {
            local = { ...local, settings: { ...local.settings, ...old.settings } };
            q = enqueue(q, { t: 'settings', data: local.settings });
          }
        } catch {}
        await AsyncStorage.removeItem(LEGACY_KEY).catch(() => {});
      }

      dataRef.current = local;
      queueRef.current = q;
      loaded.current = true;
      setData(local);
      setQueue(q);
      setSync((s) => ({ ...s, lastSync }));
      setReady(true);
      syncNow(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, syncNow]);

  // While offline, keep trying every 30 seconds.
  useEffect(() => {
    if (sync.state !== 'offline') return;
    const t = setTimeout(() => syncNow(true), 30000);
    return () => clearTimeout(t);
  }, [sync.state, sync.error, syncNow]);

  // Catch up whenever the app comes back to the front.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && loaded.current) syncNow(true);
    });
    return () => sub.remove();
  }, [syncNow]);

  const saveBooking = useCallback(
    (b: Booking) => {
      commitData((d) => ({ ...d, bookings: upsert(d.bookings, b) }));
      push({ t: 'upsert', table: 'bookings', id: b.id, data: b });
    },
    [commitData, push],
  );

  const deleteBooking = useCallback(
    (id: string) => {
      const booking = dataRef.current.bookings.find((b) => b.id === id);
      const linked = dataRef.current.transactions.filter((t) => t.bookingId === id);
      commitData((d) => ({
        ...d,
        bookings: d.bookings.filter((b) => b.id !== id),
        // keep the money records but unlink them from the removed booking
        transactions: d.transactions.map((t) => (t.bookingId === id ? { ...t, bookingId: undefined } : t)),
      }));
      push({ t: 'delete', table: 'bookings', id });
      for (const t of linked) push({ t: 'upsert', table: 'transactions', id: t.id, data: { ...t, bookingId: undefined } });
      if (booking?.billPath) {
        deleteLocalBill(booking.billPath);
        push({ t: 'remove', path: booking.billPath });
      }
    },
    [commitData, push],
  );

  const saveTransaction = useCallback(
    (t: Transaction) => {
      commitData((d) => ({ ...d, transactions: upsert(d.transactions, t) }));
      push({ t: 'upsert', table: 'transactions', id: t.id, data: t });
    },
    [commitData, push],
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      commitData((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) }));
      push({ t: 'delete', table: 'transactions', id });
    },
    [commitData, push],
  );

  const updateSettings = useCallback(
    (s: Partial<Settings>) => {
      commitData((d) => ({ ...d, settings: { ...d.settings, ...s } }));
      push({ t: 'settings', data: dataRef.current.settings });
    },
    [commitData, push],
  );

  const saveBillPhoto = useCallback(
    async (bookingId: string, uri: string, base64: string) => {
      const path = `${userId}/${bookingId}-${Date.now()}.jpg`;
      const localUri = await saveLocalBill(path, uri, base64);
      push({ t: 'upload', path, localUri });
      return path;
    },
    [userId, push],
  );

  const removeBillPhoto = useCallback(
    (path: string) => {
      deleteLocalBill(path);
      push({ t: 'remove', path });
    },
    [push],
  );

  const pendingPhoto = useCallback(
    (path: string) => {
      const op = queue.find((q) => q.t === 'upload' && q.path === path);
      return op && op.t === 'upload' && op.localUri.startsWith('data:') ? op.localUri : null;
    },
    [queue],
  );

  const clearLocal = useCallback(async () => {
    await AsyncStorage.multiRemove([dataKey(userId), queueKey(userId), syncedKey(userId)]).catch(() => {});
  }, [userId]);

  const value = useMemo<Store>(
    () => ({
      ...data,
      ready,
      userId,
      sync,
      syncNow: () => syncNow(true),
      saveBooking,
      deleteBooking,
      saveTransaction,
      deleteTransaction,
      updateSettings,
      saveBillPhoto,
      removeBillPhoto,
      pendingPhoto,
      clearLocal,
    }),
    [data, ready, userId, sync, syncNow, saveBooking, deleteBooking, saveTransaction, deleteTransaction, updateSettings, saveBillPhoto, removeBillPhoto, pendingPhoto, clearLocal],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore must be used inside StoreProvider');
  return s;
}

/** Bookings that cover the given day. */
export function bookingsOn(bookings: Booking[], key: string): Booking[] {
  return bookings.filter((b) => b.date <= key && key <= b.endDate);
}

/** Total received so far against a booking. */
export function paidFor(transactions: Transaction[], bookingId: string): number {
  return transactions
    .filter((t) => t.bookingId === bookingId && t.type === 'income')
    .reduce((s, t) => s + t.amount, 0);
}

/** Other bookings that overlap the date range (used to warn about double bookings). */
export function clashes(bookings: Booking[], start: string, end: string, ignoreId?: string): Booking[] {
  return bookings.filter((b) => b.id !== ignoreId && b.date <= end && start <= b.endDate);
}
