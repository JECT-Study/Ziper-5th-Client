import { MutationCache, QueryClient } from '@tanstack/react-query';
import { createRouter } from '@tanstack/react-router';
import { setupRouterSsrQueryIntegration } from '@tanstack/react-router-ssr-query';
import { getGetMyProfileQueryKey } from '@ziper/api';
import { isRejected } from '@ziper/api/http';
import { routeTree } from './routeTree.gen';
import { trackMutation } from './shared/track-mutations';

export function createQueryClient() {
  const queryClient = new QueryClient({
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
  queryClient.setQueryDefaults(getGetMyProfileQueryKey(), { staleTime: 5 * 60 * 1000 });
  return queryClient;
}

export function getRouter() {
  const queryClient = createQueryClient();
  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
  });
  setupRouterSsrQueryIntegration({ router, queryClient });
  return router;
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
