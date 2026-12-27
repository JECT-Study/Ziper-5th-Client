// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PasteLinkButton } from './paste-link-button';

const clipboard = vi.hoisted(() => ({ available: vi.fn(), readURL: vi.fn() }));
const showToast = vi.hoisted(() => vi.fn());
vi.mock('../../bridge/provider', () => ({ usePlatform: () => ({ status: 'native' }) }));
vi.mock('../../platform/clipboard', () => ({ webClipboard: clipboard }));
vi.mock('../../components', () => ({ showToast }));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  clipboard.available.mockReturnValue(true);
});
afterEach(() => {
  document.body.replaceChildren();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

async function tap() {
  const onPaste = vi.fn();
  const container = document.body.appendChild(document.createElement('div'));
  await act(async () => createRoot(container).render(<PasteLinkButton onPaste={onPaste} />));
  await act(async () => container.querySelector('button')?.click());
  return { container, onPaste };
}

it('passes the copied link', async () => {
  clipboard.readURL.mockResolvedValue('https://shop.example/item');
  const { onPaste } = await tap();
  expect(onPaste).toHaveBeenCalledExactlyOnceWith('https://shop.example/item');
});
it('explains a missing link and a denied read differently', async () => {
  clipboard.readURL.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('denied'));
  await tap();
  expect(showToast).toHaveBeenLastCalledWith('복사한 상품 링크가 없어요');
  await tap();
  expect(showToast).toHaveBeenLastCalledWith('입력창을 길게 눌러 붙여넣어 주세요');
});
it('stays hidden where the clipboard cannot be read', async () => {
  clipboard.available.mockReturnValue(false);
  const { container } = await tap();
  expect(container.querySelector('button')).toBeNull();
});
