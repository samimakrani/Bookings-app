import { base64ToBytes, readBase64 } from './images';
import { BILL_BUCKET, supabase } from './supabase';
import { Booking, Settings, Transaction } from './types';

export type Table = 'bookings' | 'transactions';

/** A change made on the phone that still has to reach the cloud. */
export type Op =
  | { t: 'upsert'; table: Table; id: string; data: Booking | Transaction }
  | { t: 'delete'; table: Table; id: string }
  | { t: 'settings'; data: Settings }
  | { t: 'upload'; path: string; localUri: string }
  | { t: 'remove'; path: string };

const keyOf = (op: Op) =>
  op.t === 'upsert' || op.t === 'delete' ? `row:${op.table}:${op.id}` : op.t === 'settings' ? 'settings' : `file:${op.path}`;

/** Add an op, dropping older ops it makes pointless (e.g. two edits of the same booking). */
export function enqueue(queue: Op[], op: Op): Op[] {
  const k = keyOf(op);
  return [...queue.filter((q) => keyOf(q) !== k), op];
}

export async function runOp(op: Op, userId: string): Promise<void> {
  switch (op.t) {
    case 'upsert': {
      const { error } = await supabase
        .from(op.table)
        .upsert({ user_id: userId, id: op.id, data: op.data, updated_at: new Date().toISOString() }, { onConflict: 'user_id,id' });
      if (error) throw new Error(error.message);
      return;
    }
    case 'delete': {
      const { error } = await supabase.from(op.table).delete().eq('user_id', userId).eq('id', op.id);
      if (error) throw new Error(error.message);
      return;
    }
    case 'settings': {
      const { error } = await supabase
        .from('settings')
        .upsert({ user_id: userId, data: op.data, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
      if (error) throw new Error(error.message);
      return;
    }
    case 'upload': {
      let b64: string;
      try {
        b64 = await readBase64(op.localUri);
      } catch {
        return; // the local copy is gone; nothing left to upload
      }
      const { error } = await supabase.storage
        .from(BILL_BUCKET)
        .upload(op.path, base64ToBytes(b64), { contentType: 'image/jpeg', upsert: true });
      if (error) throw new Error(error.message);
      return;
    }
    case 'remove': {
      const { error } = await supabase.storage.from(BILL_BUCKET).remove([op.path]);
      if (error) throw new Error(error.message);
      return;
    }
  }
}

async function fetchAll<T>(table: Table): Promise<T[]> {
  const rows: T[] = [];
  const page = 1000;
  for (let from = 0; ; from += page) {
    const { data, error } = await supabase.from(table).select('data').order('id').range(from, from + page - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []).map((r: { data: T }) => r.data));
    if (!data || data.length < page) return rows;
  }
}

export async function pullAll() {
  const [bookings, transactions, settingsRes] = await Promise.all([
    fetchAll<Booking>('bookings'),
    fetchAll<Transaction>('transactions'),
    supabase.from('settings').select('data').maybeSingle(),
  ]);
  if (settingsRes.error) throw new Error(settingsRes.error.message);
  return { bookings, transactions, settings: (settingsRes.data?.data as Settings | undefined) ?? null };
}

/** Bill photos uploaded later are signed for an hour; reuse the link meanwhile. */
const signed = new Map<string, { url: string; expires: number }>();
export async function signedBillUrl(path: string): Promise<string | null> {
  const hit = signed.get(path);
  if (hit && hit.expires > Date.now()) return hit.url;
  const { data, error } = await supabase.storage.from(BILL_BUCKET).createSignedUrl(path, 3600);
  if (error || !data) return null;
  signed.set(path, { url: data.signedUrl, expires: Date.now() + 50 * 60 * 1000 });
  return data.signedUrl;
}
