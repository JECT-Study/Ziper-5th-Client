// @vitest-environment happy-dom
import { createMemoryHistory } from '@tanstack/react-router';
import { getGetMyProfileQueryKey, getGetMyProfileQueryOptions } from '@ziper/api';
import { startSession } from '@ziper/api/http';
import { getGetMyProfileMockHandler, getGetMyProfileResponseMock } from '@ziper/api/msw';
import { afterEach, expect, it, vi } from 'vitest';
import { deferred } from '../../../../../packages/bridge/test/deferred';
import { getRouter } from '../../router';
import { myProfileOptions } from './profile';
import { server } from '../../test/server';

afterEach(() => startSession(null));

async function enter(path: string) {
  const router = getRouter();
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  return router.options.context.queryClient;
}

it('prefetches the profile on authenticated entry and reuses it on My', async () => {
  startSession('token');
  const response = getGetMyProfileResponseMock();
  const pending = deferred<typeof response>();
  const profile = vi.fn(() => pending.promise);
  server.use(getGetMyProfileMockHandler(profile));
  const client = await enter('/');
  const options = getGetMyProfileQueryOptions(myProfileOptions);
  expect(client.isFetching({ queryKey: options.queryKey })).toBe(1);
  pending.resolve(response);
  await client.fetchQuery(options);
  await client.fetchQuery(options);
  expect(profile).toHaveBeenCalledOnce();
});

it('skips profile prefetch when authentication fails', async () => {
  startSession(null);
  const client = await enter('/');
  expect(client.getQueryState(getGetMyProfileQueryKey())).toBeUndefined();
});

it.each(['/products/new', '/products/shared'])('skips the profile in %s', async (path) => {
  startSession('token');
  const client = await enter(path);
  expect(client.getQueryState(getGetMyProfileQueryKey())).toBeUndefined();
});
