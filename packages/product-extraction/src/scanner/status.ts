// Reads whether the product is on sale, sold out or gone.
// Part of the injected scanner: plain JS sharing the scope set up in ./index.ts.
export const statusSource = String.raw`
  const statusOf = (value) => {
    if (typeof value !== 'string') return null;
    const key = value.trim().toLowerCase().replace(/^https?:\/\/schema\.org\//, '').replace(/[\s_]/g, '');
    if (/^(?:instock|onsale|sale|주문가능)$/.test(key)) return 'AVAILABLE';
    if (/^(?:outofstock|soldout|stopsale|재고없음)$/.test(key)) return 'SOLD_OUT';
    return null;
  };
  // Missing products answer 200, so only the shop's own notice tells them apart.
  const missingNotice = musinsaId ? '상품 정보를 찾을 수 없습니다' :
    zigzagId || ablyId ? '존재하지 않는 상품입니다' : null;
  const missing = () => missingNotice && document.readyState !== 'loading' &&
    [...document.querySelectorAll('p, div, span')].some(node => !node.children.length &&
      node.textContent.trim().replace(/\.$/, '') === missingNotice);
  const statusURL = location.href;
  const postStatus = (status, url) =>
    window.ReactNativeWebView?.postMessage?.(JSON.stringify({ url, status }));
  let lastStatus = null;
  const reportStatus = (status) => {
    // Pages hydrate in steps: trust a status only after two samples in a row.
    if (status && status === lastStatus) postStatus(status, location.href);
    lastStatus = status;
    return false;
  };
`;
