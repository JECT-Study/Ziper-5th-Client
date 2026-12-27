// @vitest-environment happy-dom
import {
  getApplyRediscoveryActionMockHandler,
  getGetRediscoveryCardsMockHandler,
  getGetRediscoveryReportMockHandler,
} from '@ziper/api/msw';
import type { QueryClient } from '@tanstack/react-query';
import { startSession } from '@ziper/api/http';
import type { RediscoveryCardResponse } from '@ziper/api/schemas';
import { HttpResponse, http } from 'msw';
import { act } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { showToast } from '../../components';
import { server } from '../../test/server';
import { button, click, render } from '../../test/dom';
import { createTestQueryClient } from '../../test/query';
import { RediscoveryScreen } from './rediscovery-screen';
import { GUIDE_HIDDEN } from './swipe-guide';

const selectTab = vi.hoisted(() => vi.fn());
const trackView = vi.hoisted(() => vi.fn());
const trackSwipe = vi.hoisted(() => vi.fn());
vi.mock('../../shared/analytics', () => ({
  trackRediscoveryView: trackView,
  trackRediscoverySwipe: trackSwipe,
}));
vi.mock('../../shared/use-tab-navigation', () => ({ useTabNavigation: () => selectTab }));
const platform = vi.hoisted(() => ({ navigation: { push: vi.fn() }, holdBack: vi.fn() }));
vi.mock('../../bridge/provider', () => ({
  usePlatform: () => ({ status: 'ready', platform }),
}));
vi.mock('../../components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../components')>()),
  showToast: vi.fn(),
}));

const card = (cardId: number, productTitle: string, price: number, savedBoardCount = 1) =>
  ({
    cardId,
    productTitle,
    price,
    shop: '무신사',
    memo: null,
    imageUrl: null,
    imageFileUrl: null,
    fallbackIcon: 'TOP',
    imageStatus: 'NONE',
    link: { status: 'AVAILABLE' },
    tags: [],
    savedBoardCount,
    daysElapsed: 14,
    rediscoveryStage: 0,
  }) satisfies RediscoveryCardResponse;

const cards = [card(1, '니트 가디건', 39_000, 2), card(2, '롱 스커트', 27_500)];
let actions: { cardId: string; action: string }[];
let reports: unknown[];
// 응답을 늦출 때만 바꾼다.
let reply: Promise<void> | undefined;

beforeEach(() => {
  startSession('token');
  vi.clearAllMocks();
  localStorage.clear();
  localStorage.setItem(GUIDE_HIDDEN, '1');
  actions = [];
  reports = [];
  reply = undefined;
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true });
  server.use(
    getGetRediscoveryCardsMockHandler({ totalCount: cards.length, cards }),
    getApplyRediscoveryActionMockHandler(async ({ request, params }) => {
      await reply;
      const { action } = await request.json();
      actions.push({ cardId: params.cardId, action });
      return { cardId: Number(params.cardId), action, affectedBoardCount: 1 };
    }),
    getGetRediscoveryReportMockHandler(async ({ request }) => {
      const body = await request.json();
      reports.push(body);
      return {
        keepCount: 0,
        purchaseCount: 0,
        deleteCount: 1,
        deleteTotalPrice: 39_000,
        totalProcessedCount: 2,
      };
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  startSession(null);
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const text = () => document.body.textContent ?? '';
const status = () => document.querySelector('[role="status"]')?.textContent;
const progress = () =>
  document.querySelector('[class*="topCard"] [role="img"]')?.getAttribute('aria-label');
const reject = () =>
  server.use(
    http.post('*/api/v1/rediscovery/cards/:cardId/actions', () =>
      HttpResponse.json(
        { code: 'ALREADY_PROCESSED', detail: '이미 정리된 상품이에요' },
        { status: 409 },
      ),
    ),
  );

function holdReply() {
  let release = () => {};
  reply = new Promise((resolve) => (release = resolve));
  return release;
}
const point = (type: string, clientX: number) =>
  act(async () => {
    const target = document.querySelector<HTMLElement>('[class*="topCard"]')!;
    target.setPointerCapture = () => {};
    const init = { bubbles: true, isPrimary: true, button: 0, pointerId: 1, clientX };
    target.dispatchEvent(new PointerEvent(type, init));
  });

async function open(client?: QueryClient) {
  await render(<RediscoveryScreen />, client);
  await vi.waitFor(() => expect(text()).toContain('니트 가디건'));
}

it('reuses an empty result for five seconds from the response', async () => {
  const start = Date.now();
  const now = vi.spyOn(Date, 'now').mockReturnValue(start);
  const client = createTestQueryClient();
  server.use(getGetRediscoveryCardsMockHandler({ totalCount: 0, cards: [] }, { once: true }));
  await render(<RediscoveryScreen />, client);
  await vi.waitFor(() => expect(text()).toContain('상품이 없어요'));

  now.mockReturnValue(start + 4_999);
  await render(<RediscoveryScreen />, client);
  expect(text()).toContain('상품이 없어요');
  expect(client.isFetching()).toBe(0);

  now.mockReturnValue(start + 5_000);
  await open(client);
});

it('waits for a pending decision before starting another session', async () => {
  const client = createTestQueryClient();
  const release = holdReply();
  await open(client);
  await click('유지');
  expect(progress()).toBe('2개 중 2번째');
  await render(<RediscoveryScreen />, client);
  expect(progress()).toBeUndefined();
  expect(client.isFetching()).toBe(0);

  server.use(getGetRediscoveryCardsMockHandler({ totalCount: 1, cards: cards.slice(1) }));
  release();
  await vi.waitFor(() => expect(progress()).toBe('1개 중 1번째'));
  expect(text()).not.toContain('니트 가디건');
  expect(trackView.mock.calls).toEqual([[2], [1]]);
});

it.each([
  ['삭제', 'DELETE', '상품을 휴지통으로 옮겼어요', '상품을 다시 보드에 담았어요'],
  ['유지', 'KEEP', '상품을 다시 보드에 담았어요', ''],
])('sends %s only after the undo window closes', async (label, action, notice, undone) => {
  await open();
  await click(label);
  expect(status()).toBe(`${notice}되돌리기`);
  expect(progress()).toBe('2개 중 2번째');
  await click(`${notice}되돌리기`);
  expect(status()).toBe(undone);
  expect(progress()).toBe('2개 중 1번째');
  await wait(1_200);
  expect(status()).toBe('');
  await wait(2_800);
  expect(actions).toEqual([]);
  await click(label);
  await wait(2_900);
  expect(actions).toEqual([]);
  await wait(200);
  await vi.waitFor(() => expect(actions).toEqual([{ cardId: '1', action }]));
});

it('tracks one view and only the actions that were not undone', async () => {
  await open();
  await click('삭제');
  await click('상품을 휴지통으로 옮겼어요되돌리기');
  expect(trackSwipe).not.toHaveBeenCalled();
  await click('유지');
  await click('삭제');
  expect(trackView.mock.calls).toEqual([[2]]);
  expect(trackSwipe.mock.calls).toEqual([['KEEP'], ['DELETE']]);
});

it('sends a keep and the delete waiting before it right away', async () => {
  await open();
  await click('삭제');
  await click('유지');
  expect(text()).not.toContain('되돌리기');
  await vi.waitFor(() =>
    expect(actions).toEqual([
      { cardId: '1', action: 'DELETE' },
      { cardId: '2', action: 'KEEP' },
    ]),
  );
});

it.each([
  [-150, [{ cardId: '1', action: 'DELETE' }]],
  [150, [{ cardId: '1', action: 'KEEP' }]],
  [-30, []],
])('decides by the swipe direction and distance: %ipx', async (distance, expected) => {
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(343);
  await open();
  await point('pointerdown', 200);
  await point('pointermove', 200 + distance);
  await point('pointerup', 200 + distance);
  expect(progress()).toBe(`2개 중 ${expected.length + 1}번째`);
  await wait(3_100);
  await vi.waitFor(() => expect(actions).toEqual(expected));
});

it('does not decide the next card with a drag started on the previous one', async () => {
  server.use(
    getGetRediscoveryCardsMockHandler({ totalCount: 3, cards: [...cards, card(3, '코트', 1_000)] }),
  );
  await open();
  await point('pointerdown', 200);
  await click('유지');
  await point('pointermove', 20);
  await point('pointerup', 20);
  expect(progress()).toBe('3개 중 2번째');
});

it('sends the waiting decision when the app goes to the background', async () => {
  await open();
  await click('삭제');
  await act(async () => window.dispatchEvent(new Event('pagehide')));
  await vi.waitFor(() => expect(actions).toEqual([{ cardId: '1', action: 'DELETE' }]));
});

it('moves on right after a purchase and reports it with the rest', async () => {
  const release = holdReply();
  await open();
  await click('구매 완료');
  expect(progress()).toBe('2개 중 2번째');
  await click('유지');
  release();
  await vi.waitFor(() =>
    expect(reports).toEqual([
      {
        items: [
          { cardId: 1, action: 'PURCHASE' },
          { cardId: 2, action: 'KEEP' },
        ],
      },
    ]),
  );
  expect(text()).toContain('2개 처리구매 1유지 1삭제 0');
  expect(text()).not.toContain('휴지통');
});

it.each(['삭제', '구매 완료'])('sends the last card right away: %s', async (label) => {
  await open();
  await click('유지');
  await click(label);
  expect(text()).not.toContain('되돌리기');
  await vi.waitFor(() => expect(actions).toHaveLength(2));
});

it.each(['삭제', '구매 완료'])('handles a card once when %s is pressed twice', async (label) => {
  await open();
  await act(async () => {
    button(label).click();
    button(label).click();
  });
  await wait(3_100);
  await vi.waitFor(() => expect(actions).toHaveLength(1));
});

it('leaves a rejected purchase out of the result', async () => {
  reject();
  await open();
  await click('구매 완료');
  await vi.waitFor(() => expect(progress()).toBe('2개 중 2번째'));
  expect(showToast).toHaveBeenCalledWith('이미 정리된 상품이에요');
  await click('구매 완료');
  await vi.waitFor(() => expect(text()).toContain('0개 처리'));
});

it('reports the session once every decision has been sent', async () => {
  await open();
  await click('삭제');
  await click('유지');
  expect(text()).toContain('오늘의 위시 정리를 마쳤어요');
  expect(text()).toContain('2개 처리구매 0유지 1삭제 1');
  expect(text()).toContain('39,000원');
  expect(text()).toContain('30일 동안 복구할 수 있어요.');
  await vi.waitFor(() => expect(reports).toHaveLength(1));
  await click('홈으로');
  expect(selectTab).toHaveBeenCalledWith('home');
});

it('leaves a decision the server rejected out of the report', async () => {
  reject();
  await open();
  await click('삭제');
  await click('유지');
  await wait(3_000);
  await vi.waitFor(() => expect(showToast).toHaveBeenCalledWith('이미 정리된 상품이에요'));
  expect(reports).toEqual([]);
});

it('keeps a decision in the result without resending it when the reply is lost', async () => {
  const attempts = vi.fn();
  server.use(
    http.post('*/api/v1/rediscovery/cards/:cardId/actions', () => {
      attempts();
      return new HttpResponse(null, { status: 500 });
    }),
  );
  await open();
  await click('구매 완료');
  await click('구매 완료');
  await vi.waitFor(() =>
    expect(reports).toEqual([
      {
        items: [
          { cardId: 1, action: 'PURCHASE' },
          { cardId: 2, action: 'PURCHASE' },
        ],
      },
    ]),
  );
  expect(attempts).toHaveBeenCalledTimes(2);
  expect(showToast).toHaveBeenCalledWith('처리 결과를 확인하지 못했어요. 보드에서 확인해 주세요.');
});

it('shows the guide every time and passes the first touch through', async () => {
  localStorage.removeItem(GUIDE_HIDDEN);
  await open();
  expect(text()).toContain('왼쪽으로 밀면 삭제');
  await act(async () => document.dispatchEvent(new Event('pointerdown')));
  expect(text()).not.toContain('왼쪽으로 밀면 삭제');
  expect(localStorage.getItem(GUIDE_HIDDEN)).toBeNull();
});

it('closes the guide for good after opting out of it', async () => {
  localStorage.removeItem(GUIDE_HIDDEN);
  await open();
  const checkbox = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  await act(async () => {
    checkbox.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  });
  expect(localStorage.getItem(GUIDE_HIDDEN)).toBeNull();
  await act(async () => checkbox.click());
  expect(localStorage.getItem(GUIDE_HIDDEN)).toBe('1');
  await vi.waitFor(() => expect(text()).not.toContain('다시 보지 않기'));
});

it('keeps a card swipe from closing the screen on iOS', async () => {
  await open();
  const touch = new Event('touchstart', { bubbles: true, cancelable: true });
  document.querySelector('[class*="topCard"]')!.dispatchEvent(touch);
  expect(touch.defaultPrevented).toBe(true);
  await point('pointerdown', 200);
  expect(platform.holdBack).not.toHaveBeenCalled();
});

it('holds the Android back gesture until a touch starts outside the card', async () => {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Android');
  await open();
  await point('pointerdown', 5);
  await point('pointercancel', 20);
  expect(platform.holdBack.mock.lastCall).toEqual([true]);
  button('유지')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
  expect(platform.holdBack.mock.lastCall).toEqual([false]);
  await point('pointerdown', 200);
  await point('pointerup', 200);
  expect(platform.holdBack.mock.lastCall).toEqual([false]);
});

it('shows the empty state when nothing is due', async () => {
  server.use(getGetRediscoveryCardsMockHandler({ totalCount: 0, cards: [] }));
  await render(<RediscoveryScreen />);
  await vi.waitFor(() => expect(text()).toContain('상품이 없어요'));
  await click('보드 보러 가기');
  expect(selectTab).toHaveBeenCalledWith('board');
});
