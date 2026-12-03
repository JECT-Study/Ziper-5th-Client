import type { ReactNode } from 'react';
import { Button, ButtonGroup } from '../../components';
import type { Decision } from './use-rediscovery-session';
import * as styles from './rediscovery.css';

const won = new Intl.NumberFormat('ko-KR');

type RediscoveryResultProps = {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  onHome: () => void;
  onBoards: () => void;
};

/** 모두 처리했거나(Figma "RQ-RED-E8" 1162:12243) 대상이 없을 때(Figma "G-7" 561:3049)의 화면 */
export function RediscoveryResult({
  icon,
  title,
  children,
  onHome,
  onBoards,
}: RediscoveryResultProps) {
  return (
    <div className={styles.result}>
      <div className={styles.resultHead}>
        {icon}
        <h2 className={styles.resultTitle}>{title}</h2>
      </div>
      {children}
      <ButtonGroup layout="split">
        <Button variant="secondary" onClick={onBoards}>
          보드 보러 가기
        </Button>
        <Button onClick={onHome}>홈으로</Button>
      </ButtonGroup>
    </div>
  );
}

type SessionReportProps = { decisions: readonly Decision[]; deleteTotalPrice?: number };

export function SessionReport({ decisions, deleteTotalPrice }: SessionReportProps) {
  const of = (action: Decision['action']) => decisions.filter((d) => d.action === action);
  // 서버 집계가 오기 전에는 저장한 가격으로 먼저 보여준다.
  const amount = deleteTotalPrice ?? of('DELETE').reduce((sum, { card }) => sum + card.price, 0);

  return (
    <section className={styles.report}>
      <p className={styles.reportCounts}>
        {`${decisions.length}개 처리 · 구매 ${of('PURCHASE').length} / 유지 ${of('KEEP').length} / 삭제 ${of('DELETE').length}`}
      </p>
      <p className={styles.reportAmount}>
        정리한 위시 금액 <span className={styles.reportPrice}>{won.format(amount)}원</span>
      </p>
    </section>
  );
}
