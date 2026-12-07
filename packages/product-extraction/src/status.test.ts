// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { readProductStatusMessage } from './message';
import { productStatusScript } from './scanner/index';
import type { Shops } from './schema';

const shop = (hosts: string[], availability: string[] = []): Shops[number] => ({
  hosts,
  fields: { title: [], price: [], image: [], availability },
  imageHosts: [],
  imageStrategy: 'SERVER_MIRROR',
});
// The server's current rules.
const shops: Shops = [
  shop(['www.musinsa.com'], ['ldjson:offers.availability']),
  shop(['m.a-bly.com'], ['ldjson:offers.availability']),
  shop(
    ['zigzag.kr'],
    ['ldjson:offers.availability', 'json:__NEXT_DATA__.props.pageProps.product.sales_status'],
  ),
];
const musinsa = 'https://www.musinsa.com/products/7';
const ably = 'https://m.a-bly.com/goods/7';
const zigzag = 'https://zigzag.kr/catalog/products/7';

const meta = (property: string, content: string) =>
  `<meta property="${property}" content="${content}">`;
const json = (id: string, value: unknown) => `<script ${id}>${JSON.stringify(value)}</script>`;
const ld = (availability: string, sku = '7') =>
  json('type="application/ld+json"', { '@type': 'Product', sku, offers: { availability } });
const ldOffers = (...availability: string[]) =>
  json('type="application/ld+json"', {
    '@type': 'Product',
    sku: '7',
    offers: availability.map((value) => ({ '@type': 'Offer', availability: value })),
  });
const nextData = (value: unknown) => json('id="__NEXT_DATA__"', value);
const musinsaDetail = (goodsSaleType: string) =>
  nextData({
    page: '/products/[productId]',
    query: { productId: '7' },
    props: {
      pageProps: {
        hasDetail: true,
        dehydratedState: {
          queries: [
            {
              queryKey: ['Detail', '7'],
              state: { data: { data: { goodsNo: 7, goodsNm: '지갑', goodsSaleType } } },
            },
          ],
        },
      },
    },
  });
const zigzagDetail = (sales_status: string) =>
  nextData({
    query: { catalog_product_id: '7' },
    props: {
      pageProps: {
        dehydratedState: {
          queries: [
            {
              queryKey: ['getPdpBaseInfo', '7'],
              state: { data: { product: { id: '7', name: '반지', sales_status } } },
            },
          ],
        },
      },
    },
  });
const zigzagRule = (sales_status: string) =>
  nextData({
    query: { catalog_product_id: '7' },
    props: { pageProps: { product: { id: '7', sales_status } } },
  });
const ablyDetail = (availability: string, id = '7') =>
  meta('og:url', ably) +
  meta('product:retailer_item_id', id) +
  meta('product:availability', availability);

function open(url: string, head: string, body = '') {
  const page = document.implementation.createHTMLDocument();
  page.head.innerHTML = head;
  page.body.innerHTML = body;
  const postMessage = vi.fn<(data: string) => void>();
  const location = new URL(url);
  const view = {
    get top() {
      return view;
    },
    alert: vi.fn(),
    ReactNativeWebView: { postMessage },
  };
  new Function('window', 'location', 'document', productStatusScript(shops))(view, location, page);
  const read = () => {
    const data = postMessage.mock.lastCall?.[0];
    const message = data && readProductStatusMessage(data, { origin: url, pageURL: url, shops });
    return message ? message.value : null;
  };
  return { view, location, page, postMessage, read };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it.each([
  ['server rule, on sale', musinsa, ld('https://schema.org/InStock'), 'AVAILABLE'],
  ['server rule, sold out', musinsa, ld('https://schema.org/OutOfStock'), 'SOLD_OUT'],
  ['several offers, all sold out', musinsa, ldOffers('OutOfStock', 'OutOfStock'), 'SOLD_OUT'],
  ['several offers that disagree', musinsa, ldOffers('InStock', 'OutOfStock'), null],
  ['another product’s server rule', musinsa, ld('https://schema.org/OutOfStock', '8'), null],
  ['Zigzag server rule, on sale', zigzag, zigzagRule('ON_SALE'), 'AVAILABLE'],
  ['Zigzag server rule, sold out', zigzag, zigzagRule('SOLD_OUT'), 'SOLD_OUT'],
  ['Zigzag server rule, closed', zigzag, zigzagRule('CLOSED'), null],
  [
    'conflicting server rules',
    zigzag,
    ld('https://schema.org/InStock') + zigzagRule('SOLD_OUT'),
    null,
  ],
  // Places the server rules don't name are left alone.
  ['Musinsa record', musinsa, musinsaDetail('STOP_SALE'), null],
  ['Musinsa tag', musinsa, meta('product:availability', '재고없음'), null],
  ['Zigzag record', zigzag, zigzagDetail('SOLD_OUT'), null],
  ['Ably tag', ably, ablyDetail('out of stock'), null],
  ['no information', ably, '', null],
])('reads %s', (_, url, head, status) => {
  const page = open(url, head);
  vi.advanceTimersByTime(3_000);
  expect(page.read()).toBe(status);
});

it('leaves a missing-product notice and the Ably alert to the HTTP status', () => {
  const notice = open(zigzag, '', '<p>존재하지 않는 상품입니다</p>');
  vi.advanceTimersByTime(3_000);
  expect(notice.postMessage).not.toHaveBeenCalled();
  const alert = open(ably, '');
  alert.view.alert('판매 중인 상품이 아닙니다.');
  vi.advanceTimersByTime(3_000);
  expect(alert.postMessage).not.toHaveBeenCalled();
});

it('waits for two matching samples', () => {
  const { page, postMessage, read } = open(musinsa, ld('https://schema.org/OutOfStock'));
  expect(postMessage).not.toHaveBeenCalled();
  page.head.innerHTML = ld('https://schema.org/InStock');
  vi.advanceTimersByTime(300);
  expect(postMessage).not.toHaveBeenCalled();
  vi.advanceTimersByTime(300);
  expect(read()).toBe('AVAILABLE');
});

it('ignores a security page', () => {
  const { page, postMessage } = open(musinsa, '<title>Just a moment...</title>');
  vi.advanceTimersByTime(3_000);
  page.head.innerHTML += ld('https://schema.org/InStock');
  vi.advanceTimersByTime(3_000);
  expect(postMessage).not.toHaveBeenCalled();
});

it('accepts a status only from the requested product page', () => {
  const data = JSON.stringify({ url: ably, status: 'SOLD_OUT' });
  const read = (context: object, message = data) =>
    readProductStatusMessage(message, { origin: ably, pageURL: ably, shops, ...context });
  expect(read({})).toMatchObject({ value: 'SOLD_OUT', complete: true });
  expect(read({ origin: 'https://evil.example' })).toBeNull();
  expect(read({ requestedURL: 'https://m.a-bly.com/goods/8' })).toBeNull();
  expect(read({}, JSON.stringify({ url: ably, status: 'UNKNOWN' }))).toBeNull();
});
