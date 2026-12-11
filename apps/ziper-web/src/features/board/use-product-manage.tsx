import { useQueryClient } from '@tanstack/react-query';
import { useNavigate, useRouter } from '@tanstack/react-router';
import {
  getGetProductCardDetailQueryKey,
  getGetProductCardDetailQueryOptions,
  useDeleteProductCard,
  type getProductCardDetailResponse,
} from '@ziper/api';
import { errorMessage } from '@ziper/api/http';
import type {
  BoardProductItemResponse as BoardProduct,
  ProductCardDetailResponse,
} from '@ziper/api/schemas';
import { AnimatePresence } from 'motion/react';
import { useCallback, useRef, useState } from 'react';
import { Button, LoadingScreen, Modal, showToast } from '../../components';
import { useBackLayer } from '../../shared/use-back-layer';
import { waitForHistory } from '../../shared/wait-for-route-exit';
import { ProductEditForm, type EditRecovery } from '../product-detail/product-edit-form';
import { purchasesEnabled } from '../product-detail/purchases';
import { ProductManageSheet, type ProductAction } from '../product-detail/product-manage-sheet';

type Target = {
  product: BoardProduct;
  step: 'menu' | 'delete' | 'edit';
  /** 수정 폼을 채울 최신 상품. 받기 전에는 비어 있다. */
  detail?: ProductCardDetailResponse;
};

/**
 * 보드 상세 상품 카드의 ... 흐름: 상품 관리 시트(상품 상세와 같은 시트) → 삭제 확인 → 휴지통으로 보내기.
 * 상품 수정은 보드 위에서 바로 수정 폼을 연다. 구매 완료는 상품 상세 화면이 맡고 있어서 그 화면으로 보낸다.
 */
export function useProductManage() {
  const navigate = useNavigate();
  const { history } = useRouter();
  const [target, setTarget] = useState<Target | null>(null);
  const queryClient = useQueryClient();
  const moveToTrash = useDeleteProductCard({
    mutation: { onSuccess: () => queryClient.invalidateQueries() },
  });
  const deleting = moveToTrash.isPending;
  const close = () => setTarget(null);

  // 폼이 저장·확인 중이면 닫지 않는다.
  const editBusy = useRef(false);
  const editRecovery = useRef<EditRecovery | null>(null);
  const editRequest = useRef(0);
  const reconcileEdit = useCallback((reason: EditRecovery) => {
    editRecovery.current = reason;
  }, []);

  function closeEdit() {
    if (editBusy.current) return;
    editRequest.current += 1;
    // 저장 결과를 모르거나 상품이 사라졌을 수 있으면 보드를 다시 받는다.
    if (editRecovery.current) void queryClient.invalidateQueries();
    editRecovery.current = null;
    close();
  }

  async function openEdit(product: BoardProduct) {
    const request = ++editRequest.current;
    setTarget({ product, step: 'edit' });
    try {
      // 폼은 처음 받은 값으로 채워지므로 오래된 캐시 대신 새로 받은 상품으로 연다.
      const { data } = await queryClient.fetchQuery({
        ...getGetProductCardDetailQueryOptions(product.cardId),
        staleTime: 0,
      });
      if (request === editRequest.current) setTarget({ product, step: 'edit', detail: data });
    } catch (error) {
      if (request !== editRequest.current) return;
      close();
      showToast(errorMessage(error, '상품 정보를 불러오지 못했어요. 다시 시도해 주세요.'));
    }
  }

  function saved(updated: ProductCardDetailResponse) {
    editBusy.current = false;
    editRecovery.current = null;
    queryClient.setQueryData<getProductCardDetailResponse>(
      getGetProductCardDetailQueryKey(updated.cardId),
      (current) => current && { ...current, data: updated },
    );
    void queryClient.invalidateQueries();
    close();
    showToast('상품 정보 수정을 완료했어요', { compact: true });
  }

  // 시트 → 삭제 확인을 history 한 칸으로 묶어, Android 뒤로 가기가 열린 것부터 닫게 한다.
  useBackLayer(target !== null, () => {
    if (target?.step === 'edit') closeEdit();
    else if (!deleting) close();
  });

  function select(action: ProductAction) {
    if (!target) return;
    const { product } = target;
    if (action === 'delete') return setTarget({ product, step: 'delete' });
    if (action === 'edit') return void openEdit(product);
    // 시트가 쌓아 둔 history 칸을 먼저 걷은 뒤 넘어간다. 그대로 넘어가면 그 칸이 남아서,
    // 상품에서 돌아온 뒤 보드에서 뒤로 가기를 두 번 눌러야 나가진다.
    const layer = history.location.state.__TSR_index;
    void waitForHistory(history, close, (location) => location.state.__TSR_index < layer).then(() =>
      // 같은 WebView 안에서 열어, 뒤로 오면 바뀐 내용이 보드에 다시 반영된다.
      navigate({
        to: '/products/$cardId',
        params: { cardId: String(product.cardId) },
      }).catch(() => showToast('상품 상세를 열지 못했어요.')),
    );
  }

  function remove() {
    if (!target || deleting) return;
    moveToTrash.mutate(
      { cardId: target.product.cardId },
      {
        onSuccess: () => {
          close();
          showToast('휴지통으로 옮겼어요');
        },
        onError: (error) =>
          showToast(errorMessage(error, '상품을 삭제하지 못했어요. 다시 시도해 주세요.')),
      },
    );
  }

  const element = (
    <>
      <ProductManageSheet
        open={target?.step === 'menu'}
        // 구매 완료 API(JEC-79)가 배포되기 전에는 상품 상세처럼 숨긴다.
        canPurchase={purchasesEnabled}
        canDelete
        onSelect={select}
        onClose={close}
      />
      {target?.step === 'edit' && !target.detail && (
        <LoadingScreen message="상품 정보를 불러오는 중이에요" cover />
      )}
      <AnimatePresence>
        {target?.step === 'edit' && target.detail && (
          <ProductEditForm
            key={target.product.cardId}
            product={target.detail}
            onSaved={saved}
            onBusyChange={(busy) => {
              editBusy.current = busy;
            }}
            onReconcile={reconcileEdit}
            onChecked={(detail) => {
              editRecovery.current = null;
              setTarget({ ...target, detail });
            }}
            onCancel={closeEdit}
          />
        )}
      </AnimatePresence>
      <Modal
        open={target?.step === 'delete'}
        title="상품을 삭제할까요?"
        description={'담긴 모든 보드에서 빠지고\n휴지통에 30일 동안 보관돼요.'}
        onClose={() => !deleting && close()}
        actions={
          <>
            <Button variant="secondary" onClick={close} disabled={deleting}>
              취소
            </Button>
            <Button onClick={remove} loading={deleting}>
              삭제하기
            </Button>
          </>
        }
      />
    </>
  );

  return { open: (product: BoardProduct) => setTarget({ product, step: 'menu' }), element };
}
