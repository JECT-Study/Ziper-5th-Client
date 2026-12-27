import { getProductCardDetail, useUpdateProductCard } from '@ziper/api';
import type { ProductCardDetailResponse } from '@ziper/api/schemas';
import { AnimatePresence, motion } from 'motion/react';
import { useId, useState } from 'react';
import * as v from 'valibot';
import { Button, ButtonGroup, Icon } from '../../components';
import { cx } from '../../components/cx';
import { memoLengthMessage, productFields } from '../product-save/product-schema';
import { editableFields, type EditRecovery } from './product-edit-form';
import { productRejection, readErrorCode, type ProductErrorCode } from './product-errors';
import * as styles from './product-detail.css';

const saveErrors: Record<ProductErrorCode, string> = {
  'auth-required': '로그인이 만료되어 메모를 저장할 수 없어요.',
  forbidden: '이 상품을 수정할 수 없어요. 현재 상태를 확인해 주세요.',
  'not-found': '이 상품을 수정할 수 없어요. 현재 상태를 확인해 주세요.',
  'board-not-found': '담긴 보드가 바뀌었어요. 현재 상태를 확인해 주세요.',
  'image-unusable': '기존 이미지를 사용할 수 없어요. 상품 수정에서 새 도안을 선택해 주세요.',
  failed: '메모를 저장하지 못했어요. 다시 시도해 주세요.',
};

export function ProductMemo({
  product,
  editing,
  editable,
  disabled,
  onEdit,
  onCancel,
  onSaved,
  onBusyChange,
  onReconcile,
  onChecked,
}: {
  product: ProductCardDetailResponse;
  editing: boolean;
  editable: boolean;
  disabled: boolean;
  onEdit: () => void;
  onCancel: () => void;
  onSaved: (product: ProductCardDetailResponse) => void;
  onBusyChange: (busy: boolean) => void;
  onReconcile: (reason: EditRecovery) => void;
  onChecked: (product: ProductCardDetailResponse) => void;
}) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  const saved = product.memo ?? '';
  const [draft, setDraft] = useState(saved);
  const [error, setError] = useState('');
  // 저장 여부를 모르면 다시 보내기 전에 상세부터 읽는다.
  const [needsCheck, setNeedsCheck] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const { mutateAsync: updateProduct } = useUpdateProductCard();
  const parsed = v.safeParse(productFields.memo, draft);
  const message = parsed.success ? error : memoLengthMessage;

  function edit() {
    setDraft(saved);
    setError('');
    setNeedsCheck(false);
    onEdit();
  }

  async function submit() {
    if (!editing || !parsed.success || disabled) return;
    const memo = parsed.output;
    if (!needsCheck && memo === saved) return onCancel();
    setWaiting(true);
    onBusyChange(true);
    setError('');
    const updated = await (needsCheck ? check(memo) : save(memo));
    setWaiting(false);
    onBusyChange(false);
    if (updated) onSaved(updated);
  }

  async function save(memo: string) {
    try {
      // 메모만 저장하는 API 가 없다.
      const { data } = await updateProduct({
        cardId: product.cardId,
        data: { ...editableFields(product), memo },
      });
      return data;
    } catch (reason) {
      const rejection = productRejection(reason, { edit: true });
      const code = rejection?.code;
      setError(
        code
          ? (code === 'failed' && rejection.detail) || saveErrors[code]
          : '저장 결과를 확인할 수 없어요. 현재 상태를 확인해 주세요.',
      );
      if (!code || ['forbidden', 'not-found', 'board-not-found'].includes(code)) {
        setNeedsCheck(true);
        onReconcile('unknown');
      } else if (code === 'auth-required') onReconcile(code);
    }
  }

  async function check(memo: string) {
    try {
      const { data: latest } = await getProductCardDetail(product.cardId);
      if ((latest.memo ?? '') === memo) return latest;
      onChecked(latest);
      setNeedsCheck(false);
      setError('메모가 아직 저장되지 않았어요. 다시 저장해 주세요.');
    } catch (reason) {
      const code = readErrorCode(reason);
      if (code === 'failed') return setError('현재 상태를 불러오지 못했어요. 입력은 유지돼요.');
      setError(saveErrors[code]);
      if (code === 'auth-required' || code === 'forbidden' || code === 'not-found')
        onReconcile(code);
    }
  }

  const content = <p>{saved || '저장한 메모가 없어요.'}</p>;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
      onKeyDown={(event) => {
        if (!editing || event.key !== 'Escape' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        onCancel();
      }}
    >
      <div className={cx(styles.memo, editing && styles.memoEditing)}>
        {editing ? (
          <label className={styles.memoContent}>
            <span className={styles.caption}>한 줄 메모 수정</span>
            <input
              className={styles.memoInput}
              autoFocus
              value={draft}
              readOnly={waiting || needsCheck}
              aria-invalid={!parsed.success || undefined}
              aria-describedby={message ? errorId : undefined}
              onChange={(event) => {
                setDraft(event.target.value);
                setError('');
              }}
            />
          </label>
        ) : editable ? (
          <button type="button" className={styles.memoContent} disabled={disabled} onClick={edit}>
            <span className={styles.memoTitle}>
              <span className={styles.caption}>한 줄 메모 </span>
              <Icon name="pencil-fill" size={16} label="수정" />
            </span>
            {content}
          </button>
        ) : (
          <div className={styles.memoContent}>
            <span className={styles.caption}>한 줄 메모</span>
            {content}
          </div>
        )}
      </div>
      {editing && message && (
        <p id={errorId} className={styles.memoError} role="alert">
          {message}
        </p>
      )}
      <AnimatePresence initial={false}>
        {editing && (
          <motion.div
            style={{ overflow: 'hidden' }}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.24, ease: 'easeOut' }}
          >
            <ButtonGroup layout="split" className={styles.memoActions}>
              <Button
                variant="secondary"
                size="medium"
                style={{ fontWeight: 500 }}
                disabled={waiting}
                onClick={onCancel}
              >
                취소
              </Button>
              <Button
                type="submit"
                size="medium"
                style={{ fontWeight: 500 }}
                loading={waiting}
                disabled={disabled || !parsed.success}
              >
                {needsCheck ? '현재 상태 확인' : '저장'}
              </Button>
            </ButtonGroup>
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
