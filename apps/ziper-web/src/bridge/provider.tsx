import { useRouter } from '@tanstack/react-router';
import { AnimatePresence } from 'motion/react';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { shareSession, type SessionShare } from '@ziper/api/http';
import {
  appNavigateEvent,
  BridgeError,
  capability,
  isInternalPath,
  sharedSession,
  type Runtime,
  type RuntimeStatus,
  type WebAuthService,
} from '@ziper/bridge/contract';
import {
  createPlatform,
  createRuntime,
  type Platform,
  type RuntimeOptions,
} from '@ziper/bridge/runtime';
import { createWebNavigation, setBackHeld } from '../platform/navigation';
import { createWebSheets, type WebSheet } from '../platform/action-sheet';
import { WebActionSheet } from '../platform/web-action-sheet';
import { webClipboard } from '../platform/clipboard';
import { openWebExternal } from '../platform/external';

export interface BridgeProviderConfig {
  auth?: WebAuthService;
  runtime?: RuntimeOptions;
  onError?: (error: unknown) => void;
}

type PublicPlatform = Pick<
  Platform,
  | 'auth'
  | 'navigation'
  | 'sheets'
  | 'incomingShare'
  | 'external'
  | 'clipboard'
  | 'extractProduct'
  | 'checkProductStatus'
  | 'ready'
> & {
  /** 켜 두는 동안 앱의 뒤로 가기가 화면을 닫지 않는다. */
  holdBack(held: boolean): void;
};

const Context = createContext<{ platform: PublicPlatform; status: RuntimeStatus } | null>(null);

const serverSnapshot = (): RuntimeStatus => 'initializing';

const emptySubscribe = () => () => {};

const reportError = (error: unknown) => console.error('Platform synchronization failed', error);

// 화면마다 웹뷰가 따로 떠서, 새 웹뷰는 Access Token 없이 시작한다. 앱에 맡겨 둔 토큰을 받아 쓰고,
// 새로 받은 토큰은 앱에 맡겨서 화면을 열 때마다 재발급하지 않게 한다.
// 앱이 지금 보이는 화면에만 답하므로, 뒤에 깔린 화면의 요청은 실패하고 평소처럼 재발급한다.
function nativeSessionShare(runtime: Runtime): SessionShare {
  const native = async (cap: string, method: 'authGetWebSessionV1' | 'authAdoptWebSessionV1') => {
    await runtime.initialize();
    return runtime.status === 'native' && runtime.supports(cap, method);
  };
  return {
    async load(signal) {
      if (!(await native(capability.restore, 'authGetWebSessionV1'))) return null;
      const transactionId = crypto.getRandomValues(new Uint32Array(4)).join('-');
      const { handoffCode } = await runtime.invoke(
        'authGetWebSessionV1',
        { transactionId },
        { signal },
      );
      return sharedSession.decode(handoffCode) ?? null;
    },
    save(token) {
      void (async () => {
        if (!(await native(capability.adopt, 'authAdoptWebSessionV1'))) return;
        await runtime.invoke('authAdoptWebSessionV1', {
          handoffCode: sharedSession.encode(token),
        });
      })().catch(() => {});
    },
  };
}

export function BridgeProvider({
  children,
  config,
}: {
  children: ReactNode;
  config?: BridgeProviderConfig;
}) {
  const router = useRouter();
  const current = useRef<Platform | null>(null);
  const [runtime, setRuntime] = useState<Runtime | null>(null);
  const [sheet, setSheet] = useState<WebSheet | null>(null);
  // Forward at invocation time: retained callbacks never capture a disposed StrictMode/BFCache runtime.
  const platform = useMemo<PublicPlatform>(() => {
    const get = () => {
      if (!current.current) throw new BridgeError('BRIDGE_NOT_READY');
      return current.current;
    };
    return {
      auth: {
        login: async (provider) => get().auth.login(provider),
        restore: async () => get().auth.restore(),
        logout: async () => get().auth.logout(),
      },
      navigation: {
        push: async (path) => get().navigation.push(path),
        replace: async (path) => get().navigation.replace(path),
        back: async () => get().navigation.back(),
      },
      holdBack: (held) => {
        setBackHeld(held);
        void current.current?.syncHistory().catch(reportError);
      },
      sheets: { actions: async (input) => get().sheets.actions(input) },
      external: { open: async (url) => get().external.open(url) },
      clipboard: {
        available: () => current.current?.clipboard.available() ?? false,
        readURL: async () => get().clipboard.readURL(),
      },
      extractProduct: async (input, signal) => get().extractProduct(input, signal),
      checkProductStatus: async (input, signal) => get().checkProductStatus(input, signal),
      ready: async () => get().ready(),
      incomingShare: {
        read: async () => get().incomingShare.read(),
        dismiss: async (id) => get().incomingShare.dismiss(id),
      },
    };
  }, []);
  const status = useSyncExternalStore(
    runtime?.subscribe ?? emptySubscribe,
    () => runtime?.status ?? 'initializing',
    serverSnapshot,
  );

  useEffect(() => {
    let stop: (() => void) | undefined;
    const start = () => {
      if (stop) return;
      const next = createRuntime(config?.runtime);
      const sheets = createWebSheets(setSheet);
      const instance = createPlatform(next, {
        auth: config?.auth,
        navigation: createWebNavigation(router),
        sheets,
        openExternal: openWebExternal,
        clipboard: webClipboard,
      });
      current.current = instance;
      setRuntime(next);
      shareSession(nativeSessionShare(next));
      const onError = config?.onError ?? reportError;
      const sync = () => {
        void instance.syncHistory().catch(onError);
      };
      let pathname = router.history.location.pathname;
      const unbindHistory = router.history.subscribe(({ location }) => {
        if (location.pathname !== pathname) {
          pathname = location.pathname;
          sheets.leaveRoute();
        }
        sync();
      });
      const unbindRuntime = next.subscribe(() => {
        if (next.status === 'native') sync();
      });
      // 앱이 미리 켜 둔 이 페이지를 새 화면에 붙였다. 기록을 쌓지 않고 목적지로 바꿔서,
      // 웹 뒤로 가기 깊이가 0 으로 남고 뒤로 가기는 네이티브 스택이 맡는다.
      // 도착(로그인 화면 등으로 돌려보내진 경우 포함)하면 다시 ready 를 보내 앱이 로딩 표시를 걷게 한다.
      const appNavigate = (event: Event) => {
        const path = (event as CustomEvent<unknown>).detail;
        if (!isInternalPath(path)) return;
        const unsubscribe = router.subscribe('onResolved', () => {
          unsubscribe();
          void instance.ready().catch(onError);
        });
        router.history.replace(path);
      };
      window.addEventListener(appNavigateEvent, appNavigate);
      stop = () => {
        window.removeEventListener(appNavigateEvent, appNavigate);
        unbindHistory();
        unbindRuntime();
        if (current.current === instance) current.current = null;
        shareSession(null);
        instance.dispose();
        sheets.dispose();
        next.dispose();
        stop = undefined;
      };
      void next.initialize().catch(onError);
    };
    const pagehide = () => stop?.();
    const pageshow = () => start();
    window.addEventListener('pagehide', pagehide);
    window.addEventListener('pageshow', pageshow);
    start();
    return () => {
      window.removeEventListener('pagehide', pagehide);
      window.removeEventListener('pageshow', pageshow);
      stop?.();
    };
  }, [router, config]);

  const value = useMemo(() => ({ platform, status }), [platform, status]);
  return (
    <Context.Provider value={value}>
      {children}
      <AnimatePresence>
        {sheet && <WebActionSheet key={sheet.input.operationId} sheet={sheet} />}
      </AnimatePresence>
    </Context.Provider>
  );
}

export function usePlatform() {
  const context = useContext(Context);
  if (!context) throw new Error('usePlatform requires BridgeProvider');
  return context;
}
