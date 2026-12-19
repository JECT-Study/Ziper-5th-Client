import type { QueryClient } from '@tanstack/react-query';
import { prefetchGetMyProfileQuery } from '@ziper/api';

export const myProfileOptions = { query: { staleTime: 5 * 60 * 1000 } };

export function prefetchMyProfile(queryClient: QueryClient) {
  void prefetchGetMyProfileQuery(queryClient, {
    query: { ...myProfileOptions.query, retry: false },
  });
}
