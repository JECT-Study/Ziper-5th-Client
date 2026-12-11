import { useQueryClient } from '@tanstack/react-query';
import { getGetProductCardDetailQueryOptions, useDeleteProductCard } from '@ziper/api';
import { errorMessage, isRejected } from '@ziper/api/http';
import { useRef, useState } from 'react';
import { Button, Modal, showToast } from '../../components';
import { productRejection } from './product-errors';

export function useProductDeletion() {
  const queryClient = useQueryClient();
  const { mutateAsync } = useDeleteProductCard();
  const busy = useRef(false);
  const [deleting, setDeleting] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState<ReadonlySet<number>>(() => new Set());
  const [message, setMessage] = useState<{ cardId: number; text: string }>();

  async function remove(cardId: number, onDeleted: () => void | Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setDeleting(true);
    setMessage(undefined);
    try {
      if (unconfirmed.has(cardId)) {
        try {
          await queryClient.fetchQuery({
            ...getGetProductCardDetailQueryOptions(cardId, { request: { cache: 'no-store' } }),
            staleTime: 0,
          });
          setUnconfirmed((ids) => new Set([...ids].filter((id) => id !== cardId)));
          setMessage({ cardId, text: '상품이 아직 남아 있어요. 삭제하려면 다시 선택해 주세요.' });
          return;
        } catch (error) {
          if (productRejection(error)?.code !== 'not-found') {
            setMessage({ cardId, text: '상품의 현재 상태를 확인하지 못했어요.' });
            return;
          }
        }
      } else {
        try {
          await mutateAsync({ cardId });
        } catch (error) {
          if (isRejected(error)) {
            setMessage({
              cardId,
              text: errorMessage(error, '상품을 삭제하지 못했어요. 다시 시도해 주세요.'),
            });
          } else {
            setUnconfirmed((ids) => new Set([...ids, cardId]));
            setMessage({
              cardId,
              text: '삭제 결과를 확인할 수 없어요. 상품의 현재 상태를 확인해 주세요.',
            });
          }
          return;
        }
      }
      showToast('휴지통으로 옮겼어요');
      try {
        await onDeleted();
      } finally {
        void queryClient.invalidateQueries();
      }
    } finally {
      busy.current = false;
      setDeleting(false);
    }
  }

  return { deleting, unconfirmed, message, remove };
}

export function ProductDeleteDialog({
  open,
  deleting,
  unconfirmed,
  message,
  onClose,
  onConfirm,
}: {
  open: boolean;
  deleting: boolean;
  unconfirmed: boolean;
  message?: string;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal
      open={open}
      title="상품을 삭제할까요?"
      description={message ?? '담긴 모든 보드에서 빠지고\n휴지통에 30일 동안 보관돼요.'}
      onClose={() => !deleting && onClose()}
      actions={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            취소
          </Button>
          <Button onClick={onConfirm} loading={deleting}>
            {unconfirmed ? '현재 상태 확인' : '삭제하기'}
          </Button>
        </>
      }
    />
  );
}
