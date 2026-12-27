import { useIsMutating } from '@tanstack/react-query';
import { getApplyRediscoveryActionMutationKey, useGetRediscoveryCards } from '@ziper/api';
import type { RediscoveryActionRequestAction, RediscoveryCardResponse } from '@ziper/api/schemas';
import { AnimatePresence } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import completeCheck from '../../assets/rediscovery/complete-check.svg';
import { usePlatform } from '../../bridge/provider';
import { BottomNavigation, Button, HeaderSub } from '../../components';
import { cx } from '../../components/cx';
import { trackRediscoveryView } from '../../shared/analytics';
import { useTabNavigation } from '../../shared/use-tab-navigation';
import { RediscoveryCardSkeleton } from './rediscovery-card';
import { RediscoveryResult, SessionReport } from './rediscovery-result';
import { SwipeDeck, useCardExits, type Release } from './swipe-deck';
import { GUIDE_HIDDEN, SwipeGuide } from './swipe-guide';
import { UndoSlot } from './undo-slot';
import { useRediscoverySession } from './use-rediscovery-session';
import * as styles from './rediscovery.css';

export function RediscoveryScreen() {
  const { platform, status } = usePlatform();
  const selectTab = useTabNavigation();
  const pendingActions = useIsMutating({ mutationKey: getApplyRediscoveryActionMutationKey() });
  const [cards, setCards] = useState<readonly RediscoveryCardResponse[]>();
  const query = useGetRediscoveryCards({
    query: {
      enabled: !cards && pendingActions === 0,
      select: ({ data }) => data.cards,
      staleTime: 5_000,
      gcTime: 5_000,
    },
  });
  // 세션을 시작하면 캐시가 만료돼도 카드 순서를 유지한다.
  if (query.isEnabled && !query.isStale && query.data) setCards(query.data);

  useEffect(() => {
    if (cards) trackRediscoveryView(cards.length);
  }, [cards]);

  return (
    <main className={styles.page}>
      <HeaderSub title="재발견" className={styles.header} />
      {cards?.length ? (
        <Session cards={cards} />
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
      ) : query.isEnabled && query.isError ? (
        <div className={styles.status}>
          <p role="alert">재발견할 상품을 불러오지 못했어요.</p>
          <Button variant="secondary" size="small" onClick={() => void query.refetch()}>
            다시 시도
          </Button>
        </div>
      ) : (
        <div className={cx(styles.body, styles.loading)} aria-busy="true">
          <div className={styles.deck}>
            <RediscoveryCardSkeleton />
          </div>
          <div className={styles.undoSlot} />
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

function Session({ cards }: { cards: readonly RediscoveryCardResponse[] }) {
  const selectTab = useTabNavigation();
  const session = useRediscoverySession(cards);
  const deck = useRef<HTMLDivElement>(null);
  const progress = { position: session.index + 1, total: session.total };
  const { exits, addExit, removeExit } = useCardExits();
  const [guide, setGuide] = useState<'open' | 'closing' | 'closed'>(() =>
    localStorage.getItem(GUIDE_HIDDEN) ? 'closed' : 'open',
  );

  const closeGuide = useCallback(() => setGuide('closing'), []);

  function decide(action: RediscoveryActionRequestAction, release?: Release) {
    const { card } = session;
    const height = deck.current?.offsetHeight ?? 0;
    if (!card || !session.decide(action)) return;
    addExit({ card, progress, action, height, release });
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
        ref={deck}
        card={session.card}
        next={session.next}
        progress={progress}
        restored={session.restored}
        exits={exits}
        onSwipe={decide}
        onExited={removeExit}
      />
      <AnimatePresence onExitComplete={() => setGuide('closed')}>
        {guide === 'open' && <SwipeGuide onClose={closeGuide} />}
      </AnimatePresence>
      {!session.finished && (
        <>
          <UndoSlot pending={session.pending} restored={session.restored} onUndo={session.undo} />
          <Actions aboveGuide={guide !== 'closed'} onDecide={decide} />
        </>
      )}
    </div>
  );
}

type ActionsProps = {
  aboveGuide?: boolean;
  onDecide?: (action: RediscoveryActionRequestAction) => void;
};

function Actions({ aboveGuide, onDecide }: ActionsProps) {
  const disabled = !onDecide;
  return (
    <div className={cx(styles.actions, aboveGuide && styles.actionsAboveGuide)}>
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
        onClick={() => onDecide?.('PURCHASE')}
      >
        구매 완료
      </Button>
      <Button className={styles.action} disabled={disabled} onClick={() => onDecide?.('KEEP')}>
        유지
      </Button>
    </div>
  );
}
