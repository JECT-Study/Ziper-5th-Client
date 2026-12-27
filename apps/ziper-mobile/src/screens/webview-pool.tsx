import Constants from 'expo-constants';
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from 'react';
import { Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Portal, PortalHost, PortalProvider } from 'react-native-teleport';
import type { BridgeWebView } from '@webview-bridge/react-native';
import { standbyPath } from '@ziper/bridge/contract';
import { createDelegate } from '../bridge/delegate';
import { createHandlers } from '../bridge/handlers';
import { allowedDocument, serviceURL } from '../bridge/security';
import { useMobileServices } from '../bridge/services';
import { SheetSessions } from '../bridge/sheets';
import { WebView } from '../bridge/webview';
import { secureWebViewProps } from '../bridge/webview-props';
import { readClipboardURL } from '../share/clipboard';

// 새 화면을 열 때마다 웹뷰가 사이트(JS·하이드레이션)를 처음부터 켜느라 오래 걸린다.
// 그래서 사이트를 켜 둔 대기 웹뷰 한 장을 스택 뒤에 띄워 두고, 화면이 열리면 네이티브 뷰째로
// 그 화면에 옮겨 붙인다(react-native-teleport, 리마운트 없음). 웹은 경로만 바꾼다(appNavigateEvent).
//
// 주의: WKWebView 는 window 에 붙어야 로딩을 시작한다. 그래서 대기 웹뷰를 숨기지 않고
// 스택 뒤(먼저 그린 쪽)에 두어 화면들이 가리게 한다.

type WebViewProps = Omit<ComponentProps<typeof WebView>, 'source' | 'ref'>;

type Lease = {
  props: WebViewProps;
  ref: RefObject<BridgeWebView | null>;
  size: { width: number; height: number } | null;
};

type Instance = { id: number; ready: boolean; owner: string | null };

type Pool = {
  /** 준비된 대기 웹뷰를 owner 몫으로 잡는다. 같은 owner 로 다시 부르면 같은 답을 준다. */
  claim(owner: string): boolean;
  /** 다음 대기 웹뷰를 준비한다. 화면 전환이 끝난 뒤 부른다(전환과 자원을 나눠 쓰지 않게). */
  warm(): void;
};

type Leases = {
  update(owner: string, lease: Lease): void;
  release(owner: string): void;
};

const PoolContext = createContext<(Pool & Leases) | null>(null);

const hostName = (owner: string) => `webview:${owner}`;

const MAX_STANDBY_FAILURES = 2;

export function WebViewPool({ children }: { children: ReactNode }) {
  const { config, auth, shareInbox } = useMobileServices();
  const instances = useRef<Instance[]>([]);
  const leases = useRef(new Map<string, Lease>());
  const nodes = useRef(new Map<number, BridgeWebView>());
  const releases = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const nextId = useRef(0);
  // 대기 페이지를 못 띄운 횟수. 웹이 아직 대기 페이지를 배포하지 않았으면(404) 매번 실패하니,
  // 연달아 실패하면 이번 실행 동안은 미리 켜 두기를 멈추고 늘 새 웹뷰로 연다.
  const failures = useRef(0);
  const [, render] = useState(0);
  const rerender = () => render((n) => n + 1);
  const standbyURI = serviceURL(config, standbyPath);

  const pool = useMemo<Pool & Leases>(
    () => ({
      claim(owner) {
        if (instances.current.some((item) => item.owner === owner)) return true;
        const ready = instances.current.find((item) => item.owner === null && item.ready);
        if (!ready) return false;
        ready.owner = owner;
        return true;
      },
      warm() {
        if (
          !standbyURI ||
          failures.current >= MAX_STANDBY_FAILURES ||
          instances.current.some((item) => item.owner === null)
        )
          return;
        instances.current = [
          ...instances.current,
          { id: ++nextId.current, ready: false, owner: null },
        ];
        rerender();
      },
      update(owner, lease) {
        // StrictMode 처럼 정리 직후 다시 붙는 경우를 위해 놓기는 한 박자 미룬다.
        clearTimeout(releases.current.get(owner));
        releases.current.delete(owner);
        const instance = instances.current.find((item) => item.owner === owner);
        lease.ref.current = (instance && nodes.current.get(instance.id)) ?? null;
        leases.current.set(owner, lease);
        rerender();
      },
      release(owner) {
        clearTimeout(releases.current.get(owner));
        releases.current.set(
          owner,
          setTimeout(() => {
            releases.current.delete(owner);
            const lease = leases.current.get(owner);
            if (lease) lease.ref.current = null;
            leases.current.delete(owner);
            // 다시 쓰지 않고 버린다. 웹 기록·화면 상태가 남아 있어서다.
            const instance = instances.current.find((item) => item.owner === owner);
            if (instance) delegates.current.delete(instance.id);
            instances.current = instances.current.filter((item) => item !== instance);
            rerender();
          }),
        );
      },
    }),
    [standbyURI],
  );

  // 대기 중인 웹뷰가 쓰는 브릿지. 화면이 잡기 전에는 앱 정보와 준비 완료만 받는다(active=false).
  // 기능 목록(getBridgeInfoV1)은 화면 웹뷰와 같아야 해서 같은 종류의 서비스를 넘긴다.
  const standbyDelegate = (id: number) =>
    createDelegate(
      createHandlers({
        config,
        auth,
        platform: Platform.OS === 'android' ? 'android' : 'ios',
        appVersion: Constants.expoConfig?.version ?? '1.0.0',
        active: () => false,
        navigate: () => {},
        back: () => false,
        openExternal: async () => {},
        readClipboardURL,
        setDepth: () => {},
        ready: () => {
          const instance = instances.current.find((item) => item.id === id);
          if (instance && !instance.ready) {
            failures.current = 0;
            instance.ready = true;
            rerender();
          }
        },
        sheets: new SheetSessions(() => {}),
        shareInbox,
        extraction: {
          run: async () => null,
          checkStatus: async () => null,
          cancel: () => {},
        },
      }).invoke,
    );
  const delegates = useRef(new Map<number, ReturnType<typeof standbyDelegate>>());

  // 대기 페이지가 오류(404·5xx·네트워크)로 끝나거나 웹 프로세스가 꺼지면 그 웹뷰는 버린다. 오류 페이지도 웹이
  // 다 그리면 ready 를 보낼 수 있어서, 버리지 않으면 화면이 오류 페이지를 받아 멈춘다.
  // 메모리가 모자라 계속 꺼지면 실패 횟수가 차서 더 띄우지 않는다. 화면이 이미 잡은 웹뷰는 화면이 처리한다.
  const discardStandby = (id: number) => {
    const instance = instances.current.find((item) => item.id === id);
    if (!instance || instance.owner !== null) return;
    failures.current += 1;
    delegates.current.delete(id);
    instances.current = instances.current.filter((item) => item !== instance);
    rerender();
  };

  // 대기 웹뷰는 이 화면 크기로 사이트를 그려 둔다. 붙을 화면 크기를 받으면 거기에 맞춘다.
  const { width, height } = useWindowDimensions();
  const { top } = useSafeAreaInsets();
  const standbySize = { width, height: Platform.OS === 'ios' ? height - top : height };

  return (
    <PoolContext.Provider value={pool}>
      <PortalProvider>
        <View
          style={StyleSheet.absoluteFill}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {standbyURI &&
            instances.current.map((instance) => {
              const lease = instance.owner ? leases.current.get(instance.owner) : undefined;
              let delegate = delegates.current.get(instance.id);
              if (!delegate) {
                delegate = standbyDelegate(instance.id);
                delegates.current.set(instance.id, delegate);
              }
              return (
                <Portal
                  key={instance.id}
                  hostName={lease && instance.owner ? hostName(instance.owner) : undefined}
                  style={lease?.size ?? standbySize}
                >
                  <WebView
                    ref={(node) => {
                      if (node) nodes.current.set(instance.id, node);
                      else nodes.current.delete(instance.id);
                      if (lease) lease.ref.current = node;
                    }}
                    source={{ uri: standbyURI }}
                    style={{ flex: 1 }}
                    delegate={delegate}
                    onShouldStartLoadWithRequest={(request) => allowedDocument(config, request.url)}
                    onHttpError={() => discardStandby(instance.id)}
                    onError={() => discardStandby(instance.id)}
                    onContentProcessDidTerminate={() => discardStandby(instance.id)}
                    onRenderProcessGone={() => discardStandby(instance.id)}
                    {...secureWebViewProps}
                    {...lease?.props}
                  />
                </Portal>
              );
            })}
        </View>
        {children}
      </PortalProvider>
    </PoolContext.Provider>
  );
}

export function useWebViewPool(): Pool {
  const pool = useContext(PoolContext);
  if (!pool) throw new Error('Missing WebViewPool');
  return pool;
}

/** claim 으로 잡은 대기 웹뷰를 이 자리에 붙인다. props 는 화면이 그리던 WebView 와 같다. */
export function PooledWebView({
  owner,
  webRef,
  ...props
}: WebViewProps & { owner: string; webRef: RefObject<BridgeWebView | null> }) {
  const pool = useContext(PoolContext)!;
  const [size, setSize] = useState<Lease['size']>(null);
  useLayoutEffect(() => {
    pool.update(owner, { props, ref: webRef, size });
  });
  useEffect(() => () => pool.release(owner), [pool, owner]);
  return (
    <View
      style={{ flex: 1 }}
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setSize((prev) =>
          prev?.width === width && prev.height === height ? prev : { width, height },
        );
      }}
    >
      <PortalHost name={hostName(owner)} style={{ flex: 1 }} />
    </View>
  );
}
