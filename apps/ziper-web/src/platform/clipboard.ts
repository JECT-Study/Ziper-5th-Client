import { findSharedURL } from '@ziper/product-extraction/link';

export const webClipboard = {
  // Android 웹뷰는 읽기를 항상 거절한다.
  available: () =>
    typeof navigator.clipboard?.readText === 'function' &&
    !('ReactNativeWebView' in window && /Android/.test(navigator.userAgent)),
  readURL: async () => findSharedURL(await navigator.clipboard.readText()),
};
