import { useId, type ReactNode } from 'react';
import { Dialog, DialogPresence, type DialogMotion } from './Dialog';
import { ButtonGroup } from './Footer';
import * as styles from './Modal.css';

type ModalProps = {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  /** 버튼들. 보통 <Button> 1~2개. */
  actions: ReactNode;
  actionsLayout?: 'single' | 'split' | 'stack';
};

// 작게 시작해 커지며 나타난다. 0 부터 키우면 튀어나오는 느낌이라 0.9 에서 시작한다.
// 닫힐 때는 더 짧게, 덜 줄이며 사라진다.
const pop: DialogMotion = {
  initial: { opacity: 0, scale: 0.9 },
  animate: { opacity: 1, scale: 1, transition: { type: 'spring', duration: 0.35, bounce: 0.15 } },
  exit: { opacity: 0, scale: 0.95, transition: { duration: 0.15, ease: 'easeIn' } },
};

/** 확인이 필요한 안내 팝업. 확인 버튼은 호출자가 지정하고 Escape는 onClose를 호출한다. */
export function Modal({
  open,
  title,
  description,
  onClose,
  actions,
  actionsLayout = 'split',
}: ModalProps) {
  const titleId = useId();
  const descriptionId = description ? `${titleId}-description` : undefined;
  return (
    <DialogPresence open={open}>
      <Dialog
        key="modal"
        motion={pop}
        className={styles.card}
        titleId={titleId}
        descriptionId={descriptionId}
        onClose={onClose}
        alert
      >
        <div className={styles.contents}>
          <h2 id={titleId} className={styles.title}>
            {title}
          </h2>
          {description && (
            <p id={descriptionId} className={styles.description}>
              {description}
            </p>
          )}
        </div>
        <ButtonGroup layout={actionsLayout}>{actions}</ButtonGroup>
      </Dialog>
    </DialogPresence>
  );
}
