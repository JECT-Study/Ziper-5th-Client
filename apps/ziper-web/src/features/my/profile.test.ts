// @vitest-environment happy-dom
import { createMemoryHistory } from '@tanstack/react-router';
import { getGetMyProfileQueryKey, getGetMyProfileQueryOptions } from '@ziper/api';
import { startSession } from '@ziper/api/http';
import { getGetMyProfileMockHandler, getGetMyProfileResponseMock } from '@ziper/api/msw';
import { afterEach, expect, it, vi } from 'vitest';
import { deferred } from '../../../../../packages/bridge/test/deferred';
import { getRouter } from '../../router';
import { server } from '../../test/server';
import { myProfileOptions } from './profile';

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

it.each(['/', '/products/new', '/products/shared'])(
  'prefetches the profile without blocking authenticated entry to %s',
  async (path) => {
    startSession('token');
    const response = getGetMyProfileResponseMock();
    const pending = deferred<typeof response>();
    const profile = vi.fn(() => pending.promise);
    server.use(getGetMyProfileMockHandler(profile));
    const client = await enter(path);
    const options = getGetMyProfileQueryOptions(myProfileOptions);
    expect(client.isFetching({ queryKey: options.queryKey })).toBe(1);
    const inFlight = client.query(options);
    pending.resolve(response);
    await inFlight;
    await client.query(options);
    expect(profile).toHaveBeenCalledOnce();
  },
);

it('skips profile prefetch when authentication fails', async () => {
  startSession(null);
  const client = await enter('/');
  expect(client.getQueryState(getGetMyProfileQueryKey())).toBeUndefined();
});
