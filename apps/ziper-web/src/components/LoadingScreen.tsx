import { cx } from './cx';
import { Spinner } from './Icon';
import * as styles from './LoadingScreen.css';

type LoadingScreenProps = {
  message: string;
  description?: string;
  /** 뒤 화면을 흰 바탕으로 덮고 누르지 못하게 막는다. */
  cover?: boolean;
};

/** 화면 전체를 불러오는 동안 보여준다. (Figma "spinner" 727:4340) */
export function LoadingScreen({ message, description, cover = false }: LoadingScreenProps) {
  return (
    <div className={cx(styles.screen, cover && styles.cover)} role="status">
      {/* 아래 문구가 이미 로딩을 알리므로 스피너는 보조기기에서 숨긴다. */}
      <span className={styles.spinner} aria-hidden="true">
        <Spinner size={48} />
      </span>
      <p className={styles.message}>
        {message}
        {description && <span className={styles.description}>{description}</span>}
      </p>
    </div>
  );
}
