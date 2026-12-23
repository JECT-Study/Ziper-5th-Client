import { useGetPurchasedProductsInfinite } from '@ziper/api';
import type { PurchasedProductItemResponse as PurchasedProduct } from '@ziper/api/schemas';
import { ApiError } from '@ziper/api/http';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEventHandler,
  type Ref,
} from 'react';
import { Button } from '../../components';
import { cx } from '../../components/cx';
import { ProductCard, ProductCardSkeleton } from '../board/product-card';
import type { ProductSort } from './product-sort';
import { ProductSortChips } from './product-sort-chips';
import { readErrorCode } from './product-errors';
import { useProductPageFocus } from './use-product-page-focus';
import * as boardStyles from '../board/board-detail.css';
import { purchasedEmpty } from './product-detail.css';

type AccessError = 'auth-required' | 'forbidden';

type Props = {
  missingCards?: ReadonlySet<number>;
  onOpen?: (product: PurchasedProduct) => void;
  onOpenOriginal: (product: PurchasedProduct) => void;
  onAccessDenied?: (code: AccessError, moveFocus: boolean) => void;
};

export function PurchasedProducts({
  sort,
  onSortChange,
  ...props
}: Props & {
  sort?: ProductSort;
  onSortChange?: (sort: ProductSort) => void;
}) {
  const [previewSort, setPreviewSort] = useState<ProductSort>('RECENT');
  const selected = sort ?? previewSort;
  return (
    <>
      <ProductSortChips sort={selected} onChange={onSortChange ?? setPreviewSort} />
      <PurchasedGrid key={selected} sort={selected} {...props} />
    </>
  );
}

function PurchasedGrid({
  missingCards,
  sort,
  onOpen,
  onOpenOriginal,
  onAccessDenied,
}: Props & { sort: ProductSort }) {
  const query = useGetPurchasedProductsInfinite(
    { sort, size: 20 },
    {
      query: {
        initialPageParam: undefined,
        getNextPageParam: ({ data }) => (data.hasNext ? (data.nextCursor ?? undefined) : undefined),
        staleTime: 0,
      },
    },
  );
  const revision = missingCards?.size ?? 0;
  const firstRevision = useRef(revision);
  const { refetch } = query;
  useEffect(() => {
    if (revision !== firstRevision.current) void refetch();
  }, [revision, refetch]);
  const waiting = query.isFetching;
  const status = waiting ? 'loading' : query.isError ? 'error' : 'ready';
  const { error } = query;
  const refreshing = query.isRefetching && !query.isFetchingNextPage;
  const rejectedCursor =
    query.isFetchNextPageError &&
    error instanceof ApiError &&
    error.status === 400 &&
    (error.code === 'INVALID_REQUEST' || error.code === 'INVALID_CURSOR');
  const code = query.isError ? readErrorCode(error) : undefined;
  const accessError = code === 'auth-required' || code === 'forbidden' ? code : null;
  const loaded = query.data && [
    ...new Map(
      query.data.pages.flatMap(({ data }) => data.items).map((item) => [item.cardId, item]),
    ).values(),
  ];
  const canLoadMore = !waiting && !query.isError && query.hasNextPage;
  const retry = () =>
    void (rejectedCursor || !query.isFetchNextPageError ? refetch() : query.fetchNextPage());
  const items = accessError
    ? undefined
    : loaded?.filter((product) => !missingCards?.has(product.cardId));
  const { grid, pager, empty, pageAction } = useProductPageFocus(
    status,
    items?.length ?? 0,
    query.dataUpdatedAt + query.errorUpdatedAt,
  );
  useLayoutEffect(() => {
    if (!accessError) return;
    // Hand off focus before the route replaces the list with its access notice.
    const anchor = pager.current;
    onAccessDenied?.(accessError, Boolean(anchor && anchor === anchor.ownerDocument.activeElement));
  }, [accessError, onAccessDenied, pager]);
  return (
    <>
      {waiting && !loaded && (
        <div
          className={boardStyles.grid}
          role="status"
          aria-label="구매 완료 목록을 불러오는 중이에요"
          aria-busy
        >
          <ProductCardSkeleton />
          <ProductCardSkeleton />
        </div>
      )}
      {items &&
        (items.length > 0 ? (
          <div className={boardStyles.grid} ref={grid}>
            {items.map((product) => (
              <ProductCard
                key={product.cardId}
                product={{
                  ...product,
                  tags: product.tag ? [product.tag.title] : [],
                }}
                purchased
                onOpen={onOpen ? () => onOpen(product) : undefined}
                onOpenOriginal={() => onOpenOriginal(product)}
              />
            ))}
          </div>
        ) : (
          !refreshing && (
            <p
              className={cx(boardStyles.status, purchasedEmpty)}
              role="status"
              ref={empty}
              tabIndex={-1}
            >
              구매 완료한 상품이 없어요.
            </p>
          )
        ))}
      <div ref={pager} tabIndex={-1}>
        {accessError === 'auth-required' ? null : accessError ? (
          <PurchasedListError forbidden />
        ) : status === 'error' ? (
          <PurchasedListError
            nextPage={query.isFetchNextPageError && !rejectedCursor}
            retry={(event) =>
              pageAction(event, retry, !query.isFetchNextPageError || rejectedCursor)
            }
          />
        ) : canLoadMore ? (
          <div className={boardStyles.status}>
            <Button
              variant="secondary"
              size="small"
              onClick={(event) => pageAction(event, () => void query.fetchNextPage())}
            >
              더 불러오기
            </Button>
          </div>
        ) : waiting && loaded ? (
          <p className={boardStyles.status} role="status">
            {refreshing ? '구매 완료 목록을 갱신하는 중이에요.' : '다음 상품을 불러오는 중이에요.'}
          </p>
        ) : null}
      </div>
    </>
  );
}

export function PurchasedListError({
  forbidden,
  ref,
  nextPage,
  retry,
}: {
  forbidden?: boolean;
  ref?: Ref<HTMLDivElement>;
  nextPage?: boolean;
  retry?: MouseEventHandler<HTMLButtonElement>;
}) {
  return (
    <div ref={ref} className={boardStyles.status} role="alert" tabIndex={ref ? -1 : undefined}>
      {forbidden
        ? '구매 완료 목록을 볼 수 있는 권한이 없어요.'
        : nextPage
          ? '다음 상품을 불러오지 못했어요.'
          : '구매 완료 목록을 불러오지 못했어요.'}
      {retry && (
        <Button variant="secondary" size="small" onClick={retry}>
          {nextPage ? '다음 상품 다시 불러오기' : '목록 다시 불러오기'}
        </Button>
      )}
    </div>
  );
}
