import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';
import { Platform } from 'react-native';

/** Shrink a photo so it is quick to upload and cheap to store. Returns a local uri and base64 JPEG. */
export async function prepareBillPhoto(uri: string, width: number): Promise<{ uri: string; base64: string }> {
  const actions = width > 1600 ? [{ resize: { width: 1600 } }] : [];
  const out = await manipulateAsync(uri, actions, { compress: 0.75, format: SaveFormat.JPEG, base64: true });
  return { uri: out.uri, base64: out.base64 ?? '' };
}

/** Copy the photo somewhere permanent. On web we keep it inline as a data URI. */
export async function persistBillPhoto(id: string, uri: string, base64: string): Promise<string> {
  if (Platform.OS === 'web') return `data:image/jpeg;base64,${base64}`;
  const dir = new Directory(Paths.document, 'bills');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  const dest = new File(dir, `${id}.jpg`);
  if (dest.exists) dest.delete();
  await new File(uri).copy(dest);
  return dest.uri;
}

export function deleteBillPhoto(uri: string) {
  if (Platform.OS === 'web' || uri.startsWith('data:')) return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch {}
}
