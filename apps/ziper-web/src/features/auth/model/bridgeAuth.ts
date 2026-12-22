import {
  BridgeError,
  providers,
  sharedSession,
  type Provider,
  type Session,
  type WebAuthService,
} from '@ziper/bridge/contract';
import { loginWithOAuth, logout } from '@ziper/api';
import { ensureSession, getAccessToken, startSession, userIdOf } from '@ziper/api/http';
import { trackLogin } from '../../../shared/analytics';
import { savePendingSignup } from './pendingSignup';
import { isWebLoginConfigured, startWebLogin } from './webOAuth';

// 브릿지는 "일회용 교환 코드"를 웹이 백엔드 세션으로 바꾸는 구조인데, 백엔드에는 그런 API 가 없다.
// 그래서 앱은 교환 코드 자리에 SDK 토큰({ provider, token })을 담아 보내고, 웹이 그 토큰으로 로그인한다.

function signedIn(accessToken: string): Session {
  return {
    status: 'signedIn',
    profile: { id: userIdOf(accessToken) ?? 'unknown', displayName: null },
  };
}

function parseHandoff(code: string): { provider: Provider; token: string } {
  try {
    const value = JSON.parse(code) as { provider?: unknown; token?: unknown };
    if (
      typeof value.provider === 'string' &&
      (providers as readonly string[]).includes(value.provider) &&
      typeof value.token === 'string' &&
      value.token.length > 0
    )
      return { provider: value.provider as Provider, token: value.token };
  } catch {
    // 아래에서 실패로 처리한다.
  }
  throw new BridgeError('AUTH_FAILED');
}

export const webAuth: WebAuthService = {
  // 일반 브라우저는 인가 코드 방식으로 간다.
  // 페이지를 떠나므로 결과는 /auth/callback/{provider} 화면에서 이어진다.
  login({ provider }) {
    if (provider === 'apple' || !isWebLoginConfigured(provider))
      return Promise.reject(new BridgeError('UNSUPPORTED'));
    startWebLogin(provider);
    return new Promise(() => {});
  },
  session: {
    async createTransaction() {
      return { transactionId: crypto.getRandomValues(new Uint32Array(4)).join('-') };
    },
    async exchange({ handoffCode }) {
      // restore 로 앱이 맡아 둔 Access Token 이 왔다. 로그인이 아니라 이어 쓰기라 백엔드를 부르지 않는다.
      const shared = sharedSession.decode(handoffCode);
      if (shared) {
        startSession(shared);
        return signedIn(shared);
      }
      const { provider, token } = parseHandoff(handoffCode);
      const { data } = await loginWithOAuth(provider, { token });
      // 처음 온 사람은 아직 회원이 아니다. 약관 화면을 거쳐 가입한다.
      if (data.authType === 'SIGNUP_REQUIRED') {
        savePendingSignup(data.signupToken ?? '');
        return { status: 'signupRequired', profile: null };
      }
      if (!data.accessToken) throw new BridgeError('AUTH_FAILED');
      startSession(data.accessToken);
      trackLogin(provider);
      return signedIn(data.accessToken);
    },
    async current() {
      if (!(await ensureSession())) return null;
      const accessToken = getAccessToken();
      return accessToken ? signedIn(accessToken) : null;
    },
    // Refresh 는 WebView 쿠키에 있다. 앱에는 다른 화면이 이어 쓸 Access Token 만 맡긴다.
    async nativeHandoff() {
      return { handoffCode: sharedSession.encode(getAccessToken()) };
    },
    async logout() {
      startSession(null);
      await logout({});
    },
  },
};
