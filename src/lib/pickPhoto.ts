import * as ImagePicker from 'expo-image-picker';
import { Platform } from 'react-native';

import { notify } from './confirm';

export type PickedPhoto = { uri: string; width: number };

export async function pickBillPhoto(source: 'camera' | 'library'): Promise<PickedPhoto | null> {
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera' && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      notify('Camera blocked', 'Allow camera access in your phone settings to scan bills.');
      return null;
    }
    result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
  } else {
    result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.9 });
  }
  if (result.canceled || !result.assets?.[0]) return null;
  return { uri: result.assets[0].uri, width: result.assets[0].width };
}
