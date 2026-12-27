// @vitest-environment happy-dom
import { act } from 'react';
import { expect, it, vi } from 'vitest';
import { render } from '../../test/dom';
import { RediscoveryBanner } from './rediscovery-banner';

it.each([
  [undefined, '14일 넘게 안 본 상품재발견 바로가기', 'rediscover'],
  [5, '14일 넘게 안 본 상품 5개재발견 바로가기', 'rediscover'],
  [0, '다시 볼 상품이 없어요상품 저장 바로가기', 'register'],
])('sends %s products to the right place', async (count, text, destination) => {
  const go = vi.fn();
  const container = await render(
    <RediscoveryBanner
      count={count}
      onOpen={() => go('rediscover')}
      onRegister={() => go('register')}
    />,
  );
  expect(container.textContent).toBe(text);
  await act(async () => container.querySelector('button')!.click());
  expect(go).toHaveBeenCalledExactlyOnceWith(destination);
});
