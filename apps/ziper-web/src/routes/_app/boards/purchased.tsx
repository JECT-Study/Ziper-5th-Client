import { createFileRoute, notFound, useLocation, useRouter } from '@tanstack/react-router';
import { purchasesEnabled } from '../../../features/product-detail/purchases';
import { parseProductSort } from '../../../features/product-detail/product-sort';
import { PurchasedScreen } from '../../../features/product-detail/purchased-screen';
import { waitForRouteExit } from '../../../shared/wait-for-route-exit';

export const Route = createFileRoute('/_app/boards/purchased')({
  validateSearch: (search: Record<string, unknown>) => ({ sort: parseProductSort(search.sort) }),
  beforeLoad: () => {
    if (!purchasesEnabled) throw notFound();
  },
  head: () => ({ meta: [{ title: '구매 완료 목록 | Ziper' }] }),
  component: PurchasedRoute,
  errorComponent: () => <PurchasedRoute entryError />,
});

declare module '@tanstack/react-router' {
  interface HistoryState {
    fromRediscovery?: boolean;
  }
}

function PurchasedRoute({ entryError = false }: { entryError?: boolean }) {
  const router = useRouter();
  const navigate = Route.useNavigate();
  const fromRediscovery = useLocation({ select: ({ state }) => state.fromRediscovery });
  const { sort = 'RECENT' } = Route.useSearch();
  return (
    <PurchasedScreen
      sort={sort}
      onSortChange={(next) => void navigate({ search: { sort: next }, replace: true, state: true })}
      entryError={entryError}
      onRetryEntry={() => void router.invalidate()}
      openProduct={(product) =>
        navigate({
          to: '/products/$cardId',
          params: { cardId: String(product.cardId) },
          state: {
            purchasedSource: { sort, index: router.history.location.state.__TSR_index },
          },
        })
      }
      fromRediscovery={fromRediscovery}
      goBack={async () => {
        const { history } = router;
        if (!history.canGoBack()) await navigate({ to: '/boards', replace: true });
        else if (!(await waitForRouteExit(history, () => history.back()))) {
          throw new Error('Could not leave purchased list');
        }
      }}
    />
  );
}
