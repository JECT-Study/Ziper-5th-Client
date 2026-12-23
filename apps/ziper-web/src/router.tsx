import { MutationCache, QueryClient } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import { isRejected } from '@ziper/api/http';
import { routeTree } from './routeTree.gen';
import { trackMutation } from './shared/track-mutations';

export function createQueryClient() {
  return new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: (data, variables, _result, mutation) =>
        trackMutation(mutation.options.mutationKey, data, variables),
    }),
    defaultOptions: {
      queries: {
        retry: (count, error) => count < 1 && !isRejected(error),
      },
      mutations: { retry: false },
    },
  });
}

export function getRouter() {
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    // 확인 창·시트가 Back 으로 닫히게 쌓는 칸(use-back-layer)은 같은 화면이다.
    // 새 화면처럼 맨 위로 올리면 시트가 뜰 때 뒤 화면이 튀므로, 그 칸으로 갈 때는 스크롤을 건드리지 않는다.
    scrollRestoration: ({ location }) => !location.state.ziperLayer,
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
