import { useIsMutating, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { getApplyRediscoveryActionMutationKey, useGetRediscoveryCards } from '@ziper/api';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import completeCheck from '../../assets/rediscovery/complete-check.svg';
import { usePlatform } from '../../bridge/provider';
import { BottomNavigation, Button, HeaderSub, showToast } from '../../components';
import { cx } from '../../components/cx';
import { trackRediscoveryView } from '../../shared/analytics';
import { useTabNavigation } from '../../shared/use-tab-navigation';
import { RediscoveryCardSkeleton } from './rediscovery-card';
import { RediscoveryResult, SessionReport } from './rediscovery-result';
import { saveResume, useResume } from './session-resume';
import { SwipeDeck, useCardExits } from './swipe-deck';
import { loadGuideSeen, SwipeGuide } from './swipe-guide';
import {
  useRediscoverySession,
  type SessionSnapshot,
  type SwipeAction,
} from './use-rediscovery-session';
import * as styles from './rediscovery.css';

export function RediscoveryScreen() {
  const { platform, status } = usePlatform();
  const selectTab = useTabNavigation();
  const resume = useResume();
  const pending = useIsMutating({ mutationKey: getApplyRediscoveryActionMutationKey() });
  const [cards, setCards] = useState<SessionSnapshot['cards']>();
  // 이전 탭에서 보낸 결정이 반영된 뒤에만 새 세션을 시작한다.
  const enabled = !resume && !cards && !pending;
  const query = useGetRediscoveryCards({
    query: {
      enabled,
      staleTime: 5_000,
      gcTime: 5_000,
    },
  });
  // 재조회 중인 이전 목록은 건너뛰고, 시작한 세션의 순서는 고정한다.
  useEffect(() => {
    if (!enabled || !query.isSuccess || query.fetchStatus !== 'idle') return;
    setCards(query.data.data.cards);
    trackRediscoveryView(query.data.data.cards.length);
  }, [enabled, query.isSuccess, query.fetchStatus, query.data]);
  const start = resume ?? (cards?.length ? { cards, index: 0, sent: [] } : null);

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
      ) : enabled && query.isError ? (
        <div className={styles.status}>
          <p role="alert">재발견할 상품을 불러오지 못했어요.</p>
          <Button variant="secondary" size="small" onClick={() => void query.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <div className={styles.loading} aria-busy="true">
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
  const progress = { position: session.index + 1, total: session.total };
  const { exits, addExit, removeExit } = useCardExits();
  const [guide, setGuide] = useState(() => !session.finished && !loadGuideSeen());

  const closeGuide = useCallback(() => setGuide(false), []);

  function openPurchased(resume: SessionSnapshot) {
    showToast('1개 상품을 구매 완료 목록으로 이동했어요', { compact: true });
    saveResume(queryClient, resume);
    void navigate({
      to: '/boards/purchased',
      search: { sort: undefined },
      state: { fromRediscovery: true },
    });
  }

  function swipe(action: SwipeAction, from = { x: 0, y: 0 }, speed = 0) {
    const { card } = session;
    if (!card || !session.decide(action)) return;
    addExit({ card, progress, action, from, speed });
  }

  return (
    <div className={styles.body}>
      {session.finished && (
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
      )}
      <SwipeDeck
        card={session.card}
        next={session.next}
        progress={progress}
        restored={session.restored}
        exits={exits}
        disabled={session.purchasing}
        onSwipe={swipe}
        onExited={removeExit}
      />
      {guide && <SwipeGuide onClose={closeGuide} />}
      {!session.finished && (
        <Actions
          aboveGuide={guide}
          purchasing={session.purchasing}
          onDecide={swipe}
          onPurchase={() => void session.purchase(openPurchased)}
        >
          {session.pending && (
            <div key={session.pending.card.cardId} className={styles.snackbar} role="status">
              <span>{session.pending.card.savedBoardCount}개 보드에서 삭제했어요</span>
              <button type="button" className={styles.undoButton} onClick={session.undo}>
                되돌리기
              </button>
            </div>
          )}
        </Actions>
      )}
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
      <Button
        variant="secondary"
        className={styles.action}
        disabled={disabled}
        loading={purchasing}
        onClick={onPurchase}
      >
        구매 완료
      </Button>
      <Button className={styles.action} disabled={disabled} onClick={() => onDecide?.('KEEP')}>
        유지
      </Button>
    </div>
  );
}
