import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { AppData, Bill, Booking, Settings, Transaction } from './types';

const STORAGE_KEY = 'bookings-app-data-v1';

const EMPTY: AppData = {
  bookings: [],
  transactions: [],
  bills: [],
  settings: { businessName: 'My Bookings', currency: '₹' },
};

type Store = AppData & {
  ready: boolean;
  saveBooking: (b: Booking) => void;
  deleteBooking: (id: string) => void;
  saveTransaction: (t: Transaction) => void;
  deleteTransaction: (id: string) => void;
  saveBill: (b: Bill) => void;
  deleteBill: (id: string) => void;
  updateSettings: (s: Partial<Settings>) => void;
  replaceAll: (d: AppData) => void;
};

const Ctx = createContext<Store | null>(null);

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  const i = list.findIndex((x) => x.id === item.id);
  if (i === -1) return [...list, item];
  const copy = list.slice();
  copy[i] = item;
  return copy;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(EMPTY);
  const [ready, setReady] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          const parsed = JSON.parse(raw) as Partial<AppData>;
          setData({
            bookings: parsed.bookings ?? [],
            transactions: parsed.transactions ?? [],
            bills: parsed.bills ?? [],
            settings: { ...EMPTY.settings, ...parsed.settings },
          });
        }
      })
      .catch((e) => console.warn('Could not load saved data', e))
      .finally(() => {
        loaded.current = true;
        setReady(true);
      });
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch((e) =>
      console.warn('Could not save data', e),
    );
  }, [data]);

  const saveBooking = useCallback((b: Booking) => setData((d) => ({ ...d, bookings: upsert(d.bookings, b) })), []);
  const deleteBooking = useCallback(
    (id: string) =>
      setData((d) => ({
        ...d,
        bookings: d.bookings.filter((b) => b.id !== id),
        // keep the money records but unlink them from the removed booking
        transactions: d.transactions.map((t) => (t.bookingId === id ? { ...t, bookingId: undefined } : t)),
      })),
    [],
  );
  const saveTransaction = useCallback(
    (t: Transaction) => setData((d) => ({ ...d, transactions: upsert(d.transactions, t) })),
    [],
  );
  const deleteTransaction = useCallback(
    (id: string) => setData((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) })),
    [],
  );
  const saveBill = useCallback((b: Bill) => setData((d) => ({ ...d, bills: upsert(d.bills, b) })), []);
  const deleteBill = useCallback(
    (id: string) =>
      setData((d) => ({
        ...d,
        bills: d.bills.filter((b) => b.id !== id),
        transactions: d.transactions.filter((t) => t.billId !== id),
      })),
    [],
  );
  const updateSettings = useCallback(
    (s: Partial<Settings>) => setData((d) => ({ ...d, settings: { ...d.settings, ...s } })),
    [],
  );
  const replaceAll = useCallback((d: AppData) => setData(d), []);

  const value = useMemo<Store>(
    () => ({
      ...data,
      ready,
      saveBooking,
      deleteBooking,
      saveTransaction,
      deleteTransaction,
      saveBill,
      deleteBill,
      updateSettings,
      replaceAll,
    }),
    [data, ready, saveBooking, deleteBooking, saveTransaction, deleteTransaction, saveBill, deleteBill, updateSettings, replaceAll],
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
