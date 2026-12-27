import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { vars } from '../../styles/theme.css';
import type { Decision } from './use-rediscovery-session';
import * as styles from './rediscovery.css';

type UndoSlotProps = { pending: Decision | null; restored?: Decision; onUndo: () => void };

/** 카드와 버튼 사이의 되돌리기 안내 (Figma 1531:9839, 1531:9946) */
export function UndoSlot({ pending, restored, onUndo }: UndoSlotProps) {
  const [expired, setExpired] = useState<Decision>();
  useEffect(() => {
    const timer = setTimeout(() => setExpired(restored), 1_200);
    return () => clearTimeout(timer);
  }, [restored]);
  const undone = restored?.action === 'DELETE' && restored !== expired;
  const decision = pending ?? (undone ? restored : null);
  const message =
    pending?.action === 'DELETE' ? '상품을 휴지통으로 옮겼어요' : '상품을 다시 보드에 담았어요';

  return (
    <div className={styles.undoSlot} style={decision ? { height: 70 } : undefined} role="status">
      <AnimatePresence initial={false}>
        {decision && (
          <motion.div
            key={`${decision.card.cardId}-${pending ? 'pending' : 'undone'}`}
            className={styles.undoToast}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {pending ? (
              <button type="button" className={styles.undoButton} onClick={onUndo}>
                <span>{message}</span>
                <span style={{ color: vars.color.text.brand }}>되돌리기</span>
              </button>
            ) : (
              message
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
