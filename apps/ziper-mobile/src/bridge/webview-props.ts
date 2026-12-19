import type { WebViewProps } from 'react-native-webview';

/** 화면 웹뷰와 미리 켜 두는 웹뷰가 똑같이 쓰는 설정(보안 · 스크롤). */
export const secureWebViewProps: WebViewProps = {
  originWhitelist: ['*'],
  javaScriptCanOpenWindowsAutomatically: false,
  setSupportMultipleWindows: true,
  mixedContentMode: 'never',
  allowFileAccess: false,
  allowFileAccessFromFileURLs: false,
  allowUniversalAccessFromFileURLs: false,
  injectedJavaScriptBeforeContentLoadedForMainFrameOnly: true,
  injectedJavaScriptForMainFrameOnly: true,
  webviewDebuggingEnabled: false,
  // Android 는 스크롤 끝에서 화면이 늘어나며 일렁이는 효과를 웹뷰가 직접 그린다. CSS overscroll-behavior 로는 안 꺼진다.
  overScrollMode: 'never',
};
