import { z } from 'zod';
import { isProductExtractionURL, isShareURL } from '@ziper/product-extraction/link';
import {
  productExtractionRules,
  productMetadata,
  productStatus,
} from '@ziper/product-extraction/schema';

export const providers = ['naver', 'kakao', 'apple'] as const;

export type Provider = (typeof providers)[number];

export const capability = {
  login: (provider: Provider) => `auth.${provider}.v1`,
  browser: 'auth.browser.v1',
  restore: 'auth.session.restore.v1',
  adopt: 'auth.session.adopt.v1',
  logout: 'auth.logout.v1',
  push: 'navigation.push.v1',
  replace: 'navigation.replace.v1',
  back: 'navigation.back.v1',
  history: 'navigation.history.v1',
  sheet: 'sheet.actions.v1',
  incomingShare: 'share.incoming.v1',
  external: 'external.open.v1',
  clipboard: 'clipboard.url.v1',
  productExtraction: 'product.extract.v1',
  productStatus: 'product.status.v1',
  ready: 'app.ready.v1',
} as const;

export function isInternalPath(path: unknown): path is string {
  if (
    typeof path !== 'string' ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\')
  )
    return false;
  if ([...path].some((char) => char.charCodeAt(0) <= 32 || char.charCodeAt(0) === 127))
    return false;
  try {
    return new URL(path, 'https://internal.invalid').origin === 'https://internal.invalid';
  } catch {
    return false;
  }
}

export const pathSchema = z
  .string()
  .max(4096)
  .refine(isInternalPath, 'Expected a service-relative path');

const idSchema = z.string().min(1).max(128);

export const errorSchema = z.object({
  code: z.enum(['UNSUPPORTED', 'PERMISSION_DENIED', 'AUTH_FAILED', 'INVALID_REQUEST', 'INTERNAL']),
  message: z.string().max(300).optional(),
});

export type NativeErrorCode = z.infer<typeof errorSchema>['code'];

export type Result<T> =
  | { ok: true; value: T }
  | { ok: false; error: { code: NativeErrorCode; message?: string } };

export const resultSchema = <S extends z.ZodType>(value: S) =>
  z.discriminatedUnion('ok', [
    z.object({ ok: z.literal(true), value }),
    z.object({ ok: z.literal(false), error: errorSchema }),
  ]);

export const infoSchema = z.object({
  protocolVersion: z.literal(1),
  appVersion: z.string().min(1).max(100),
  platform: z.enum(['ios', 'android']),
  methods: z.array(z.string().max(100)).max(100),
  capabilities: z.array(z.string().max(100)).max(100),
});

export type BridgeInfo = z.infer<typeof infoSchema>;

export const profileSchema = z.object({
  id: idSchema,
  displayName: z.string().max(100).nullable(),
  avatarUrl: z.url().max(2048).nullable().optional(),
});

export const sessionSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('signedIn'), profile: profileSchema }),
  z.object({ status: z.literal('signupRequired'), profile: profileSchema.nullable() }),
]);

export type Session = z.infer<typeof sessionSchema>;

export const loginSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('completed'), handoffCode: z.string().min(1).max(2048) }),
  z.object({ status: z.literal('cancelled') }),
]);

export type LoginResult = z.infer<typeof loginSchema>;

export const sheetInputSchema = z
  .object({
    title: z.string().max(200),
    operationId: idSchema,
    actions: z
      .array(
        z
          .object({
            id: idSchema,
            label: z.string().min(1).max(100),
            destructive: z.boolean().optional(),
          })
          .strict(),
      )
      .min(1)
      .max(20),
  })
  .strict()
  .refine(
    (input) => new Set(input.actions.map((action) => action.id)).size === input.actions.length,
    'Duplicate action ids',
  );

export type SheetInput = z.infer<typeof sheetInputSchema>;

export const sheetResultSchema = z.discriminatedUnion('status', [
  z.object({ status: z.literal('selected'), actionId: idSchema }),
  z.object({ status: z.literal('cancelled') }),
]);

export type SheetResult = z.infer<typeof sheetResultSchema>;

const authInput = z.object({ provider: z.enum(providers), transactionId: idSchema }).strict();

const restoreInput = z.object({ transactionId: idSchema }).strict();

const restoreOutput = z.object({ handoffCode: z.string().min(1).max(2048).nullable() });

const navigateInput = z.object({ path: pathSchema, operationId: idSchema }).strict();

const navigationOutput = z.object({ handled: z.boolean() });

const historyInput = z.object({ depth: z.number().int().min(0).max(10000) }).strict();

const adoptInput = z.object({ handoffCode: z.string().min(1).max(2048) }).strict();

/**
 * 웹뷰마다 메모리가 따로라, 새 화면이 열릴 때마다 Access Token 을 다시 발급받지 않도록 앱에 맡겨 둔다.
 * adopt 로 맡기고 restore 로 받는다. Refresh Token 은 맡기지 않는다(웹뷰가 같이 쓰는 HttpOnly 쿠키에 있다).
 */
export const sharedSession = {
  encode: (accessToken: string | null) => JSON.stringify({ accessToken }),
  /** 이 형식이 아니면 undefined. 로그인 직후 adopt 처럼 토큰을 싣지 않은 값이 올 수 있다. */
  decode(code: string | null): string | null | undefined {
    if (code === null) return null;
    try {
      const { accessToken } = JSON.parse(code) as { accessToken?: unknown };
      if (accessToken === null) return null;
      if (typeof accessToken === 'string' && accessToken.length > 0) return accessToken;
    } catch {
      // 아래에서 형식이 아님으로 처리한다.
    }
    return undefined;
  },
};

const done = z.object({ done: z.literal(true) });

export const incomingShareEvent = 'ziper:incoming-share';

/** 앱이 미리 켜 둔 웹뷰(standbyPath)를 새 화면에 붙인 뒤, 목적지 경로를 detail 로 보낸다. */
export const appNavigateEvent = 'ziper:app-navigate';

/** 앱이 미리 켜 두는 빈 페이지. 사이트만 켜 놓고 아무것도 그리지 않는다. */
export const standbyPath = '/app/standby';

const incomingShare = z.object({
  id: idSchema,
  url: z.string().refine(isShareURL).nullable(),
});
export type IncomingShare = z.infer<typeof incomingShare>;

export const methods = {
  getBridgeInfoV1: { input: z.undefined(), output: infoSchema },
  authLoginV1: { input: authInput, output: loginSchema },
  authOpenBrowserV1: { input: authInput, output: loginSchema },
  authGetWebSessionV1: { input: restoreInput, output: restoreOutput },
  authAdoptWebSessionV1: { input: adoptInput, output: done },
  authLogoutV1: { input: z.undefined(), output: done },
  navigationPushV1: { input: navigateInput, output: navigationOutput },
  navigationReplaceV1: { input: navigateInput, output: navigationOutput },
  navigationBackV1: { input: z.undefined(), output: navigationOutput },
  navigationSetWebHistoryV1: { input: historyInput, output: done },
  sheetActionsV1: { input: sheetInputSchema, output: sheetResultSchema },
  externalOpenV1: {
    input: z.object({ url: z.string().refine(isShareURL), operationId: idSchema }).strict(),
    output: done,
  },
  clipboardReadURLV1: {
    input: z.undefined(),
    output: z.object({ url: z.string().refine(isShareURL).nullable() }),
  },
  extractProductV1: {
    input: productExtractionRules
      .extend({
        url: z.string().refine((value) => isProductExtractionURL(value, true)),
      })
      .strict(),
    output: productMetadata.nullable(),
  },
  checkProductStatusV1: {
    input: productExtractionRules
      .extend({ url: z.string().refine((value) => isProductExtractionURL(value)) })
      .strict(),
    output: productStatus.nullable(),
  },
  shareReadV1: { input: z.undefined(), output: incomingShare.nullable() },
  shareDismissV1: { input: z.object({ id: idSchema }).strict(), output: done },
  appReadyV1: { input: z.undefined(), output: done },
};

export type Method = keyof typeof methods;

export type Input<M extends Method> = z.infer<(typeof methods)[M]['input']>;

export type Output<M extends Method> = z.infer<(typeof methods)[M]['output']>;

export const success = <T>(value: T): Result<T> => ({ ok: true, value });

export const failure = (code: NativeErrorCode): Result<never> => ({ ok: false, error: { code } });

export type BridgeErrorCode =
  | NativeErrorCode
  | 'BRIDGE_NOT_READY'
  | 'BRIDGE_CLOSED'
  | 'RESULT_UNKNOWN'
  | 'NATIVE_ERROR'
  | 'AUTH_NOT_CONFIGURED';

export class BridgeError extends Error {
  constructor(public readonly code: BridgeErrorCode) {
    super(code);
    this.name = 'BridgeError';
  }
}

export interface NativeAuthService {
  providers: readonly Provider[];
  login(input: Input<'authLoginV1'>): Promise<LoginResult>;
  openBrowser?(input: Input<'authOpenBrowserV1'>): Promise<LoginResult>;
  restore(input: Input<'authGetWebSessionV1'>): Promise<Output<'authGetWebSessionV1'>>;
  adopt(input: Input<'authAdoptWebSessionV1'>): Promise<void>;
  logout(): Promise<void>;
}

export interface SessionClient {
  createTransaction(): Promise<{ transactionId: string }>;
  exchange(input: { transactionId: string; handoffCode: string }): Promise<Session>;
  current(): Promise<Session | null>;
  nativeHandoff(): Promise<{ handoffCode: string }>;
  logout(): Promise<void>;
}

export interface WebAuthService {
  // Implement popup/redirect policy in the actual provider adapter, never in the transport.
  login(input: { provider: Provider }): Promise<Session | { status: 'cancelled' }>;
  session: SessionClient;
}

export interface WebNavigation {
  push(path: string): Promise<void>;
  replace(path: string): Promise<void>;
  back(): Promise<void>;
  depth(): number;
}

export interface WebServices {
  auth?: WebAuthService;
  openExternal?: (url: string) => Promise<void>;
  clipboard?: { available(): boolean; readURL(): Promise<string | null> };
  navigation: WebNavigation;
  sheets: {
    actions(input: SheetInput, signal?: AbortSignal): Promise<SheetResult>;
    // Changes on route exit so a delayed fallback can't open on the next page.
    getScope?(): number;
  };
}

export type RuntimeStatus = 'initializing' | 'web' | 'native' | 'unavailable' | 'closed';

export interface Runtime {
  readonly status: RuntimeStatus;
  initialize(): Promise<void>;
  supports(capability: string, method: Method): boolean;
  invoke<M extends Method>(
    method: M,
    input: Input<M>,
    options?: { signal?: AbortSignal; timeoutMs?: number },
  ): Promise<Output<M>>;
  subscribe(listener: () => void): () => void;
  dispose(): void;
}
