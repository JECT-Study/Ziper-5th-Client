import type { RediscoveryActionRequestAction, RediscoveryCardResponse } from '@ziper/api/schemas';
import {
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type RefObject,
} from 'react';
import { cx } from '../../components/cx';
import { RediscoveryCard, type CardProgress } from './rediscovery-card';
import { useBackSwipeGuard } from './use-back-swipe-guard';
import type { Decision, SwipeAction } from './use-rediscovery-session';
import * as styles from './rediscovery.css';

const COMMIT_RATIO = 0.25;
const FLICK_VELOCITY = 0.3;
const FLICK_DISTANCE = 40;
const DRAG_SLOP = 8;
const VERTICAL_FOLLOW = 0.25;
const DROP_PX = 30;

type Pose = { x: number; y: number };
/** 손을 뗀 순간. 버튼으로 처리하면 없다. */
export type Release = { pose: Pose; swipe: number; speed: number };
type Exit = {
  id: number;
  card: RediscoveryCardResponse;
  progress: CardProgress;
  action: RediscoveryActionRequestAction;
  height: number;
  release?: Release;
};
type Drag = {
  id: number;
  startX: number;
  startY: number;
  pose: Pose;
  dragging: boolean;
  samples: { x: number; t: number }[];
};

/** 민 정도. 삭제 쪽 끝이 -1, 유지 쪽 끝이 1. */
export const swipeProgress = (x: number, width: number) =>
  Math.max(-1, Math.min(1, x / (width * COMMIT_RATIO)));

const toTransform = ({ x, y }: Pose, swipe: number) =>
  `translate3d(${x}px, ${y + DROP_PX * Math.abs(swipe)}px, 0) rotate(${4 * swipe}deg)`;

const sideOf = (action: RediscoveryActionRequestAction) => (action === 'DELETE' ? -1 : 1);
// 기울어진 모서리까지 나가도록 더 민다.
const outside = (action: RediscoveryActionRequestAction) =>
  window.innerWidth * 1.2 * sideOf(action);

export function useCardExits() {
  const [exits, setExits] = useState<readonly Exit[]>([]);
  const lastId = useRef(0);
  function addExit(exit: Omit<Exit, 'id'>) {
    const id = ++lastId.current;
    setExits((list) => [...list, { ...exit, id }]);
  }
  const removeExit = (id: number) => setExits((list) => list.filter((exit) => exit.id !== id));
  return { exits, addExit, removeExit };
}

type SwipeDeckProps = {
  ref: RefObject<HTMLDivElement | null>;
  card?: RediscoveryCardResponse;
  next?: RediscoveryCardResponse;
  progress: CardProgress;
  /** 되돌린 카드. 나간 쪽에서 다시 들어온다. */
  restored?: Decision;
  exits: readonly Exit[];
  onSwipe: (action: SwipeAction, release: Release) => void;
  onExited: (id: number) => void;
};

export function SwipeDeck({
  ref,
  card,
  next,
  progress,
  restored,
  exits,
  onSwipe,
  onExited,
}: SwipeDeckProps) {
  useLayoutEffect(() => settle(ref.current), [ref, card]);
  useBackSwipeGuard(ref);

  return (
    <div ref={ref} className={cx(styles.deck, !card && styles.deckDone)}>
      {next && (
        <DeckCard
          key={next.cardId}
          deck={ref}
          card={next}
          progress={{ ...progress, position: progress.position + 1 }}
        />
      )}
      {card && (
        <DeckCard
          key={card.cardId}
          active
          deck={ref}
          card={card}
          progress={progress}
          restored={card === restored?.card ? restored : undefined}
          onSwipe={onSwipe}
        />
      )}
      {exits.map((exit) => (
        <div
          key={exit.id}
          className={cx(
            styles.exitingCard,
            !exit.release && exit.action !== 'PURCHASE' && styles.thrownCard,
          )}
          style={exitStyle(exit)}
          onAnimationEnd={(event) => event.target === event.currentTarget && onExited(exit.id)}
          aria-hidden
        >
          <SwipeSurface active card={exit.card} progress={exit.progress} />
        </div>
      ))}
    </div>
  );
}

function settle(deck: HTMLDivElement | null) {
  deck?.removeAttribute('data-dragging');
  deck?.style.removeProperty('--swipe');
}

type SwipeSurfaceProps = {
  card: RediscoveryCardResponse;
  progress: CardProgress;
  active?: boolean;
};

/** 맨 위로 올라와도 카드는 다시 만들지 않고 띠만 더한다. */
function SwipeSurface({ card, progress, active }: SwipeSurfaceProps) {
  return (
    <>
      {active && (
        <>
          <span className={styles.band.DELETE} aria-hidden>
            삭제
          </span>
          <span className={styles.band.KEEP} aria-hidden>
            유지
          </span>
        </>
      )}
      <RediscoveryCard card={card} {...progress} />
      {active && (
        <>
          <span className={styles.edge.DELETE} />
          <span className={styles.edge.KEEP} />
        </>
      )}
    </>
  );
}

type DeckCardProps = SwipeSurfaceProps & {
  deck: RefObject<HTMLDivElement | null>;
  restored?: Decision;
  onSwipe?: SwipeDeckProps['onSwipe'];
};

/** 끄는 상태를 카드마다 따로 두어, 잡은 카드가 바뀌면 다음 카드로 이어지지 않는다. */
function DeckCard({ deck, card, progress, active, restored, onSwipe }: DeckCardProps) {
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  function follow(element: HTMLDivElement, pose: Pose) {
    const swipe = swipeProgress(pose.x, element.offsetWidth);
    element.style.transform = toTransform(pose, swipe);
    deck.current?.style.setProperty('--swipe', String(swipe));
  }

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const element = root.current;
    if (!event.isPrimary || event.button !== 0 || !element || !active) return;
    // 제자리로 돌아가는 중에 다시 잡으면 지금 위치에서 이어서 움직인다.
    const current = getComputedStyle(element).transform;
    const { e: x, f } = current === 'none' ? { e: 0, f: 0 } : new DOMMatrix(current);
    const y = f - DROP_PX * Math.abs(swipeProgress(x, element.offsetWidth));
    element.style.animation = 'none';
    deck.current?.setAttribute('data-dragging', '');
    follow(element, { x, y });
    drag.current = {
      id: event.pointerId,
      startX: event.clientX - x,
      startY: event.clientY - y / VERTICAL_FOLLOW,
      pose: { x, y },
      dragging: false,
      samples: [{ x: event.clientX, t: event.timeStamp }],
    };
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const element = root.current;
    if (!active || !state || state.id !== event.pointerId || !element) return;
    const dx = event.clientX - state.startX;
    const dy = event.clientY - state.startY;
    if (!state.dragging) {
      if (Math.abs(dx) < DRAG_SLOP && Math.abs(dy) < DRAG_SLOP) return;
      state.dragging = true;
      element.setPointerCapture(event.pointerId);
    }
    state.pose = { x: dx, y: dy * VERTICAL_FOLLOW };
    state.samples.push({ x: event.clientX, t: event.timeStamp });
    if (state.samples.length > 6) state.samples.shift();
    follow(element, state.pose);
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const element = root.current;
    if (!state || state.id !== event.pointerId) return;
    drag.current = null;
    if (!element) return;
    const recent = state.samples.filter((sample) => event.timeStamp - sample.t < 100);
    const first = recent[0] ?? state.samples[0];
    const velocity =
      event.timeStamp > first.t ? (event.clientX - first.x) / (event.timeStamp - first.t) : 0;
    const { x } = state.pose;
    const flick =
      Math.abs(velocity) > FLICK_VELOCITY &&
      Math.abs(x) > FLICK_DISTANCE &&
      Math.sign(velocity) === Math.sign(x);
    if (
      state.dragging &&
      event.type === 'pointerup' &&
      (Math.abs(x) > element.offsetWidth * COMMIT_RATIO || flick)
    ) {
      const swipe = swipeProgress(x, element.offsetWidth);
      onSwipe?.(x < 0 ? 'DELETE' : 'KEEP', { pose: state.pose, swipe, speed: Math.abs(velocity) });
    }
    element.style.transform = '';
    settle(deck.current);
  }

  return (
    <div
      ref={root}
      className={cx(active ? styles.topCard : styles.nextCard, restored && styles.restoredCard)}
      style={
        restored &&
        ({
          '--from': toTransform({ x: outside(restored.action), y: 0 }, sideOf(restored.action)),
        } as CSSProperties)
      }
      aria-hidden={!active}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <SwipeSurface active={active} card={card} progress={progress} />
    </div>
  );
}

function exitStyle({ action, height, release }: Exit): CSSProperties {
  if (action === 'PURCHASE') {
    return {
      height,
      '--swipe': 0,
      '--from': 'none',
      '--to': 'translate3d(0, calc(-100% - 13px), 0)', // 13px 는 덱 위 여백.
      '--duration': '320ms',
    } as CSSProperties;
  }
  const { pose, swipe } = release ?? { pose: { x: 0, y: 0 }, swipe: sideOf(action) };
  const x = outside(action);
  const duration = release
    ? Math.max(180, Math.min(320, Math.abs(x - pose.x) / Math.max(release.speed, 1.5)))
    : 320;
  return {
    height,
    '--swipe': swipe,
    '--from': toTransform(pose, swipe),
    '--armed': toTransform({ x: window.innerWidth * COMMIT_RATIO * swipe, y: 0 }, swipe),
    '--to': toTransform({ x, y: pose.y }, swipe),
    '--duration': `${duration}ms`,
  } as CSSProperties;
}
