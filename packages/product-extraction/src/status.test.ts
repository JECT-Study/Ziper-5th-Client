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
const shops: Shops = [
  shop(['www.musinsa.com'], ['ldjson:offers.availability']),
  shop(['m.a-bly.com']),
  shop(['zigzag.kr']),
];
const musinsa = 'https://www.musinsa.com/products/7';
const ably = 'https://m.a-bly.com/goods/7';
const zigzag = 'https://zigzag.kr/catalog/products/7';

const meta = (property: string, content: string) =>
  `<meta property="${property}" content="${content}">`;
const json = (id: string, value: unknown) => `<script ${id}>${JSON.stringify(value)}</script>`;
const ld = (availability: string, sku = '7') =>
  json('type="application/ld+json"', { '@type': 'Product', sku, offers: { availability } });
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
  ['another product’s server rule', musinsa, ld('https://schema.org/OutOfStock', '8'), null],
  ['Musinsa record', musinsa, musinsaDetail('STOP_SALE'), 'SOLD_OUT'],
  ['Musinsa tag', musinsa, meta('product:availability', '재고없음'), 'SOLD_OUT'],
  [
    'conflicting sources',
    musinsa,
    ld('https://schema.org/InStock') + musinsaDetail('SOLDOUT'),
    null,
  ],
  ['unknown word', musinsa, musinsaDetail('RESERVED'), null],
  ['Zigzag on sale', zigzag, zigzagDetail('ON_SALE'), 'AVAILABLE'],
  ['Zigzag sold out', zigzag, zigzagDetail('SOLD_OUT'), 'SOLD_OUT'],
  ['Zigzag closed record alone', zigzag, zigzagDetail('CLOSED'), null],
  ['Ably on sale', ably, ablyDetail('in stock'), 'AVAILABLE'],
  ['Ably sold out', ably, ablyDetail('out of stock'), 'SOLD_OUT'],
  ['Ably tag for another product', ably, ablyDetail('out of stock', '8'), null],
  ['no information', ably, '', null],
])('reads %s', (_, url, head, status) => {
  const page = open(url, head);
  vi.advanceTimersByTime(3_000);
  expect(page.read()).toBe(status);
});

it.each([
  [musinsa, '상품 정보를 찾을 수 없습니다.'],
  [ably, '존재하지 않는 상품입니다.'],
  [zigzag, '존재하지 않는 상품입니다'],
])('reads the missing-product notice on %s', (url, notice) => {
  const gone = open(url, '', `<p>${notice}</p>`);
  vi.advanceTimersByTime(3_000);
  expect(gone.read()).toBe('REMOVED');
  // A review that mentions the phrase is not the notice.
  const quoted = open(url, '', `<p>리뷰: ${notice}</p>`);
  vi.advanceTimersByTime(3_000);
  expect(quoted.read()).toBeNull();
});

it('waits for two matching samples', () => {
  const { page, postMessage, read } = open(ably, ablyDetail('out of stock'));
  expect(postMessage).not.toHaveBeenCalled();
  page.head.innerHTML = ablyDetail('in stock');
  vi.advanceTimersByTime(300);
  expect(postMessage).not.toHaveBeenCalled();
  vi.advanceTimersByTime(300);
  expect(read()).toBe('AVAILABLE');
});

it('reports a discontinued Ably product under its own address, then stops', () => {
  const { view, location, page, postMessage, read } = open(ably, '');
  view.alert('판매 중인 상품이 아닙니다.');
  expect(read()).toBe('REMOVED');
  location.pathname = '/';
  page.head.innerHTML = ablyDetail('in stock');
  vi.advanceTimersByTime(8_000);
  expect(postMessage).toHaveBeenCalledTimes(1);
});

it('ignores a security page and a page that left the product', () => {
  const { page, location, postMessage } = open(ably, '<title>Just a moment...</title>');
  vi.advanceTimersByTime(3_000);
  page.head.innerHTML = ablyDetail('in stock');
  location.pathname = '/';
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
