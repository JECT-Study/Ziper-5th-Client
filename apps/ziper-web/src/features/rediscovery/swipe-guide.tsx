import { motion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { Checkbox, Icon } from '../../components';
import { vars } from '../../styles/theme.css';
import * as styles from './rediscovery.css';

export const GUIDE_HIDDEN = 'ziper:rediscoveryGuideHidden';

/** 시작할 때 보여주는 사용법 (Figma 1531:9139) */
export function SwipeGuide({ onClose }: { onClose: () => void }) {
  const optOut = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (event: Event) => {
      // 체크박스는 눌렀다 뗄 때 닫는다.
      if (optOut.current?.contains(event.target as Node)) return;
      if (event instanceof KeyboardEvent && event.key === 'Tab') return;
      onClose();
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [onClose]);

  return (
    <motion.div
      className={styles.guide}
      role="note"
      exit={{ opacity: 0 }}
      transition={{ duration: 0.15 }}
    >
      <div className={styles.guideBody}>
        <div className={styles.guideRow} aria-hidden>
          <span className={styles.guideChip.delete}>삭제</span>
          <Icon name="chevron-left-line" />
          <span className={styles.guideHands}>
            <span className={styles.guideHandFaded}>👆</span>
            <span className={styles.guideHand}>👆</span>
            <span className={styles.guideHandFaded}>👆</span>
          </span>
          <Icon name="chevron-right-line" />
          <span className={styles.guideChip.keep}>유지</span>
        </div>
        <svg className={styles.guideLine} viewBox="0 0 190 1.4" aria-hidden>
          <path d="M.7 .7H189" />
        </svg>
        <div className={styles.guideMessage}>
          <strong className={styles.guideTitle}>
            왼쪽으로 밀면 <span style={{ color: vars.palette.red300 }}>삭제</span>
            <br />
            오른쪽으로 밀면 <span style={{ color: vars.palette.lime300 }}>유지</span>
          </strong>
          <span className={styles.guideText}>
            이미 샀다면 <span style={{ color: vars.palette.lime300 }}>‘구매 완료’</span> 버튼을 눌러
            주세요.
          </span>
        </div>
        <div ref={optOut}>
          <Checkbox
            className={styles.guideOptOut}
            onChange={() => {
              localStorage.setItem(GUIDE_HIDDEN, '1');
              onClose();
            }}
          >
            <span style={{ color: vars.color.text.white }}>다시 보지 않기</span>
          </Checkbox>
        </div>
      </div>
    </motion.div>
  );
}
