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
import { loadCompletedToday, useCompletedToday } from './completed-today';
import { RediscoveryScreen } from './rediscovery-screen';
import { loadGuideSeen, saveGuideSeen } from './swipe-guide';

const selectTab = vi.hoisted(() => vi.fn());
const navigate = vi.hoisted(() => vi.fn());
const trackView = vi.hoisted(() => vi.fn());
const trackSwipe = vi.hoisted(() => vi.fn());
vi.mock('../../shared/analytics', () => ({
  trackRediscoveryView: trackView,
  trackRediscoverySwipe: trackSwipe,
}));
vi.mock('@tanstack/react-router', () => ({ useNavigate: () => navigate }));
vi.mock('../../shared/use-tab-navigation', () => ({ useTabNavigation: () => selectTab }));
vi.mock('../../bridge/provider', () => ({
  usePlatform: () => ({ status: 'ready', platform: { navigation: { push: vi.fn() } } }),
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
  saveGuideSeen();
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

const signIn = (sub: number) => startSession(`a.${btoa(JSON.stringify({ sub }))}.c`);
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

function Completed() {
  return <p>완료 {useCompletedToday() ?? '없음'}</p>;
}

async function open(client?: QueryClient) {
  await render(<RediscoveryScreen />, client);
  await vi.waitFor(() => expect(text()).toContain('니트 가디건'));
}

it('reuses an empty result for five seconds from the response', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const client = createTestQueryClient();
  const load = vi.fn(() => ({ totalCount: 0, cards: [] }));
  server.use(getGetRediscoveryCardsMockHandler(load));
  await render(<RediscoveryScreen />, client);
  await vi.waitFor(() => expect(text()).toContain('상품이 없어요'));

  vi.setSystemTime(Date.now() + 4_000);
  await render(<RediscoveryScreen />, client);
  expect(text()).toContain('상품이 없어요');
  expect(load).toHaveBeenCalledTimes(1);

  vi.setSystemTime(Date.now() + 1_001);
  server.use(getGetRediscoveryCardsMockHandler({ totalCount: cards.length, cards }));
  await open(client);
});

it('waits for a pending decision before starting another session', async () => {
  const client = createTestQueryClient();
  const release = holdReply();
  await open(client);
  await click('유지');
  expect(progress()).toBe('2개 중 2번째');
  const load = vi.fn(() => ({ totalCount: 1, cards: cards.slice(1) }));
  server.use(getGetRediscoveryCardsMockHandler(load));
  await render(<RediscoveryScreen />, client);
  expect(progress()).toBeUndefined();
  expect(load).not.toHaveBeenCalled();
  release();
  await vi.waitFor(() => expect(progress()).toBe('1개 중 1번째'));
  expect(text()).not.toContain('니트 가디건');
  expect(trackView.mock.calls).toEqual([[2], [1]]);
});

it('sends a delete only after the undo window closes', async () => {
  await open();
  await click('삭제');
  expect(text()).toContain('2개 보드에서 삭제했어요');
  expect(progress()).toBe('2개 중 2번째');
  await click('되돌리기');
  expect(progress()).toBe('2개 중 1번째');
  await wait(4_000);
  expect(actions).toEqual([]);
  await click('삭제');
  await wait(2_900);
  expect(actions).toEqual([]);
  await wait(200);
  await vi.waitFor(() => expect(actions).toEqual([{ cardId: '1', action: 'DELETE' }]));
});

it('tracks one view and only the actions that were not undone', async () => {
  await open();
  await click('삭제');
  await click('되돌리기');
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

it('opens the purchased list and resumes from the next card an hour later', async () => {
  const client = createTestQueryClient();
  await open(client);
  await click('삭제');
  await click('구매 완료');
  await vi.waitFor(() =>
    expect(navigate).toHaveBeenCalledWith(
      expect.objectContaining({ to: '/boards/purchased', state: { fromRediscovery: true } }),
    ),
  );
  await render(<p>구매 완료 목록</p>, client);
  await wait(3_600_000);
  await render(<RediscoveryScreen />, client);
  expect(text()).toContain('2개 처리 · 구매 1 / 유지 0 / 삭제 1');
  await vi.waitFor(() =>
    expect(reports).toEqual([
      {
        items: [
          { cardId: 1, action: 'DELETE' },
          { cardId: 2, action: 'PURCHASE' },
        ],
      },
    ]),
  );
});

it('records completion when leaving before the last decision is sent', async () => {
  const release = holdReply();
  const client = createTestQueryClient();
  await open(client);
  await click('유지');
  await click('삭제');
  await render(<Completed />, client);
  expect(text()).toBe('완료 없음');
  release();
  await vi.waitFor(() => expect(text()).toBe('완료 2'));
});

it('does not record completion for another account', async () => {
  signIn(1);
  const release = holdReply();
  await open();
  await click('유지');
  await click('유지');
  signIn(2);
  release();
  await vi.waitFor(() => expect(actions).toHaveLength(2));
  await wait(100);
  expect(loadCompletedToday()).toBeNull();
});

it.each(['삭제', '구매 완료'])('sends and records the last card right away: %s', async (label) => {
  await open();
  await click('유지');
  await click(label);
  expect(text()).not.toContain('되돌리기');
  await vi.waitFor(() => expect(loadCompletedToday()).toBe(2));
});

it('starts over on another day', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 10, 1, 9) });
  const client = createTestQueryClient();
  await open(client);
  await click('구매 완료');
  await vi.waitFor(() => expect(navigate).toHaveBeenCalled());
  await render(<p>구매 완료 목록</p>, client);
  vi.setSystemTime(new Date(2026, 10, 2, 9));
  await render(<RediscoveryScreen />, client);
  await vi.waitFor(() => expect(progress()).toBe('2개 중 1번째'));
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

it('stays on the session when a purchase is rejected', async () => {
  reject();
  await open();
  await click('구매 완료');
  await vi.waitFor(() => expect(progress()).toBe('2개 중 2번째'));
  expect(showToast).toHaveBeenCalledWith('이미 정리된 상품이에요');
  expect(navigate).not.toHaveBeenCalled();
});

it('reports the session once every decision has been sent', async () => {
  await open();
  await click('삭제');
  await click('유지');
  expect(text()).toContain('오늘의 위시 정리를 마쳤어요');
  expect(text()).toContain('2개 처리 · 구매 0 / 유지 1 / 삭제 1');
  expect(text()).toContain('정리한 위시 금액 39,000원');
  await vi.waitFor(() => expect(reports).toHaveLength(1));
  expect(loadCompletedToday()).toBe(2);
  signIn(9);
  expect(loadCompletedToday()).toBeNull();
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

it('shows the guide once and passes the first touch through', async () => {
  localStorage.clear();
  await open();
  expect(text()).toContain('아래 버튼을 눌러서 선택할 수도 있어요.');
  await act(async () => document.dispatchEvent(new Event('pointerdown')));
  expect(text()).not.toContain('아래 버튼을 눌러서 선택할 수도 있어요.');
  expect(loadGuideSeen()).toBe(true);
});

it('shows the empty state when nothing is due', async () => {
  server.use(getGetRediscoveryCardsMockHandler({ totalCount: 0, cards: [] }));
  await render(<RediscoveryScreen />);
  await vi.waitFor(() => expect(text()).toContain('상품이 없어요'));
  await click('보드 보러 가기');
  expect(selectTab).toHaveBeenCalledWith('board');
});
