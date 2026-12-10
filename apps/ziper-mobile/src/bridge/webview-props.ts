import type { WebViewProps } from 'react-native-webview';

/** 화면 웹뷰와 미리 켜 두는 웹뷰가 똑같이 지키는 보안 설정. */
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
};
