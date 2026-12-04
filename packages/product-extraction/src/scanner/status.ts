// Reads whether the product is on sale or sold out from the server rules.
// Part of the injected scanner: plain JS sharing the scope set up in ./index.ts.
export const statusSource = String.raw`
  // Values the server rules point at: schema.org availability and Zigzag sales_status.
  const statusOf = (value) => {
    if (typeof value !== 'string') return null;
    const key = value.trim().toLowerCase().replace(/^https?:\/\/schema\.org\//, '').replace(/[\s_]/g, '');
    if (/^(?:instock|onsale)$/.test(key)) return 'AVAILABLE';
    if (/^(?:outofstock|soldout)$/.test(key)) return 'SOLD_OUT';
    return null;
  };
  let lastStatus = null;
  const reportStatus = (status) => {
    // Pages hydrate in steps: trust a status only after two samples in a row.
    if (status && status === lastStatus)
      window.ReactNativeWebView?.postMessage?.(JSON.stringify({ url: location.href, status }));
    lastStatus = status;
    return false;
  };
`;
