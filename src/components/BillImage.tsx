import { Image, ImageStyle } from 'expo-image';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleProp, View } from 'react-native';

import { localBillUri } from '@/lib/images';
import { useStore } from '@/lib/store';
import { signedBillUrl } from '@/lib/sync';
import { useColors } from '@/lib/theme';

/** Shows a bill photo from the phone if it has a copy, otherwise from the cloud. */
export function BillImage({ path, style, contentFit = 'cover' }: { path: string; style: StyleProp<ImageStyle>; contentFit?: 'cover' | 'contain' }) {
  const C = useColors();
  const { pendingPhoto } = useStore();
  const local = localBillUri(path) ?? pendingPhoto(path);
  const [remote, setRemote] = useState<string | null>(null);

  useEffect(() => {
    if (local) return;
    let alive = true;
    signedBillUrl(path).then((u) => alive && setRemote(u));
    return () => {
      alive = false;
    };
  }, [path, local]);

  const uri = local ?? remote;
  if (!uri) {
    return (
      <View style={[style as object, { alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }]}>
        <ActivityIndicator color={C.muted} />
      </View>
    );
  }
  return <Image source={{ uri, cacheKey: path }} style={style} contentFit={contentFit} />;
}
