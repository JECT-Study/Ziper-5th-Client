import type { QueryClient } from '@tanstack/react-query';
import { getGetMyProfileQueryOptions } from '@ziper/api';

export const myProfileOptions = { query: { staleTime: 5 * 60 * 1000 } };

export function prefetchMyProfile(queryClient: QueryClient) {
  const profile = getGetMyProfileQueryOptions(myProfileOptions);
  if (queryClient.getQueryState(profile.queryKey)) return;
  void queryClient.prefetchQuery({ ...profile, retry: false });
}
