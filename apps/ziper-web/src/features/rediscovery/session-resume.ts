import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { SessionSnapshot } from './use-rediscovery-session';

const KEY = ['rediscovery-resume'];

export function saveResume(queryClient: QueryClient, snapshot: SessionSnapshot) {
  // 보는 화면이 없는 캐시는 5분 뒤 지워지므로 그러지 않게 한다.
  queryClient.setQueryDefaults(KEY, { gcTime: Infinity });
  queryClient.setQueryData(KEY, snapshot);
}

/** 구매 완료 목록에 다녀오는 동안 둔 자리를 한 번 꺼낸다. 날이 바뀌면 새로 시작한다. */
export function useResume() {
  const queryClient = useQueryClient();
  const [resume] = useState(() => {
    const state = queryClient.getQueryState<SessionSnapshot>(KEY);
    const today = new Date().toDateString();
    return state && new Date(state.dataUpdatedAt).toDateString() === today ? state.data : undefined;
  });
  useEffect(() => queryClient.removeQueries({ queryKey: KEY }), [queryClient]);
  return resume;
}
