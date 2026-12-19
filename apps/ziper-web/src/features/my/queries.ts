import { getGetMyProfileQueryOptions } from '@ziper/api';

export const myProfileQuery = getGetMyProfileQueryOptions({
  query: {
    staleTime: 5 * 60 * 1000,
    select: ({ data }) => data,
  },
});
