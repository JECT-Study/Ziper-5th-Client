import { useQueryClient } from '@tanstack/react-query';
import {
  getGetRestoreBoardsQueryKey,
  getGetTrashProductsQueryKey,
  useDeleteTrashProducts,
  useGetTrashProducts,
  useRestoreTrashProduct,
  type getTrashProductsResponse,
} from '@ziper/api';
import { ApiError, errorMessage, isRejected } from '@ziper/api/http';
import type {
  RestoreBoardItemResponse as RestoreBoard,
  TrashProductItemResponse as TrashProduct,
} from '@ziper/api/schemas';
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import trashEmpty from '../../assets/trash/trash-empty.svg';
import { usePlatform } from '../../bridge/provider';
import { BottomNavigation, Button, Checkbox, HeaderSub, Modal, showToast } from '../../components';
import { useBackLayer } from '../../shared/use-back-layer';
import { useTabNavigation } from '../../shared/use-tab-navigation';
import { useProductPhoto } from '../board/use-product-photo';
import { RestoreSheet } from './restore-sheet';
import * as styles from './trash.css';

const won = new Intl.NumberFormat('ko-KR');
const LONG_PRESS_MS = 500;

const isNotFound = (error: unknown, code: string) =>
  error instanceof ApiError && error.status === 404 && error.code === code;

export function TrashScreen() {
  const { platform, status } = usePlatform();
  const selectTab = useTabNavigation();
  const queryClient = useQueryClient();
  const products = useGetTrashProducts({ query: { select: ({ data }) => data.items } });
  const items = products.data;

  // null 이면 일반 모드. 길게 누르면 선택 모드로 바뀐다.
  const [selected, setSelected] = useState<ReadonlySet<number> | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<readonly number[] | null>(null);
  const refreshList = () =>
    queryClient.invalidateQueries({ queryKey: getGetTrashProductsQueryKey() });

  const restore = useRestoreTrashProduct();
  const remove = useDeleteTrashProducts();
  const busy = restore.isPending || remove.isPending;

  const hasLayer = selected !== null || restoreTarget !== null || deleteTarget !== null;
  function closeLayer() {
    if (busy) return;
    if (deleteTarget) setDeleteTarget(null);
    else if (restoreTarget !== null) setRestoreTarget(null);
    else setSelected(null);
  }
  // 시트·확인 창·선택 모드를 history 한 칸으로 묶어, 뒤로 가기가 위에 열린 것부터 닫게 한다.
  const discardLayer = useBackLayer(hasLayer, closeLayer);

  function runRestore(boards: RestoreBoard[]) {
    if (restoreTarget === null || busy) return;
    const cardId = restoreTarget;
    restore.mutate(
      { productId: cardId, data: { targetBoardIds: boards.map((board) => board.boardId) } },
      {
        onSuccess: async () => {
          // 보드·홈 목록에도 다시 나타나야 하므로 전부 새로 받는다.
          void queryClient.invalidateQueries();
          const [board] = boards;
          if (boards.length > 1) {
            setRestoreTarget(null);
            showToast(`보드 ${boards.length}개로 상품을 복구했어요`);
            return;
          }
          // 시트의 history 칸을 먼저 걷어 낸다. 이동과 동시에 걷으면 늦게 온 Back 이 방금 연 보드 상세를 닫는다.
          const atBase = await discardLayer();
          setRestoreTarget(null);
          const done = () => showToast(`${board.name} 보드로 상품을 복구했어요`);
          if (!atBase) return done();
          // 보드 상세가 "OO 보드로 상품을 복구했어요" 토스트를 띄운다.
          void platform.navigation.push(`/boards/${board.boardId}?restored=1`).catch(done);
        },
        onError: (error) => {
          if (isNotFound(error, 'PRODUCT_CARD_NOT_FOUND')) {
            setRestoreTarget(null);
            showToast('이미 삭제됐거나 보관 기간이 지난 상품이에요.');
            void refreshList();
          } else if (isNotFound(error, 'BOARD_NOT_FOUND')) {
            // 시트가 보드 목록을 다시 받아 사라진 보드를 빼 준다.
            showToast('선택한 보드를 찾을 수 없어요. 보드를 다시 골라 주세요.');
            void queryClient.invalidateQueries({ queryKey: getGetRestoreBoardsQueryKey(cardId) });
          } else if (!isRejected(error)) {
            // 5xx·응답 유실은 이미 복구됐을 수 있다. 다시 보내지 않고 목록부터 확인한다.
            setRestoreTarget(null);
            showToast('복구 결과를 확인하지 못했어요. 목록을 새로 불러올게요.');
            void queryClient.invalidateQueries();
          } else {
            showToast(errorMessage(error, '상품을 복구하지 못했어요. 다시 시도해 주세요.'));
          }
        },
      },
    );
  }

  function runDelete() {
    if (!deleteTarget || busy) return;
    const ids = [...deleteTarget];
    remove.mutate(
      { data: { productIds: ids } },
      {
        onSuccess: () => {
          setDeleteTarget(null);
          setSelected(null);
          queryClient.setQueryData<getTrashProductsResponse>(
            getGetTrashProductsQueryKey(),
            (previous) =>
              previous && {
                ...previous,
                data: { items: previous.data.items.filter((item) => !ids.includes(item.cardId)) },
              },
          );
          void refreshList();
          showToast(`상품 ${ids.length}개가 영구 삭제되었어요`);
        },
        onError: (error) => {
          setDeleteTarget(null);
          if (isNotFound(error, 'PRODUCT_CARD_NOT_FOUND')) {
            // 하나라도 없으면 서버가 전부 거절한다. 남은 상품만 다시 고를 수 있게 목록을 새로 받는다.
            showToast('이미 삭제된 상품이 있어요. 목록을 새로 불러올게요.');
            void refreshList();
          } else if (!isRejected(error)) {
            setSelected(null);
            showToast('삭제 결과를 확인하지 못했어요. 목록을 새로 불러올게요.');
            void refreshList();
          } else {
            showToast(errorMessage(error, '상품을 삭제하지 못했어요. 다시 시도해 주세요.'));
          }
        },
      },
    );
  }

  // 목록을 다시 받아 없어진 상품은 선택에서도 빠진다.
  const chosen = selected && items ? items.filter((item) => selected.has(item.cardId)) : [];
  const selecting = selected !== null;
  const allChosen = items !== undefined && items.length > 0 && chosen.length === items.length;

  function toggle(cardId: number) {
    setSelected((previous) => {
      const next = new Set(previous);
      if (!next.delete(cardId)) next.add(cardId);
      return next;
    });
  }

  const addProduct =
    status === 'initializing'
      ? undefined
      : () =>
          void platform.navigation.push('/products/new').catch(() => {
            showToast('상품 추가 화면을 열지 못했어요.');
          });

  return (
    <main className={styles.page}>
      <HeaderSub
        className={styles.header}
        title="휴지통"
        onBack={() => (hasLayer ? closeLayer() : void platform.navigation.back())}
        right={
          selecting && (
            <button
              type="button"
              className={styles.headerAction}
              onClick={() => setSelected(null)}
              disabled={busy}
            >
              취소
            </button>
          )
        }
      />
      <div className={styles.body}>
        {selecting && items && (
          <div className={styles.selectBar}>
            <Checkbox
              className={styles.selectAll}
              checked={allChosen}
              onChange={() =>
                setSelected(allChosen ? new Set() : new Set(items.map((item) => item.cardId)))
              }
            >
              전체 선택
            </Checkbox>
            <span className={styles.selectedCount} aria-live="polite">
              {chosen.length}개 선택
            </span>
          </div>
        )}

        {products.isPending ? (
          <ul className={styles.list} aria-busy>
            <li className={styles.skeleton} />
            <li className={styles.skeleton} />
          </ul>
        ) : products.isError && !items ? (
          <div className={styles.status} role="alert">
            휴지통을 불러오지 못했어요.
            <Button variant="secondary" size="small" onClick={() => void products.refetch()}>
              다시 시도
            </Button>
          </div>
        ) : items && items.length === 0 ? (
          <div className={styles.empty}>
            <span className={styles.emptyIcon}>
              <img src={trashEmpty} alt="" width={54.4} height={59.2} />
            </span>
            <p className={styles.emptyText}>휴지통이 비어 있어요</p>
          </div>
        ) : (
          <ul className={styles.list}>
            {items?.map((product) => (
              <li key={product.cardId}>
                <TrashCard
                  product={product}
                  selected={selected?.has(product.cardId)}
                  disabled={busy}
                  onLongPress={() => setSelected(new Set([product.cardId]))}
                  onToggle={() => toggle(product.cardId)}
                  onRestore={() => setRestoreTarget(product.cardId)}
                  onDelete={() => setDeleteTarget([product.cardId])}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {selecting ? (
        <div className={styles.selectFooter}>
          <Button
            variant="danger"
            disabled={chosen.length === 0 || busy}
            onClick={() => setDeleteTarget(chosen.map((item) => item.cardId))}
          >
            선택한 {chosen.length}개 영구 삭제
          </Button>
        </div>
      ) : (
        <BottomNavigation active="my" onSelect={selectTab} onAdd={addProduct} />
      )}

      {restoreTarget !== null && (
        <RestoreSheet
          cardId={restoreTarget}
          restoring={restore.isPending}
          onRestore={runRestore}
          onMissing={() => {
            setRestoreTarget(null);
            showToast('이미 삭제됐거나 보관 기간이 지난 상품이에요.');
            void refreshList();
          }}
          onClose={() => setRestoreTarget(null)}
        />
      )}

      <Modal
        open={deleteTarget !== null}
        title={
          deleteTarget && deleteTarget.length > 1
            ? `상품 ${deleteTarget.length}개를 영구 삭제할까요?`
            : '해당 상품을 영구 삭제할까요?'
        }
        description={'복구가 불가능하며, 30일 후 자동 삭제와 별도로\n즉시 삭제됩니다.'}
        onClose={() => !remove.isPending && setDeleteTarget(null)}
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setDeleteTarget(null)}
              disabled={remove.isPending}
            >
              취소
            </Button>
            <Button variant="danger" onClick={runDelete} loading={remove.isPending}>
              {deleteTarget && deleteTarget.length > 1 ? `${deleteTarget.length}개 삭제` : '삭제'}
            </Button>
          </>
        }
      />
    </main>
  );
}

type TrashCardProps = {
  product: TrashProduct;
  /** undefined 면 일반 모드, boolean 이면 선택 모드. */
  selected: boolean | undefined;
  disabled: boolean;
  onLongPress: () => void;
  onToggle: () => void;
  onRestore: () => void;
  onDelete: () => void;
};

function TrashCard({
  product,
  selected,
  disabled,
  onLongPress,
  onToggle,
  onRestore,
  onDelete,
}: TrashCardProps) {
  const press = useLongPress(onLongPress, disabled || selected !== undefined);
  const summary = <TrashItem product={product} />;

  if (selected !== undefined) {
    return (
      <button
        type="button"
        className={styles.selectableCard}
        aria-pressed={selected}
        disabled={disabled}
        onClick={onToggle}
      >
        {summary}
      </button>
    );
  }
  return (
    <div className={styles.card} {...press}>
      {summary}
      <div className={styles.actions}>
        <button type="button" className={styles.action} disabled={disabled} onClick={onRestore}>
          복구
        </button>
        <button
          type="button"
          className={styles.destructiveAction}
          disabled={disabled}
          onClick={onDelete}
        >
          영구 삭제
        </button>
      </div>
    </div>
  );
}

function TrashItem({ product }: { product: TrashProduct }) {
  const { photo, onPhotoError } = useProductPhoto(product);
  return (
    <span className={styles.item}>
      <span className={styles.thumb}>
        {photo && (
          <img key={photo} className={styles.photo} src={photo} alt="" onError={onPhotoError} />
        )}
      </span>
      <span className={styles.details}>
        <span className={styles.row}>
          <span className={styles.info}>
            {product.shop && <span className={styles.shop}>{product.shop}</span>}
            <span className={styles.title}>{product.productTitle}</span>
          </span>
          <span className={styles.price}>{won.format(product.price)}원</span>
        </span>
        <span className={styles.dday}>
          <span className={styles.ddayCount}>D-{product.daysRemaining}</span>
          <span className={styles.ddayLabel}>자동 삭제까지</span>
        </span>
      </span>
    </span>
  );
}

/** 손가락을 0.5초 누르고 있으면 onLongPress. 움직이면(스크롤) 취소한다. */
function useLongPress(onLongPress: () => void, disabled: boolean) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const cancel = () => {
    clearTimeout(timer.current);
    start.current = null;
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    onPointerDown: (event: PointerEvent) => {
      if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return;
      // 복구·영구 삭제 버튼을 누르는 중에는 선택 모드로 넘어가지 않는다.
      if ((event.target as HTMLElement).closest('button')) return;
      start.current = { x: event.clientX, y: event.clientY };
      timer.current = setTimeout(() => {
        start.current = null;
        // 손을 떼면 click 이 같은 자리에 새로 그려진 선택 카드로 가서 방금 고른 것을 다시 풀어 버린다. 그 한 번은 버린다.
        const swallow = (click: Event) => {
          click.stopPropagation();
          click.preventDefault();
        };
        // 길게 누르는 중 브라우저가 pointercancel 을 보내면 pointerup 이 오지 않는다. 그때도 꼭 지워야
        // 다음 탭(전체 선택·취소)이 먹히지 않는 일이 없다.
        const release = () => {
          window.removeEventListener('pointerup', release, true);
          window.removeEventListener('pointercancel', release, true);
          setTimeout(() => window.removeEventListener('click', swallow, true), 400);
        };
        window.addEventListener('click', swallow, { capture: true, once: true });
        window.addEventListener('pointerup', release, { capture: true });
        window.addEventListener('pointercancel', release, { capture: true });
        onLongPress();
      }, LONG_PRESS_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      const origin = start.current;
      if (origin && Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > 8) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  };
}
