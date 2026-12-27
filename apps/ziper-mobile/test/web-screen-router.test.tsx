import { router } from 'expo-router';
import { act, renderRouter, screen } from 'expo-router/testing-library';
import { DeviceEventEmitter, Linking, Platform } from 'react-native';
import * as SafeArea from 'react-native-safe-area-context';
import { fireEvent } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { capability, success } from '@ziper/bridge/contract';
import type { BridgeDelegate } from '@webview-bridge/react-native';
import type { NativeBridge } from '@ziper/bridge/native';
import RootLayout from '../src/app/_layout';
import HomeRoute from '../src/app/index';
import CatchAllRoute from '../src/app/[...path]';
import BoardRoute from '../src/app/boards/[boardId]';
import ProductRoute from '../src/app/products/[cardId]';
import NewProductRoute from '../src/app/products/new';
import SharedProductRoute from '../src/app/products/shared';
import { redirectSystemPath } from '../src/app/+native-intent';

const sharing = vi.hoisted(() => ({
  payloads: [] as { shareType: 'url'; value: string }[],
  clear: vi.fn(() => {
    sharing.payloads = [];
  }),
  read: vi.fn(() => sharing.payloads),
}));
vi.mock('expo-sharing', () => ({
  getSharedPayloads: sharing.read,
  clearSharedPayloads: sharing.clear,
}));

vi.mock('expo-clipboard', () => ({ getStringAsync: async () => '공유 https://shop.example/item' }));

const mockWebView = vi.hoisted(() => ({ delegate: null as BridgeDelegate<NativeBridge> | null }));
vi.mock('../src/bridge/webview', async () => {
  const { Text } = await import('react-native');
  return {
    WebView: ({
      delegate,
      source,
    }: {
      delegate: BridgeDelegate<NativeBridge>;
      source: { uri: string };
    }) => {
      mockWebView.delegate = delegate;
      return <Text>WebView: {source.uri}</Text>;
    },
  };
});
const mockExtraction = vi.hoisted(() => ({
  props: undefined as import('react-native-webview').WebViewProps | undefined,
  instance: undefined as symbol | undefined,
  injectJavaScript: vi.fn(),
}));
vi.mock('react-native-webview', async () => {
  const { useImperativeHandle, useState } = await import('react');
  const { Text } = await import('react-native');
  return {
    WebView: ({
      ref,
      ...props
    }: import('react-native-webview').WebViewProps & {
      ref?: import('react').Ref<{ injectJavaScript: (script: string) => void }>;
    }) => {
      const [instance] = useState(() => Symbol());
      mockExtraction.instance = instance;
      mockExtraction.props = props;
      useImperativeHandle(ref, () => ({ injectJavaScript: mockExtraction.injectJavaScript }), []);
      return <Text>Product extractor</Text>;
    },
  };
});

const mockSheet = vi.hoisted(() => ({ onDismiss: undefined as (() => void) | undefined }));
vi.mock('@expo/ui', () => ({
  BottomSheet: ({ children, onDismiss }: { children: ReactNode; onDismiss: () => void }) => {
    mockSheet.onDismiss = onDismiss;
    return children;
  },
  RNHostView: ({ children }: { children: ReactNode }) => children,
}));

const routes = {
  _layout: RootLayout,
  index: HomeRoute,
  '[...path]': CatchAllRoute,
  'boards/[boardId]': BoardRoute,
  'products/[cardId]': ProductRoute,
  'products/new': NewProductRoute,
  'products/shared': SharedProductRoute,
  '+native-intent': { redirectSystemPath },
};

it.each([
  ['/products/1', 24],
  ['/products/new?step=details', 0],
  ['/products/shared', 0],
  ['/boards/1', 24],
  ['/', 24],
] as const)('preserves the top safe area for %s', async (path, paddingTop) => {
  const insets = vi
    .spyOn(SafeArea, 'useSafeAreaInsets')
    .mockReturnValue({ top: 24, bottom: 0, left: 0, right: 0 });
  try {
    await renderRouter(routes, { initialUrl: path });
    // Android WebView 는 env(safe-area-inset-top) 을 스스로 주므로 네이티브 여백을 두지 않는다.
    expect(screen.getByText(/^WebView:/).parent?.props.style).toMatchObject({
      paddingTop: Platform.OS === 'android' ? 0 : paddingTop,
    });
  } finally {
    insets.mockRestore();
  }
});

it('opens an external product through the real screen delegate without navigating its WebView', async () => {
  const open = vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  const rendered = await renderRouter(routes);
  const page = mockWebView.delegate!;
  const input = { url: 'https://shop.example/item', operationId: 'original-1' };
  await act(async () => {
    expect(await page.externalOpenV1(input)).toEqual(success({ done: true }));
  });
  expect(open).toHaveBeenCalledExactlyOnceWith(input.url);
  expect(rendered.getPathname()).toBe('/');
  open.mockRestore();
});
it('reads a copied link for the web page only on Android', async () => {
  await renderRouter(routes);
  await act(async () => {
    expect(await mockWebView.delegate!.clipboardReadURLV1()).toEqual(
      Platform.OS === 'android'
        ? success({ url: 'https://shop.example/item' })
        : { ok: false, error: { code: 'UNSUPPORTED' } },
    );
  });
});
it('reads a warm Expo share from the Linking wake signal', async () => {
  await renderRouter(routes);
  expect(redirectSystemPath({ path: 'ziper://expo-sharing', initial: false })).toBeNull();
  const page = mockWebView.delegate!;
  expect(await page.shareReadV1()).toEqual(success(null));
  sharing.payloads = [{ shareType: 'url', value: 'https://example.com/warm' }];
  await act(() => {
    DeviceEventEmitter.emit('url', { url: 'ziper://expo-sharing' });
  });
  expect(await page.shareReadV1()).toEqual(
    success({ id: 'share-1', url: 'https://example.com/warm' }),
  );
});

it('keeps a cold-start share across native screens and only lets the focused screen dismiss it', async () => {
  sharing.payloads = [{ shareType: 'url', value: 'https://example.com/product?x=1' }];
  const rendered = await renderRouter(routes, { initialUrl: 'ziper://expo-sharing' });
  expect(rendered.getPathname()).toBe('/');
  const home = mockWebView.delegate!;
  const share = { id: 'share-1', url: 'https://example.com/product?x=1' };
  expect(await home.shareReadV1()).toEqual(success(share));
  expect(sharing.payloads).toEqual([]);
  await act(() => router.push('/product'));
  expect(await home.shareDismissV1({ id: share.id })).toMatchObject({ ok: false });
  const product = mockWebView.delegate!;
  expect(await product.shareReadV1()).toEqual(success(share));
  expect(await product.shareDismissV1({ id: share.id })).toEqual(success({ done: true }));
  expect(await product.shareReadV1()).toEqual(success(null));
});

it('offers the sale status check on every screen', async () => {
  await renderRouter(routes, { initialUrl: '/' });
  expect(await mockWebView.delegate!.getBridgeInfoV1()).toMatchObject({
    value: { capabilities: expect.arrayContaining([capability.productStatus]) },
  });
});

it('advertises product extraction and runs it through the screen bridge', async () => {
  await renderRouter(routes, { initialUrl: '/products/new' });
  const page = mockWebView.delegate!;
  expect(await page.getBridgeInfoV1()).toMatchObject({
    value: { capabilities: expect.arrayContaining([capability.productExtraction]) },
  });
  const url = 'https://m.a-bly.com/goods/7';
  const product = {
    url,
    name: '가디건',
    price: 39_000,
    imageURL: 'https://d3ha2047wt6x28.cloudfront.net/sample.jpg',
  };
  let result: ReturnType<typeof page.extractProductV1> | undefined;
  await act(() => {
    result = page.extractProductV1({
      url,
      shops: [
        {
          hosts: ['m.a-bly.com'],
          fields: { title: ['title'], price: [], image: [] },
          imageHosts: ['d3ha2047wt6x28.cloudfront.net'],
          imageStrategy: 'SERVER_MIRROR',
        },
      ],
    });
  });
  await act(() => {
    mockExtraction.props?.onLoad?.({ nativeEvent: { url } } as never);
    mockExtraction.props?.onMessage?.({
      nativeEvent: { url, data: JSON.stringify(product) },
    } as never);
  });
  await expect(result).resolves.toEqual(success(product));
  expect(screen.queryByText('Product extractor', { includeHiddenElements: true })).toBeNull();
});

afterEach(() => {
  mockExtraction.props = undefined;
  mockExtraction.instance = undefined;
  mockExtraction.injectJavaScript.mockClear();
  mockWebView.delegate = null;
  mockSheet.onDismiss = undefined;
  vi.useRealTimers();
});

it('resolves a deep link and passes its decoded path to the web screen', async () => {
  expect(Platform.OS).toBe(process.env.TEST_NATIVE_PLATFORM);
  const rendered = await renderRouter(routes, { initialUrl: '/items?tab=all' });
  expect(rendered.getPathname()).toBe('/items');
  expect(rendered.getSearchParams()).toMatchObject({ tab: 'all' });
  expect(screen.getByText(/WebView: .*\/items\?tab=all$/)).toBeTruthy();
});

it('pushes, replaces and goes back without retaining the replaced screen', async () => {
  const rendered = await renderRouter(routes);
  expect(screen.getByText(/WebView: .*\/$/)).toBeTruthy();
  await act(() => router.push('/first'));
  expect(screen.getByText(/WebView: .*\/first$/)).toBeTruthy();
  expect(router.canGoBack()).toBe(true);
  await act(() => router.replace('/second'));
  expect(rendered.getPathname()).toBe('/second');
  expect(screen.getByText(/WebView: .*\/second$/)).toBeTruthy();
  await act(() => router.back());
  expect(rendered.getPathname()).toBe('/');
  expect(screen.getByText(/WebView: .*\/$/)).toBeTruthy();
  expect(router.canGoBack()).toBe(false);
});

it('navigates the real WebScreen Stack through its bridge delegate', async () => {
  const rendered = await renderRouter(routes);
  expect(screen.getByText(/WebView: .*\/$/)).toBeTruthy();
  const home = mockWebView.delegate!;
  const push = { path: '/first', operationId: 'push-1' };
  await act(async () => {
    expect(await home.navigationPushV1(push)).toEqual(success({ handled: true }));
    expect(await home.navigationPushV1(push)).toEqual(success({ handled: true }));
  });
  expect(rendered.getPathname()).toBe('/first');
  expect(screen.getByText(/WebView: .*\/first$/)).toBeTruthy();
  expect(await home.navigationPushV1({ path: '/stale', operationId: 'stale-1' })).toEqual({
    ok: false,
    error: { code: 'PERMISSION_DENIED' },
  });
  const first = mockWebView.delegate!;
  await act(async () => {
    expect(await first.navigationReplaceV1({ path: '/second', operationId: 'replace-1' })).toEqual(
      success({ handled: true }),
    );
  });
  expect(rendered.getPathname()).toBe('/second');
  expect(screen.getByText(/WebView: .*\/second$/)).toBeTruthy();
  expect(
    await mockWebView.delegate!.navigationPushV1({ path: '//evil.test', operationId: 'bad-1' }),
  ).toEqual({
    ok: false,
    error: { code: 'INVALID_REQUEST' },
  });
  expect(rendered.getPathname()).toBe('/second');
  await act(async () => {
    expect(await mockWebView.delegate!.navigationBackV1()).toEqual(success({ handled: true }));
  });
  expect(rendered.getPathname()).toBe('/');
  expect(router.canGoBack()).toBe(false);
});

it.each(['web close', 'native Back'])(
  '%s leaves the next share for the previous screen',
  async (action) => {
    sharing.payloads = [{ shareType: 'url', value: 'https://example.com/first' }];
    const rendered = await renderRouter(routes);
    const home = mockWebView.delegate!;
    await act(async () => {
      expect(
        await home.navigationPushV1({ path: '/products/shared', operationId: 'share-open' }),
      ).toEqual(success({ handled: true }));
    });
    expect(rendered.getPathname()).toBe('/products/shared');
    const save = mockWebView.delegate!;
    sharing.payloads = [{ shareType: 'url', value: 'https://example.com/second' }];
    await act(() => {
      DeviceEventEmitter.emit('appStateDidChange', { app_state: 'active' });
    });
    const first = success({ id: 'share-1', url: 'https://example.com/first' });
    expect(await save.shareReadV1()).toEqual(first);
    if (action === 'web close') {
      expect(await save.shareDismissV1({ id: 'share-1' })).toEqual(success({ done: true }));
      expect(await save.shareReadV1()).toEqual(first);
      await save.shareDismissV1({ id: 'share-2' });
    }
    await act(async () => {
      expect(await save.navigationBackV1()).toEqual(success({ handled: true }));
    });
    expect(rendered.getPathname()).toBe('/');
    expect(await home.shareReadV1()).toEqual(
      success({ id: 'share-2', url: 'https://example.com/second' }),
    );
  },
);

it('returns through the in-app registration history without consuming a queued share', async () => {
  sharing.payloads = [{ shareType: 'url', value: 'https://example.com/shared' }];
  const rendered = await renderRouter(routes);
  const home = mockWebView.delegate!;
  await act(async () => {
    expect(await home.navigationPushV1({ path: '/products/new', operationId: 'register' })).toEqual(
      success({ handled: true }),
    );
  });
  const registration = mockWebView.delegate!;
  expect(rendered.getPathname()).toBe('/products/new');
  await act(async () => {
    await registration.navigationSetWebHistoryV1({ depth: 1 });
    expect(await registration.navigationBackV1()).toEqual(success({ handled: true }));
  });
  expect(rendered.getPathname()).toBe('/products/new');
  await act(async () => {
    await registration.navigationSetWebHistoryV1({ depth: 0 });
    expect(await registration.navigationBackV1()).toEqual(success({ handled: true }));
  });
  expect(rendered.getPathname()).toBe('/');
  expect(await home.shareReadV1()).toEqual(
    success({ id: 'share-1', url: 'https://example.com/shared' }),
  );
});

it('returns home when registration is the first native screen', async () => {
  const rendered = await renderRouter(routes, {
    initialUrl: '/products/new?step=details',
  });
  expect(rendered.getPathname()).toBe('/products/new');
  expect(rendered.getSearchParams()).toEqual({ step: 'details' });
  await act(async () => {
    expect(await mockWebView.delegate!.navigationBackV1()).toEqual(success({ handled: true }));
  });
  expect(rendered.getPathname()).toBe('/');
});

const sheet = {
  title: '작업 선택',
  operationId: 'first',
  actions: [{ id: 'save', label: '저장' }],
};

it('opens a native sheet through the production delegate and ignores an obsolete dismiss event', async () => {
  await renderRouter(routes);
  const page = mockWebView.delegate!;
  let first!: ReturnType<typeof page.sheetActionsV1>;
  await act(async () => {
    first = page.sheetActionsV1(sheet);
  });
  expect(screen.getByRole('header', { name: '작업 선택' })).toBeTruthy();
  const oldDismiss = mockSheet.onDismiss!;
  await fireEvent.press(screen.getByRole('button', { name: '저장' }));
  await expect(first).resolves.toEqual(success({ status: 'selected', actionId: 'save' }));

  let second!: typeof first;
  await act(async () => {
    second = page.sheetActionsV1({ ...sheet, operationId: 'second' });
  });
  await act(() => oldDismiss());
  expect(screen.getByRole('header', { name: '작업 선택' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: '취소' }));
  await expect(second).resolves.toEqual(success({ status: 'cancelled' }));
  expect(screen.queryByRole('header', { name: '작업 선택' })).toBeNull();
});

it.each(['sheet dismiss', 'bridge back', 'route blur'] as const)(
  'cancels the native sheet on %s',
  async (mode) => {
    const rendered = await renderRouter(routes);
    await act(() => router.push('/design-system'));
    const page = mockWebView.delegate!;
    let result!: ReturnType<typeof page.sheetActionsV1>;
    await act(async () => {
      result = page.sheetActionsV1(sheet);
    });
    if (mode === 'sheet dismiss') {
      await act(() => mockSheet.onDismiss?.());
    } else if (mode === 'bridge back') {
      await act(async () => {
        expect(await page.navigationBackV1()).toEqual(success({ handled: true }));
      });
      expect(rendered.getPathname()).toBe('/design-system');
    } else {
      await act(() => router.push('/other'));
      expect(rendered.getPathname()).toBe('/other');
    }
    await expect(result).resolves.toEqual(success({ status: 'cancelled' }));
    expect(screen.queryByText('작업 선택')).toBeNull();
  },
);

it('rejects an encoded external-looking deep link without opening a WebView or external app', async () => {
  const open = vi.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  try {
    await renderRouter(routes, { initialUrl: '/%2F%2Fevil.test' });
    expect(screen.getByText('잘못된 화면 주소예요.')).toBeTruthy();
    expect(screen.queryByText(/^WebView:/)).toBeNull();
    expect(open).not.toHaveBeenCalled();
  } finally {
    open.mockRestore();
  }
});
