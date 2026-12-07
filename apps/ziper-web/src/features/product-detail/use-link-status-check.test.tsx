// @vitest-environment happy-dom
import { startSession } from '@ziper/api/http';
import { getGetExtractionRulesMockHandler, getReportLinkStatusMockHandler } from '@ziper/api/msw';
import type { ProductCardDetailResponse, ProductLinkStatusResponse } from '@ziper/api/schemas';
import { HttpResponse } from 'msw';
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { server } from '../../test/server';
import { sampleProduct } from './test-api';
import { useLinkStatusCheck, type CheckProductStatus } from './use-link-status-check';

const shops = [
  {
    hosts: ['www.musinsa.com'],
    fields: { title: [], price: [], image: [], availability: ['ldjson:offers.availability'] },
    imageHosts: [],
    imageStrategy: 'SERVER_MIRROR',
  },
];
const reports: unknown[] = [];
const saved = (): ProductLinkStatusResponse => ({
  status: 'SOLD_OUT',
  checkedAt: new Date(),
  source: 'CLIENT',
});
let reply = saved;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  localStorage.clear();
  startSession('token');
  reports.length = 0;
  reply = saved;
  server.use(
    getGetExtractionRulesMockHandler({ shops } as never),
    getReportLinkStatusMockHandler(async ({ request, params }) => {
      expect(params.cardId).toBe('1');
      reports.push(await request.json());
      return reply();
    }),
  );
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(() => root.unmount());
  vi.unstubAllGlobals();
});

async function enter(
  change: Partial<ProductCardDetailResponse> = {},
  check: CheckProductStatus | null = vi.fn(async () => 'SOLD_OUT' as const),
) {
  const onReported = vi.fn();
  let setProduct!: (product: ProductCardDetailResponse) => void;
  function Harness() {
    const [product, set] = useState<ProductCardDetailResponse>({ ...sampleProduct, ...change });
    setProduct = set;
    useLinkStatusCheck(product, check, (link) => {
      onReported(link);
      // Like the detail screen, the reported status replaces the card's link.
      set((current) => ({ ...current, link }));
    });
    return null;
  }
  await act(async () => root.render(<Harness />));
  await settle();
  return { check, onReported, setProduct };
}
const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 100)));
const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);

it('reports what the app read and hands back the saved status', async () => {
  const { check, onReported } = await enter();
  expect(check).toHaveBeenCalledExactlyOnceWith(
    { url: sampleProduct.productUrl, shops },
    expect.any(AbortSignal),
  );
  expect(reports).toEqual([{ status: 'SOLD_OUT', observedAt: expect.any(String) }]);
  expect(onReported).toHaveBeenCalledExactlyOnceWith(
    expect.objectContaining({ status: 'SOLD_OUT', source: 'CLIENT' }),
  );
});

it.each<[string, Partial<ProductCardDetailResponse>]>([
  ['checked recently', { link: { status: 'AVAILABLE', checkedAt: minutesAgo(59) } }],
  ['purchased', { status: 'PURCHASED' }],
  ['an unsupported shop', { productUrl: 'https://example.com/p/1' }],
])('does not open the shop for a product that is %s', async (_, change) => {
  const { check } = await enter(change);
  expect(check).not.toHaveBeenCalled();
  expect(reports).toEqual([]);
});

it('stops when a reload shows a recent check', async () => {
  const check = vi.fn<CheckProductStatus>(
    (_, signal) =>
      new Promise((resolve) => {
        signal.addEventListener('abort', () => resolve('REMOVED'));
      }),
  );
  const { setProduct } = await enter(
    { link: { status: 'AVAILABLE', checkedAt: minutesAgo(90) } },
    check,
  );
  expect(check).toHaveBeenCalledOnce();
  await act(async () =>
    setProduct({ ...sampleProduct, link: { status: 'AVAILABLE', checkedAt: minutesAgo(5) } }),
  );
  await settle();
  expect(check.mock.calls[0]![1].aborted).toBe(true);
  expect(reports).toEqual([]);
});

it('checks again after an hour', async () => {
  const { check } = await enter({ link: { status: 'REMOVED', checkedAt: minutesAgo(61) } });
  expect(check).toHaveBeenCalledOnce();
});

it('keeps the saved status when the page could not be read', async () => {
  const { onReported } = await enter({}, async () => null);
  expect(reports).toEqual([]);
  expect(onReported).not.toHaveBeenCalled();
});

it.each([429, 500])('stays silent when the server answers %s', async (status) => {
  reply = () => {
    throw new HttpResponse(null, { status });
  };
  const { onReported } = await enter();
  expect(reports).toHaveLength(1);
  expect(onReported).not.toHaveBeenCalled();
});

it('does not report after leaving the screen', async () => {
  let finish!: (status: 'REMOVED') => void;
  const check = vi.fn(() => new Promise<'REMOVED'>((resolve) => (finish = resolve)));
  await enter({}, check);
  await act(() => root.unmount());
  finish('REMOVED');
  await new Promise((resolve) => setTimeout(resolve, 50));
  expect(reports).toEqual([]);
  root = createRoot(document.createElement('div'));
});

it('does nothing on the web', async () => {
  await enter({}, null);
  expect(reports).toEqual([]);
});
