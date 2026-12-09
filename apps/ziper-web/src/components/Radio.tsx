import type { InputHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';
import * as styles from './Radio.css';

type RadioProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  children?: ReactNode;
};

/** 여러 개 중 하나를 고르는 라디오(Figma "ZIPER / Radio"). 같은 name 으로 묶어 쓴다. */
export function Radio({ children, className, ...rest }: RadioProps) {
  return (
    <label className={cx(styles.root, className)}>
      <input type="radio" className={styles.input} {...rest} />
      <span className={styles.circle} aria-hidden />
      {children && <span className={styles.label}>{children}</span>}
    </label>
  );
}
