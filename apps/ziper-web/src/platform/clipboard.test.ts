// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from 'vitest';
import { webClipboard } from './clipboard';

afterEach(() => vi.unstubAllGlobals());

const iPhone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X)';
const android = 'Mozilla/5.0 (Linux; Android 17; wv)';

it.each([
  ['Android app', android, true, false],
  ['Android browser', android, false, true],
  ['iOS app', iPhone, true, true],
])('decides whether the %s can read by itself', (_, userAgent, app, expected) => {
  vi.stubGlobal('navigator', { userAgent, clipboard: { readText: async () => '' } });
  if (app) vi.stubGlobal('ReactNativeWebView', {});
  expect(webClipboard.available()).toBe(expected);
});
it('keeps only the link', async () => {
  const readText = async () => '니트 https://shop.example/item 추천';
  vi.stubGlobal('navigator', { userAgent: iPhone, clipboard: { readText } });
  await expect(webClipboard.readURL()).resolves.toBe('https://shop.example/item');
});
