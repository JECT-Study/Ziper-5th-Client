import type { QueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
  Scripts,
  useRouterState,
} from '@tanstack/react-router';
import { onUserChange } from '@ziper/api/http';
import { MotionConfig } from 'motion/react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { BridgeProvider, usePlatform, type BridgeProviderConfig } from '../bridge/provider';
import { Splash, Toaster } from '../components';
import { webAuth } from '../features/auth';
import { ShareEntry } from '../features/product-save/incoming-share';
import { useAnalytics } from '../shared/analytics';
import '../styles/global.css';
import { pageWidthVar } from '../styles/viewport';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      // maximum-scale=1: iOS 는 16px 보다 작은 입력칸(디자인 14px)을 누르면 화면을 확대한다. 앱처럼 쓰는 화면이라 막는다.
      // iOS Safari 는 이 값이 있어도 손가락으로 벌리는 확대는 허용한다.
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover',
      },
      { title: 'Ziper' },
      { name: 'description', content: 'Ziper 웹 스타터' },
      // PWA: 홈 화면에 추가했을 때의 이름·상단 색. iOS 는 매니페스트 대신 apple-* 값을 읽는다.
      { name: 'theme-color', content: '#ffffff' },
      { name: 'apple-mobile-web-app-capable', content: 'yes' },
      { name: 'mobile-web-app-capable', content: 'yes' },
      { name: 'apple-mobile-web-app-title', content: 'Ziper' },
      { name: 'apple-mobile-web-app-status-bar-style', content: 'default' },
    ],
    links: [
      { rel: 'manifest', href: '/manifest.webmanifest' },
      { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/icons/favicon-32.png' },
      { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon.png' },
      {
        rel: 'stylesheet',
        href: 'https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css',
      },
    ],
  }),
  component: RootComponent,
});

// BridgeProvider 는 config 가 바뀌면 브릿지를 다시 만들므로 모듈에 한 번만 둔다.
const bridgeConfig: BridgeProviderConfig = { auth: webAuth };

// 앱(WebView) 안에서만 바꾸는 화면 설정. JS 를 받기 전에 바꿔야 깜빡이지 않아서, HTML 머리에서 바로 판단한다.
// 앱 판단 기준은 브릿지 runtime 과 같다.
// - 앱이 스피너가 있는 스플래시를 띄우고 기다리므로 웹 스플래시는 그리지 않는다.
// - 화면 폭 상한(pageMaxWidth)을 풀어 기기 폭을 다 쓴다.
const appFrameScript = `if (typeof window.ReactNativeWebView?.postMessage === 'function') {
  const style = document.createElement('style');
  style.textContent = '[data-splash] { display: none !important; }';
  document.head.appendChild(style);
  document.documentElement.style.setProperty('${pageWidthVar}', 'none');
}`;

const noop = () => () => {};

/**
 * 첫 화면(로그인 확인 포함)을 다 불러왔는지. 한 번 끝나면 다시 false 가 되지 않는다.
 * 서버와 하이드레이션 첫 렌더에서는 늘 false 라서 스플래시가 HTML 에 그려진다.
 */
function useFirstLoadDone() {
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const settled = useRouterState({
    select: (state) =>
      state.status === 'idle' &&
      !state.isLoading &&
      state.matches.every((match) => match.status !== 'pending'),
  });
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (hydrated && settled) setDone(true);
  }, [hydrated, settled]);
  return done;
}

function FirstLoad() {
  const done = useFirstLoadDone();
  const { platform, status } = usePlatform();
  // 앱에 첫 화면이 떴다고 알린다. 앱은 이때 스플래시를 걷는다. 브라우저에서는 아무 일도 없다.
  useEffect(() => {
    if (done && status === 'native') void platform.ready().catch(() => {});
  }, [done, status, platform]);
  return <Splash visible={!done} />;
}

// PWA 설치에 필요한 서비스 워커. 배포 빌드의 브라우저에서만 켠다.
// 개발 서버는 HMR 과 엉키고, 앱(WebView) 안에서는 설치할 일이 없다.
function useServiceWorker() {
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    if ((window as Window & { ReactNativeWebView?: unknown }).ReactNativeWebView) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
}

const editable = 'input, textarea, [contenteditable]:not([contenteditable="false"])';

// 데스크톱 오른쪽 클릭과 Android 웹뷰의 이미지 길게 누르기 메뉴를 막는다.
// Android 는 -webkit-touch-callout 을 무시해서 CSS 만으로는 안 막힌다. 입력칸의 복사·붙여넣기 메뉴는 남긴다.
// 이미지를 끌어서 다른 곳에 놓는 것도 막는다(-webkit-user-drag 는 표준이 아니라 이벤트로 막는다).
function useBlockContextMenu() {
  useEffect(() => {
    const blockMenu = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest(editable)) return;
      event.preventDefault();
    };
    const blockImageDrag = (event: DragEvent) => {
      if (event.target instanceof HTMLImageElement) event.preventDefault();
    };
    document.addEventListener('contextmenu', blockMenu);
    document.addEventListener('dragstart', blockImageDrag);
    return () => {
      document.removeEventListener('contextmenu', blockMenu);
      document.removeEventListener('dragstart', blockImageDrag);
    };
  }, []);
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  useEffect(() => onUserChange(() => queryClient.clear()), [queryClient]);
  useServiceWorker();
  useBlockContextMenu();
  useAnalytics();

  return (
    <html lang="ko">
      <head>
        <script dangerouslySetInnerHTML={{ __html: appFrameScript }} />
        <meta
          httpEquiv="Content-Security-Policy"
          content="frame-src 'none'; object-src 'none'; base-uri 'none'"
        />
        <HeadContent />
      </head>
      <body>
        {/* 움직임 줄이기를 켠 사용자에게는 크기·위치 변화 없이 투명도만 바꾼다. */}
        <MotionConfig reducedMotion="user">
          <BridgeProvider config={bridgeConfig}>
            <ShareEntry />
            <Outlet />
            <FirstLoad />
            <Toaster />
          </BridgeProvider>
        </MotionConfig>
        <Scripts />
      </body>
    </html>
  );
}
