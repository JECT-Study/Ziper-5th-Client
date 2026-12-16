import { useRouterState } from '@tanstack/react-router';
import type { RediscoveryActionRequestAction } from '@ziper/api/schemas';
import { useEffect } from 'react';

const GTM_ID = 'GTM-W277FTP2';
// 개발·미리보기 배포의 기록이 운영 지표에 섞이지 않게 운영 주소에서만 보낸다.
const PRODUCTION_HOST = 'app.ziper.cc';

declare global {
  interface Window {
    dataLayer?: unknown[];
  }
}

// 구글 태그는 배열이 아니라 arguments 객체만 명령으로 읽는다.
function gtag(..._args: unknown[]) {
  (window.dataLayer ??= []).push(arguments);
}

/** 이벤트 하나를 남긴다. 이메일·이름처럼 누구인지 알 수 있는 값은 넣지 않는다. */
export function track(name: string, params: Record<string, string | number> = {}) {
  if (window.location.hostname === PRODUCTION_HOST) gtag('event', name, params);
}

// 운영팀이 GA4 보고서에서 바로 읽도록 한글 값으로 보낸다. 바꾸면 이전 기록과 나뉘어 집계된다.
const actionLabels: Record<RediscoveryActionRequestAction, string> = {
  KEEP: '유지',
  PURCHASE: '구매완료',
  DELETE: '휴지통',
};

const loginMethods = { email: '이메일', kakao: '카카오', naver: '네이버', apple: '애플' };

export const trackLogin = (method: keyof typeof loginMethods) =>
  track('login', { method: loginMethods[method] });

export const trackRediscoveryView = (productCount: number) =>
  track('rediscovery_view', { product_count: productCount });

export const trackRediscoverySwipe = (action: RediscoveryActionRequestAction) =>
  track('rediscovery_swipe', { action: actionLabels[action] });

// 켜자마자 지금 주소로 page_view 가 나가므로 이 주소들을 벗어난 뒤에 켠다.
// - /app/standby: 앱이 미리 켜 두는 빈 페이지라 방문이 아니다.
// - /auth/callback: 주소에 소셜 로그인 인가 코드가 들어 있다.
const isUntracked = (pathname: string) =>
  pathname === '/app/standby' || pathname.startsWith('/auth/callback/');

let loaded = false;

/** GA4 를 켠다. 그 뒤 화면 이동의 page_view 는 구글 태그가 알아서 보낸다. */
export function useAnalytics() {
  const pathname = useRouterState({ select: (state) => state.resolvedLocation?.pathname });
  useEffect(() => {
    if (loaded || !pathname || isUntracked(pathname)) return;
    if (window.location.hostname !== PRODUCTION_HOST) return;
    loaded = true;
    gtag('js', new Date());
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtm.js?id=${GTM_ID}`;
    document.head.appendChild(script);
  }, [pathname]);
}
