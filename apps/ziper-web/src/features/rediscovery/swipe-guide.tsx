import { useEffect } from 'react';
import { Icon } from '../../components';
import * as styles from './rediscovery.css';

const KEY = 'ziper:rediscoveryGuideSeen';

export const loadGuideSeen = () => localStorage.getItem(KEY) !== null;
export const saveGuideSeen = () => localStorage.setItem(KEY, '1');

/** 처음 한 번 보여주는 사용법 (Figma 1220:13288) */
export function SwipeGuide({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const close = () => {
      saveGuideSeen();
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
    <div className={styles.guide} role="note">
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
            {'「유지」는 오른쪽으로,\n「삭제」는 왼쪽으로 밀어 보세요'}
          </strong>
          <span className={styles.guideText}>아래 버튼을 눌러서 선택할 수도 있어요.</span>
        </div>
      </div>
    </div>
  );
}
