import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import {
  getGetProductCardDetailQueryKey,
  getGetProductCardDetailQueryOptions,
  type getProductCardDetailResponse,
} from '@ziper/api';
import { errorMessage } from '@ziper/api/http';
import type {
  BoardProductItemResponse as BoardProduct,
  ProductCardDetailResponse,
} from '@ziper/api/schemas';
import { AnimatePresence } from 'motion/react';
import { useCallback, useRef, useState } from 'react';
import { LoadingScreen, showToast } from '../../components';
import { useBackLayer } from '../../shared/use-back-layer';
import { ProductEditForm, type EditRecovery } from '../product-detail/product-edit-form';
import { ProductDeleteDialog, useProductDeletion } from '../product-detail/product-delete-dialog';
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
  const [target, setTarget] = useState<Target | null>(null);
  const queryClient = useQueryClient();
  const deletion = useProductDeletion();
  const { deleting } = deletion;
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
  const discardLayer = useBackLayer(target !== null, () => {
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
    void (async () => {
      if (!(await discardLayer())) throw new Error('Could not leave product menu');
      close();
      // 같은 WebView 안에서 열어, 뒤로 오면 바뀐 내용이 보드에 다시 반영된다.
      await navigate({
        to: '/products/$cardId',
        params: { cardId: String(product.cardId) },
        state: { confirmPurchase: true },
      });
    })().catch(() => showToast('구매 완료 화면을 열지 못했어요.'));
  }

  const element = (
    <>
      <ProductManageSheet
        open={target?.step === 'menu'}
        canPurchase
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
      <ProductDeleteDialog
        open={target?.step === 'delete'}
        deleting={deleting}
        unconfirmed={Boolean(target && deletion.unconfirmed.has(target.product.cardId))}
        message={
          target?.product.cardId === deletion.message?.cardId ? deletion.message?.text : undefined
        }
        onClose={close}
        onConfirm={() => target && void deletion.remove(target.product.cardId, close)}
      />
    </>
  );

  return { open: (product: BoardProduct) => setTarget({ product, step: 'menu' }), element };
}
