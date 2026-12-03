import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useGetRediscoveryCards } from '@ziper/api';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import completeCheck from '../../assets/rediscovery/complete-check.svg';
import { usePlatform } from '../../bridge/provider';
import { BottomNavigation, Button, HeaderSub, showToast } from '../../components';
import { cx } from '../../components/cx';
import { useTabNavigation } from '../../shared/use-tab-navigation';
import { purchasesEnabled } from '../product-detail/purchases';
import { RediscoveryCardSkeleton } from './rediscovery-card';
import { RediscoveryResult, SessionReport } from './rediscovery-result';
import { SwipeDeck } from './swipe-deck';
import { loadGuideSeen, SwipeGuide } from './swipe-guide';
import {
  useRediscoverySession,
  type Decision,
  type SessionSnapshot,
  type SwipeAction,
} from './use-rediscovery-session';
import * as styles from './rediscovery.css';

const RESUME_KEY = ['rediscovery-resume'];

/** 구매 완료 목록에 다녀오는 동안 둔 자리. 날이 바뀌면 새로 시작한다. */
function loadResume(queryClient: QueryClient) {
  const state = queryClient.getQueryState<SessionSnapshot>(RESUME_KEY);
  const today = new Date().toDateString();
  return state && new Date(state.dataUpdatedAt).toDateString() === today ? state.data : undefined;
}

export function RediscoveryScreen() {
  const { platform, status } = usePlatform();
  const selectTab = useTabNavigation();
  const queryClient = useQueryClient();
  const [resume] = useState(() => loadResume(queryClient));
  useEffect(() => {
    queryClient.removeQueries({ queryKey: RESUME_KEY });
  }, [queryClient]);
  // 처리 중에 순서가 바뀌지 않도록 다시 불러오지 않는다.
  const query = useGetRediscoveryCards({
    query: {
      enabled: !resume,
      staleTime: Infinity,
      gcTime: 0,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  });
  const cards = query.data?.data.cards;
  const start = resume ?? (cards?.length ? { cards, index: 0, applied: [] } : null);

  return (
    <main className={styles.page}>
      <HeaderSub title="재발견" className={styles.header} />
      {start ? (
        <Session start={start} />
      ) : cards ? (
        <RediscoveryResult
          icon={
            <span className={styles.emptyIcon} aria-hidden>
              —
            </span>
          }
          title={'아직 재발견할\n상품이 없어요'}
          onHome={() => selectTab('home')}
          onBoards={() => selectTab('board')}
        >
          <p className={styles.emptyText}>
            {'저장 후 14일이 지난 미조회 상품이\n생기면 여기서 다시 살펴볼 수 있어요.'}
          </p>
        </RediscoveryResult>
      ) : query.isError ? (
        <div className={styles.status}>
          <p role="alert">재발견할 상품을 불러오지 못했어요.</p>
          <Button variant="secondary" size="small" onClick={() => void query.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <div className={styles.body} aria-busy="true">
          <div className={styles.deck}>
            <RediscoveryCardSkeleton />
          </div>
          <Actions />
        </div>
      )}
      <BottomNavigation
        active="rediscover"
        onSelect={selectTab}
        onAdd={
          status === 'initializing'
            ? undefined
            : () => void platform.navigation.push('/products/new').catch(() => {})
        }
      />
    </main>
  );
}

function Session({ start }: { start: SessionSnapshot }) {
  const selectTab = useTabNavigation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const session = useRediscoverySession(start);
  const [guide, setGuide] = useState(() => !session.finished && !loadGuideSeen());

  const closeGuide = useCallback(() => setGuide(false), []);

  function openPurchased(resume: SessionSnapshot) {
    showToast('1개 상품을 구매 완료 목록으로 이동했어요', { compact: true });
    // 보는 화면이 없는 캐시는 5분 뒤 지워지므로 그러지 않게 한다.
    queryClient.setQueryDefaults(RESUME_KEY, { gcTime: Infinity });
    queryClient.setQueryData(RESUME_KEY, resume);
    void navigate({
      to: '/boards/purchased',
      search: { sort: undefined },
      state: { fromRediscovery: true },
    });
  }

  const snackbar = session.pending && (
    <div key={session.pending.card.cardId} className={styles.snackbar} role="status">
      <span>{describe(session.pending)}</span>
      <button type="button" className={styles.undoButton} onClick={session.undo}>
        되돌리기
      </button>
    </div>
  );

  if (session.finished) {
    return (
      <div className={styles.body}>
        <RediscoveryResult
          icon={<img className={styles.completeIcon} src={completeCheck} alt="" />}
          title="오늘의 위시 정리를 마쳤어요"
          onHome={() => selectTab('home')}
          onBoards={() => selectTab('board')}
        >
          <SessionReport
            decisions={session.decisions}
            deleteTotalPrice={session.deleteTotalPrice}
          />
        </RediscoveryResult>
        <div className={styles.resultSnackbar}>{snackbar}</div>
      </div>
    );
  }

  return (
    <div className={styles.body}>
      <SwipeDeck
        card={session.card!}
        next={session.next}
        progress={{ position: session.index + 1, total: session.total }}
        disabled={session.purchasing}
        onDecide={session.decide}
      />
      {guide && <SwipeGuide onClose={closeGuide} />}
      <Actions
        aboveGuide={guide}
        purchasing={session.purchasing}
        onDecide={session.decide}
        onPurchase={() => void session.purchase(openPurchased)}
      >
        {snackbar}
      </Actions>
    </div>
  );
}

type ActionsProps = {
  aboveGuide?: boolean;
  purchasing?: boolean;
  onDecide?: (action: SwipeAction) => void;
  onPurchase?: () => void;
  children?: ReactNode;
};

function Actions({ aboveGuide, purchasing = false, onDecide, onPurchase, children }: ActionsProps) {
  const disabled = !onDecide || purchasing;
  return (
    <div className={cx(styles.actions, aboveGuide && styles.actionsAboveGuide)}>
      {children}
      <Button
        variant="secondary"
        className={styles.deleteAction}
        disabled={disabled}
        onClick={() => onDecide?.('DELETE')}
      >
        삭제
      </Button>
      {/* 구매 완료 목록 API(JEC-79)가 배포되기 전에는 숨긴다. */}
      {purchasesEnabled && (
        <Button
          variant="secondary"
          className={styles.action}
          disabled={disabled}
          loading={purchasing}
          onClick={onPurchase}
        >
          구매 완료
        </Button>
      )}
      <Button className={styles.action} disabled={disabled} onClick={() => onDecide?.('KEEP')}>
        유지
      </Button>
    </div>
  );
}

function describe({ card, action }: Decision) {
  return `${card.savedBoardCount}개 보드${action === 'DELETE' ? '에서 삭제' : '에 유지'}했어요`;
}
