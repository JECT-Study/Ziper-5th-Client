import { findSharedURL } from '@ziper/product-extraction/link';
import { getStringAsync } from 'expo-clipboard';
import { Platform } from 'react-native';

// 웹뷰가 직접 읽지 못하는 Android 에서만 링크를 대신 읽는다.
export const readClipboardURL =
  Platform.OS === 'android' ? async () => findSharedURL(await getStringAsync()) : undefined;
