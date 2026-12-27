import Constants from 'expo-constants';
import {
  Stack,
  useFocusEffect,
  useNavigation,
  usePreventRemove,
  useRouter,
  type Href,
} from 'expo-router';
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Button,
  Linking,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { palette } from '@ziper/design-tokens';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BridgeDelegate, BridgeWebView } from '@webview-bridge/react-native';
import type { NativeBridge } from '@ziper/bridge/native';
import { appNavigateEvent, failure, incomingShareEvent } from '@ziper/bridge/contract';
import { ActiveScope } from '../bridge/active-scope';
import { backTarget, interceptNativeBack } from '../bridge/back';
import { createHandlers } from '../bridge/handlers';
import { createDelegate } from '../bridge/delegate';
import { documentIdentity } from '../bridge/documents';
import { allowedDocument, externalPage, serviceURL } from '../bridge/security';
import { useMobileServices } from '../bridge/services';
import { SheetSessions, type SheetSnapshot } from '../bridge/sheets';
import { WebView } from '../bridge/webview';
import { secureWebViewProps } from '../bridge/webview-props';
import { NativeActionSheet } from './native-action-sheet';
import { useSplashDone } from './splash';
import { WebLoadError } from './web-load-error';
import { PooledWebView, useWebViewPool } from './webview-pool';
import { useProductExtraction } from '../product-extraction/use-product-extraction';
import { readClipboardURL } from '../share/clipboard';

type WebScope = ReturnType<typeof createHandlers> & {
  uri: string;
  sheets: SheetSessions;
  back: () => boolean;
};

export type WebScreenTraits = {
  /** 웹이 뒤로 가기 버튼이 있는 헤더를 그린다. 첫 화면이어도 뒤로 가기를 웹 대신 처리한다. */
  webHeader?: boolean;
  /** 상태 표시줄까지 웹이 그린다. 앱 추출을 쓰는 상품 저장 화면이다. */
  edgeToEdge?: boolean;
  /** 외부 공유로 연 화면. 처음 받은 공유를 붙잡고 닫을 때 정리한다. */
  share?: boolean;
};

export function WebScreen({
  path,
  webHeader = false,
  edgeToEdge = false,
  share = false,
}: { path: string } & WebScreenTraits) {
  const { config, auth, shareInbox } = useMobileServices();
  const { extraction, extractionView } = useProductExtraction();
  // 헤더가 없으니 상태 표시줄 아래부터 웹을 그린다. 아래쪽 여백은 웹이 safe-area 로 처리한다.
  const { top } = useSafeAreaInsets();
  const router = useRouter();
  const navigation = useNavigation();
  const web = useRef<BridgeWebView>(null);
  const depthRef = useRef(0);
  const activationRef = useRef(0);
  const replaceDocument = useRef<() => void>(() => {});
  const currentDocument = useRef<string | null>(null);
  const [depth, setDepth] = useState(0);
  // 웹이 이 화면의 첫 페이지를 다 그렸다(appReadyV1). 그 전에는 로딩 표시를 띄운다.
  const [arrived, setArrived] = useState(false);
  const [shareClosing, setShareClosing] = useState(false);
  const [sheet, setSheet] = useState<
    (SheetSnapshot & { owner: SheetSessions; key: string }) | null
  >(null);
  const [blockedURI, setBlockedURI] = useState<string | null>(null);
  const [scopes] = useState(() => new ActiveScope<WebScope>());
  const uri = serviceURL(config, path);
  const openedShare = useRef(share ? shareInbox.read() : null);
  const blocked = uri !== null && blockedURI === uri;
  const splashDone = useSplashDone();
  const pool = useWebViewPool();
  const owner = useId();
  // 미리 켜 둔 웹뷰를 받으면 사이트를 새로 켜지 않는다. 처음 그릴 때 한 번만 정한다.
  // 공유 화면은 처음 받은 공유를 붙잡는 흐름이 있어 늘 새 웹뷰로 연다.
  const [pooled, setPooled] = useState(() => !share && uri !== null && pool.claim(owner));
  // 메모리가 모자라 OS 가 웹 프로세스를 끄면 웹뷰가 흰 화면으로 남는다. Android 는 꺼진 웹뷰를 다시 쓸 수 없어서
  // 두 플랫폼 모두 이 화면 주소로 새 웹뷰를 띄운다. 웹 안에서 쌓은 기록은 잃는다.
  const [generation, setGeneration] = useState(0);
  const restart = () => {
    setPooled(false);
    setGeneration((value) => value + 1);
    setArrived(false);
    setSheet(null);
    depthRef.current = 0;
    setDepth(0);
    // 새 문서가 보내는 신분으로 브릿지 스코프를 다시 잡는다(onMessage).
    currentDocument.current = null;
  };
  useEffect(() => {
    if (!uri || blocked) splashDone();
  }, [uri, blocked, splashDone]);
  const live = useRef({
    config,
    auth,
    router,
    navigation,
    uri,
    blocked,
    disablePrevention: () => {},
  });
  live.current = {
    config,
    auth,
    router,
    navigation,
    uri,
    blocked,
    disablePrevention: live.current.disablePrevention,
  };
  const back = useCallback(
    () => (scopes.current?.uri === live.current.uri ? scopes.current.back() : false),
    [scopes],
  );
  const intercept = interceptNativeBack(sheet !== null, depth);
  const disablePrevention = usePreventRemove(
    intercept || (share && !blocked && uri !== null && !shareClosing),
    () => {
      back();
    },
    { preventInPreloadedRoutes: false },
  );
  live.current.disablePrevention = disablePrevention;

  useEffect(() => {
    depthRef.current = 0;
    currentDocument.current = null;
    setDepth(0);
    setBlockedURI(null);
  }, [uri]);
  useEffect(() => {
    setSheet(null);
    if (!uri || blocked) return;
    const activate = () => {
      setSheet(null);
      depthRef.current = 0;
      setDepth(0);
      scopes.activate(() => {
        const activation = ++activationRef.current;
        const sheets = new SheetSessions((snapshot) =>
          setSheet(
            snapshot
              ? { ...snapshot, owner: sheets, key: `${activation}:${snapshot.token}` }
              : null,
          ),
        );
        const active = () =>
          live.current.uri === uri && !live.current.blocked && live.current.navigation.isFocused();
        const scopeBack = () => {
          if (!active()) return false;
          const { router, disablePrevention } = live.current;
          const canGoBack = router.canGoBack();
          switch (backTarget(sheets.active, depthRef.current, canGoBack)) {
            case 'sheet':
              return sheets.cancel();
            case 'web':
              web.current?.injectJavaScript('window.history.back(); true;');
              return true;
            case 'native':
            case 'root':
              if (!webHeader && !canGoBack) return false;
              if (share) {
                if (openedShare.current) shareInbox.dismiss(openedShare.current.id);
                setShareClosing(true);
                disablePrevention();
              }
              if (canGoBack) router.back();
              else router.replace('/');
              return true;
          }
        };
        const handlers = createHandlers({
          get config() {
            return live.current.config;
          },
          get auth() {
            return live.current.auth;
          },
          platform: Platform.OS === 'android' ? 'android' : 'ios',
          appVersion: Constants.expoConfig?.version ?? '1.0.0',
          active,
          back: scopeBack,
          openExternal: async (url) => {
            await Linking.openURL(url);
          },
          readClipboardURL,
          sheets,
          extraction,
          shareInbox: share
            ? {
                // This screen keeps its original share even after acknowledgement or reload.
                read: () => (openedShare.current ??= shareInbox.read()),
                dismiss: (id) => {
                  if (id === openedShare.current?.id) shareInbox.dismiss(id);
                },
              }
            : shareInbox,
          navigate: (kind, nextPath) => {
            if (kind === 'replace') {
              // SDK 58 requires BOTH the prop and imperative prevention state cleared.
              sheets.cancel();
              depthRef.current = 0;
              setDepth(0);
              if (share) setShareClosing(true);
              live.current.disablePrevention();
            }
            live.current.router[kind](nextPath as Href);
          },
          setDepth: (value) => {
            if (live.current.uri !== uri || live.current.blocked) return;
            depthRef.current = value;
            setDepth(value);
          },
          ready: () => {
            setArrived(true);
            splashDone();
            pool.warm();
          },
        });
        return { ...handlers, uri, sheets, back: scopeBack };
      });
    };
    replaceDocument.current = activate;
    activate();
    return () => {
      if (replaceDocument.current === activate) {
        replaceDocument.current = () => {};
        scopes.deactivate();
      }
    };
  }, [uri, blocked, scopes, shareInbox, share, webHeader, extraction, splashDone, pool]);

  useEffect(() => {
    // 받은 웹뷰는 대기 페이지에 있다. 경로만 바꾸라고 알린다(기록은 쌓지 않는다).
    if (!pooled || !uri) return;
    const { pathname, search, hash } = new URL(uri);
    const detail = JSON.stringify(pathname + search + hash);
    web.current?.injectJavaScript(
      `window.dispatchEvent(new CustomEvent(${JSON.stringify(appNavigateEvent)}, { detail: ${detail} })); true;`,
    );
  }, [pooled, uri]);
  useEffect(
    () =>
      // 다음 대기 웹뷰는 화면 전환이 끝난 뒤 켠다. 애니메이션과 자원을 나눠 쓰지 않게 한다.
      (
        navigation as { addListener(event: 'transitionEnd', cb: () => void): () => void }
      ).addListener('transitionEnd', () => pool.warm()),
    [navigation, pool],
  );

  const delegate = useMemo<BridgeDelegate<NativeBridge>>(() => {
    // Retained delegates resolve the active scope per call, never capture disposed handlers.
    const invoke: WebScope['invoke'] = (method, ...args) => {
      const scope = scopes.current;
      return scope?.uri === uri
        ? scope.invoke(method, ...args)
        : Promise.resolve(failure('PERMISSION_DENIED'));
    };
    return createDelegate(invoke);
  }, [uri, scopes]);
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', back);
      const wakeWeb = () => {
        if (live.current.uri !== uri || live.current.blocked || !navigation.isFocused()) return;
        // Only the active document can read the payload through the guarded bridge.
        web.current?.injectJavaScript?.(
          'window.dispatchEvent(new Event("' + incomingShareEvent + '")); true;',
        );
      };
      const unsubscribe = shareInbox.subscribe(wakeWeb);
      if (shareInbox.read()) wakeWeb();
      return () => {
        unsubscribe();
        subscription.remove();
        scopes.current?.suspend();
      };
    }, [back, navigation, scopes, shareInbox, uri]),
  );
  const blockDocument = () => {
    if (live.current.uri !== uri) return;
    live.current.blocked = true;
    scopes.current?.suspend();
    depthRef.current = 0;
    setDepth(0);
    web.current?.stopLoading();
    setBlockedURI(uri);
  };

  return (
    // 웹이 화면 전체(헤더 포함)를 그리므로 네이티브 헤더는 숨긴다. 공유·상품 등록 화면은 기존처럼 여백 없이 두고,
    // 나머지는 상태 표시줄 아래부터 그린다. Android WebView 는 위치와 상관없이 창의 inset 을
    // env(safe-area-inset-top) 으로 알려 주고 웹 body 가 그만큼 띄우므로, 네이티브 여백은 iOS 에만 준다.
    <View
      style={{
        flex: 1,
        paddingTop: edgeToEdge || Platform.OS === 'android' ? 0 : top,
        backgroundColor: '#ffffff',
      }}
    >
      <Stack.Screen
        options={{
          title: 'Ziper',
          headerShown: blocked || uri === null,
          gestureEnabled: !intercept && !share,
          headerBackButtonMenuEnabled: false,
          headerBackVisible: !intercept,
          headerLeft: intercept ? () => <Button title="Back" onPress={back} /> : undefined,
        }}
      />
      {!uri ? (
        <Text accessibilityRole="alert">잘못된 화면 주소예요.</Text>
      ) : blocked ? (
        <View style={{ padding: 24 }}>
          <Text accessibilityRole="alert">허용되지 않은 페이지라서 열지 않았어요.</Text>
        </View>
      ) : (
        <WebFrame
          pooled={pooled}
          owner={owner}
          uri={uri}
          generation={generation}
          webRef={web}
          delegate={delegate}
          style={{ flex: 1 }}
          onShouldStartLoadWithRequest={(request) => allowedDocument(config, request.url)}
          // 스플래시는 웹이 첫 화면을 다 그리고 appReadyV1 로 알릴 때 걷는다(HTML 만 받은 때가 아니다).
          // 불러오기에 실패하면 웹이 알릴 수 없으니, 오류 화면이 보이도록 바로 걷는다.
          onError={() => {
            setArrived(true);
            splashDone();
          }}
          onHttpError={() => {
            setArrived(true);
            splashDone();
          }}
          renderError={() => <WebLoadError onRetry={() => web.current?.reload()} />}
          onContentProcessDidTerminate={restart}
          onRenderProcessGone={restart}
          onOpenWindow={(event) => {
            // 새 창은 막는다. 랜딩 약관 페이지만 기기 브라우저로 연다.
            const page = externalPage(event.nativeEvent.targetUrl);
            if (page) Linking.openURL(page).catch(() => {});
          }}
          onMessage={(event) => {
            const identity = documentIdentity(event.nativeEvent.data);
            if (identity && identity !== currentDocument.current) {
              currentDocument.current = identity;
              replaceDocument.current();
            }
          }}
          onNavigationStateChange={(state) => {
            if (!allowedDocument(config, state.url)) blockDocument();
          }}
          onLoadStart={(event) => {
            if (!allowedDocument(config, event.nativeEvent.url)) blockDocument();
          }}
          // WebView 안에서만 넘어간 화면(웹 history 가 쌓인 화면)은 네이티브 스와이프가 꺼져 있다(intercept).
          // 그때는 WebView 의 스와이프로 웹 history 를 되돌린다. 시트가 떠 있을 때와 첫 화면에서는 끈다.
          allowsBackForwardNavigationGestures={depth > 0 && sheet === null}
        />
      )}
      {uri && !blocked && !arrived && <LoadingCover />}
      {extractionView}
      {sheet && (
        <NativeActionSheet
          key={sheet.key}
          input={sheet.input}
          onSelect={(id) => sheet.owner.settle(sheet.token, id)}
          onCancel={() => sheet.owner.settle(sheet.token)}
        />
      )}
    </View>
  );
}

type FrameProps = Omit<ComponentProps<typeof WebView>, 'source' | 'ref'>;

/** 미리 켜 둔 웹뷰(pooled)를 붙이거나, 이 화면 주소로 새 웹뷰를 켠다. */
function WebFrame({
  pooled,
  owner,
  uri,
  generation,
  webRef,
  ...props
}: FrameProps & {
  pooled: boolean;
  owner: string;
  uri: string;
  generation: number;
  webRef: RefObject<BridgeWebView | null>;
}) {
  if (pooled) return <PooledWebView owner={owner} webRef={webRef} {...props} />;
  return (
    <WebView
      key={`${generation}:${uri}`}
      ref={webRef}
      source={{ uri }}
      {...secureWebViewProps}
      {...props}
    />
  );
}

// 빠르게 뜨는 화면에서 깜빡이지 않게 잠깐 기다렸다가 보인다.
const LOADING_DELAY_MS = 300;
// 웹이 끝내 알리지 않아도(구버전 웹 등) 스피너에 갇히지 않게 한다.
const LOADING_TIMEOUT_MS = 10_000;

/**
 * 웹이 첫 페이지를 그리기 전까지 가운데에 스피너를 띄운다. 터치는 막지 않는다.
 * 배경을 비워 둔다. 웹이 로그인 확인 중에 그리는 화면 틀(헤더·탭 바)이 그대로 보여야 해서다.
 */
function LoadingCover() {
  const [phase, setPhase] = useState<'waiting' | 'shown' | 'gave-up'>('waiting');
  useEffect(() => {
    const show = setTimeout(() => setPhase('shown'), LOADING_DELAY_MS);
    const giveUp = setTimeout(() => setPhase('gave-up'), LOADING_TIMEOUT_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(giveUp);
    };
  }, []);
  if (phase !== 'shown') return null;
  return (
    <View style={styles.loading} pointerEvents="none">
      <ActivityIndicator color={palette.gray900} />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
