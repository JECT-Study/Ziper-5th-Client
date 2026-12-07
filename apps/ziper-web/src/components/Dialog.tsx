import { AnimatePresence, motion, useIsPresent, type MotionProps } from 'motion/react';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { cx } from './cx';
import * as styles from './Dialog.css';

function isBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const { top, right, bottom, left } = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom
  );
}

/** 열고 닫을 때의 움직임. 닫힘 모션은 <DialogPresence> 가 이 다이얼로그를 뺄 때 돈다. */
export type DialogMotion = Pick<MotionProps, 'initial' | 'animate' | 'exit' | 'transition'>;

const OpenContext = createContext(true);

/**
 * open 이 false 가 되면 다이얼로그를 바로 없애지 않고 닫힘 모션을 돌린 뒤 없앤다.
 * 닫히는 동안 남아 있는 다이얼로그는 예전 props 로 그려지므로, 지금 열려 있는지는 컨텍스트로 따로 알린다.
 * 그래야 open 이 바뀐 바로 그 렌더에서 모달을 풀어, 같은 때 화면이 옮기는 포커스가 막히지 않는다.
 * propagate: 이 다이얼로그를 품은 화면째 사라질 때도(예: {show && <Sheet open />}) 닫힘 모션을 돌린다.
 */
export function DialogPresence({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <OpenContext value={open}>
      <AnimatePresence propagate>{open && children}</AnimatePresence>
    </OpenContext>
  );
}

export function Dialog({
  children,
  className,
  titleId,
  descriptionId,
  onClose,
  onOpenError,
  dismissOnBackdrop,
  alert,
  motion: motionProps,
}: {
  children: ReactNode;
  className: string;
  titleId: string;
  descriptionId?: string;
  onClose: () => void;
  onOpenError?: (() => void) | undefined;
  dismissOnBackdrop?: boolean;
  alert?: boolean;
  motion?: DialogMotion;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const cleaningUp = useRef(false);
  const pressedBackdrop = useRef(false);
  const previousFocus = useRef<Element | null>(null);
  // 닫히는 모션이 도는 동안은 아직 화면에 남아 있다. 그동안 Escape·바깥 누름으로 onClose 가 또 불리지 않게 막는다.
  const open = useContext(OpenContext);
  const isPresent = useIsPresent();
  const present = open && isPresent;

  const restoreFocus = (dialog: HTMLDialogElement) => {
    const target = previousFocus.current;
    previousFocus.current = null;
    if (
      target instanceof HTMLElement &&
      target.isConnected &&
      target !== dialog.ownerDocument.activeElement
    ) {
      target.focus();
    }
  };

  // 우리가 직접 닫을 때 나오는 close 이벤트는 사용자의 닫기가 아니므로 onClose 로 넘기지 않는다.
  const closeQuietly = (dialog: HTMLDialogElement) => {
    cleaningUp.current = true;
    dialog.close();
    cleaningUp.current = false;
  };

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    previousFocus.current = dialog.ownerDocument.activeElement;
    try {
      dialog.showModal();
    } catch (error) {
      if (!onOpenError) throw error;
      onOpenError();
      return;
    }
    return () => {
      closeQuietly(dialog);
      restoreFocus(dialog);
    };
  }, [onOpenError]);

  // 닫히기 시작하면 모달은 바로 풀고 포커스를 돌려준다. 모션이 끝날 때까지 모달로 두면 뒤 화면이 막혀서,
  // 닫으면서 화면이 옮기려는 포커스(예: 결과 안내)가 무시된다. 모션 동안은 보이기만 하는 일반 dialog 로 둔다.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (present || !dialog?.open) return;
    closeQuietly(dialog);
    dialog.show();
    restoreFocus(dialog);
    // 돌려줄 곳이 막혀 있으면(예: 비활성 버튼) 포커스가 사라질 다이얼로그 안에 남는다. 문서 본문으로 뺀다.
    // 비활성 버튼은 blur 가 듣지 않는 환경(happy-dom)이 있어 본문에 직접 포커스를 준다.
    const { activeElement, body } = dialog.ownerDocument;
    if (activeElement instanceof HTMLElement && dialog.contains(activeElement)) {
      activeElement.blur();
      if (dialog.contains(dialog.ownerDocument.activeElement)) body.focus();
    }
    // 그 뒤로는 포커스가 다시 들어오지 않게 한다.
    dialog.inert = true;
  }, [present]);

  const dialog = (
    <motion.dialog
      ref={ref}
      {...motionProps}
      className={cx(styles.dialog, className)}
      role={alert ? 'alertdialog' : undefined}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      data-dismiss-on-backdrop={dismissOnBackdrop || undefined}
      data-closing={present ? undefined : ''}
      onClose={(event) => {
        // Ignore stale close events after StrictMode reopens the dialog.
        if (present && !cleaningUp.current && !event.currentTarget.open) onClose();
      }}
      onCancel={(event) => {
        event.preventDefault();
        if (present) onClose();
      }}
      onPointerDown={
        dismissOnBackdrop
          ? (event) => {
              if (event.isPrimary)
                pressedBackdrop.current = event.button === 0 && isBackdrop(event);
            }
          : undefined
      }
      onPointerCancel={() => {
        pressedBackdrop.current = false;
      }}
      onClick={
        dismissOnBackdrop
          ? (event) => {
              const shouldClose =
                present && pressedBackdrop.current && event.detail > 0 && isBackdrop(event);
              pressedBackdrop.current = false;
              if (shouldClose) onClose();
            }
          : undefined
      }
    >
      {children}
    </motion.dialog>
  );
  // 모달을 푼 뒤에는 ::backdrop 이 없어서, 어두운 바탕을 따로 그려 함께 사라지게 한다.
  return (
    <>
      {!present && (
        <motion.div
          className={styles.fadingBackdrop}
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
        />
      )}
      {dialog}
    </>
  );
}
