// @vitest-environment happy-dom
import { createMemoryHistory } from '@tanstack/react-router';
import { startSession } from '@ziper/api/http';
import { getGetMyProfileMockHandler, getGetMyProfileResponseMock } from '@ziper/api/msw';
import { afterEach, expect, it, vi } from 'vitest';
import { deferred } from '../../../../../packages/bridge/test/deferred';
import { getRouter } from '../../router';
import { server } from '../../test/server';
import { myProfileQuery } from './queries';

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
    expect(client.isFetching({ queryKey: myProfileQuery.queryKey })).toBe(1);
    const inFlight = client.query(myProfileQuery);
    pending.resolve(response);
    await expect(inFlight).resolves.toEqual(response);
    await client.query(myProfileQuery);
    expect(profile).toHaveBeenCalledOnce();
  },
);

it('skips profile prefetch when authentication fails', async () => {
  startSession(null);
  const client = await enter('/');
  expect(client.getQueryState(myProfileQuery.queryKey)).toBeUndefined();
});
