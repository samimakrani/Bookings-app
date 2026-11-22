import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** Shrink a photo so it is quick to upload and cheap to store. Returns a local uri and base64 JPEG. */
export async function prepareBillPhoto(uri: string, width: number): Promise<{ uri: string; base64: string }> {
  const actions = width > 1600 ? [{ resize: { width: 1600 } }] : [];
  const out = await manipulateAsync(uri, actions, { compress: 0.75, format: SaveFormat.JPEG, base64: true });
  return { uri: out.uri, base64: out.base64 ?? '' };
}

const fileName = (path: string) => path.split('/').pop() ?? path;

function billsDir() {
  const dir = new Directory(Paths.document, 'bills');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

/**
 * Keep a copy on the phone (shown instantly and uploaded later if offline).
 * Returns the uri to upload from: a file on phones, a data URI on web.
 */
export async function saveLocalBill(path: string, uri: string, base64: string): Promise<string> {
  if (Platform.OS === 'web') return `data:image/jpeg;base64,${base64}`;
  const dest = new File(billsDir(), fileName(path));
  if (dest.exists) dest.delete();
  await new File(uri).copy(dest);
  return dest.uri;
}

/** The phone's own copy of a cloud bill photo, if it has one. */
export function localBillUri(path: string): string | null {
  if (Platform.OS === 'web') return null;
  try {
    const f = new File(Paths.document, 'bills', fileName(path));
    return f.exists ? f.uri : null;
  } catch {
    return null;
  }
}

export function deleteLocalBill(path: string) {
  if (Platform.OS === 'web') return;
  try {
    const f = new File(Paths.document, 'bills', fileName(path));
    if (f.exists) f.delete();
  } catch {}
}

export async function readBase64(localUri: string): Promise<string> {
  if (localUri.startsWith('data:')) return localUri.slice(localUri.indexOf(',') + 1);
  return new File(localUri).base64();
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
export function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/[^A-Za-z0-9+/]/g, '');
  const out = new Uint8Array(Math.floor((clean.length * 3) / 4));
  let buffer = 0;
  let bits = 0;
  let j = 0;
  for (let i = 0; i < clean.length; i++) {
    buffer = (buffer << 6) | ALPHABET.indexOf(clean[i]);
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[j++] = (buffer >> bits) & 0xff;
    }
  }
  return out.subarray(0, j);
}
