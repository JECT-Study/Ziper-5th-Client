import { useId, type ReactNode } from 'react';
import { Dialog, DialogPresence, type DialogMotion } from './Dialog';
import { cx } from './cx';
import { Icon } from './Icon';
import * as styles from './BottomSheet.css';

type BottomSheetProps = {
  className?: string;
  open: boolean;
  title: string;
  onClose: () => void;
  onOpenError?: () => void;
  children: ReactNode;
  /** 하단 버튼 영역. 보통 <Footer layout="stack">. */
  footer?: ReactNode;
  /** 제목 옆 X 버튼. 아래에 "닫기" 버튼이 따로 있는 메뉴 시트는 끈다. */
  showClose?: boolean;
  /** 긴 폼에서도 제목과 닫기 버튼을 스크롤 영역 밖에 둔다. */
  fixedTitle?: boolean;
};

// 화면 아래에서 올라온다. 서랍(drawer)에 흔히 쓰는 곡선이라 끝에서 부드럽게 멈춘다.
// 닫힐 때는 같은 곡선으로 더 빨리 내려간다.
const slide: DialogMotion = {
  initial: { y: '100%' },
  animate: { y: 0, transition: { duration: 0.4, ease: [0.32, 0.72, 0, 1] } },
  exit: { y: '100%', transition: { duration: 0.25, ease: [0.32, 0.72, 0, 1] } },
};

/** 아래에서 올라오는 시트. 바깥(어두운 영역)이나 X 를 누르면 onClose 가 불린다. */
export function BottomSheet({
  className,
  open,
  title,
  onClose,
  onOpenError,
  children,
  footer,
  showClose = true,
  fixedTitle = false,
}: BottomSheetProps) {
  const titleId = useId();
  const heading = (
    <div className={styles.titleBar}>
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {showClose && (
        <button type="button" className={styles.close} onClick={onClose} aria-label="닫기">
          <Icon name="xmark-line" />
        </button>
      )}
    </div>
  );
  return (
    <DialogPresence open={open}>
      <Dialog
        key="sheet"
        motion={slide}
        className={cx(styles.sheet, className)}
        titleId={titleId}
        onClose={onClose}
        onOpenError={onOpenError}
        dismissOnBackdrop
      >
        <div className={styles.handlerArea}>
          <span className={styles.handler} />
        </div>
        {fixedTitle && heading}
        <div className={styles.contents}>
          {!fixedTitle && heading}
          {children}
        </div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </Dialog>
    </DialogPresence>
  );
}
