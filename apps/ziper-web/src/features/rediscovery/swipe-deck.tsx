import type { RediscoveryActionRequestAction, RediscoveryCardResponse } from '@ziper/api/schemas';
import { useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { cx } from '../../components/cx';
import { RediscoveryCard, type CardProgress } from './rediscovery-card';
import type { SwipeAction } from './use-rediscovery-session';
import * as styles from './rediscovery.css';

const COMMIT_RATIO = 0.25;
const FLICK_VELOCITY = 0.3;
const FLICK_DISTANCE = 40;
const DRAG_SLOP = 8;
const VERTICAL_FOLLOW = 0.25;
const TILT_DEG_PER_PX = 0.025;

type Pose = { x: number; y: number };
type Exit = {
  id: number;
  card: RediscoveryCardResponse;
  progress: CardProgress;
  action: RediscoveryActionRequestAction;
  from: Pose;
  speed: number;
};
type Drag = {
  id: number;
  startX: number;
  startY: number;
  pose: Pose;
  dragging: boolean;
  samples: { x: number; t: number }[];
};

const toTransform = ({ x, y }: Pose) =>
  `translate3d(${x}px, ${y}px, 0) rotate(${x * TILT_DEG_PER_PX}deg)`;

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
  card?: RediscoveryCardResponse;
  next?: RediscoveryCardResponse;
  progress: CardProgress;
  /** 되돌린 카드. 나간 쪽에서 다시 들어온다. */
  restored?: RediscoveryCardResponse;
  exits: readonly Exit[];
  onSwipe: (action: SwipeAction, from: Pose, speed: number) => void;
  onExited: (id: number) => void;
};

export function SwipeDeck({
  card,
  next,
  progress,
  restored,
  exits,
  onSwipe,
  onExited,
}: SwipeDeckProps) {
  return (
    <div className={cx(styles.deck, !card && styles.deckDone)}>
      {next && (
        <DeckCard
          key={next.cardId}
          card={next}
          progress={{ ...progress, position: progress.position + 1 }}
        />
      )}
      {card && (
        <DeckCard
          key={card.cardId}
          active
          card={card}
          progress={progress}
          restored={card === restored}
          onSwipe={onSwipe}
        />
      )}
      {exits.map((exit) => (
        <div
          key={exit.id}
          className={styles.exitingCard}
          style={exitStyle(exit)}
          onAnimationEnd={() => onExited(exit.id)}
          aria-hidden
        >
          <RediscoveryCard card={exit.card} {...exit.progress} />
        </div>
      ))}
    </div>
  );
}

type DeckCardProps = {
  card: RediscoveryCardResponse;
  progress: CardProgress;
  active?: boolean;
  restored?: boolean;
  onSwipe?: SwipeDeckProps['onSwipe'];
};

/** 끄는 상태를 카드마다 따로 두어, 잡은 카드가 바뀌면 다음 카드로 이어지지 않는다. */
function DeckCard({ card, progress, active, restored, onSwipe }: DeckCardProps) {
  const root = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const element = root.current;
    if (!event.isPrimary || event.button !== 0 || !element || !active) return;
    // 제자리로 돌아가는 중에 다시 잡으면 지금 위치에서 이어서 움직인다.
    const current = getComputedStyle(element).transform;
    const { e: x, f: y } = current === 'none' ? { e: 0, f: 0 } : new DOMMatrix(current);
    element.style.animation = 'none';
    element.style.transition = 'none';
    element.style.transform = toTransform({ x, y });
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
    if (!state || state.id !== event.pointerId || !element) return;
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
    element.style.transform = toTransform(state.pose);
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
      onSwipe?.(x < 0 ? 'DELETE' : 'KEEP', state.pose, Math.abs(velocity));
    }
    element.style.transition = '';
    element.style.transform = '';
  }

  return (
    <div
      ref={root}
      className={cx(active ? styles.topCard : styles.nextCard, restored && styles.restoredCard)}
      aria-hidden={!active}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <RediscoveryCard card={card} {...progress} />
    </div>
  );
}

function exitStyle({ action, from, speed }: Exit) {
  if (action === 'PURCHASE') {
    // 13px 는 덱 위 여백.
    return {
      '--from': 'none',
      '--to': 'translate3d(0, calc(-100% - 13px), 0)',
      '--duration': '320ms',
    } as CSSProperties;
  }
  // 기울어진 모서리까지 나가도록 화면보다 조금 더 민다.
  const x = window.innerWidth * (action === 'DELETE' ? -1.2 : 1.2);
  const duration = Math.max(180, Math.min(320, Math.abs(x - from.x) / Math.max(speed, 1.5)));
  return {
    '--from': toTransform(from),
    '--to': toTransform({ x, y: from.y }),
    '--duration': `${duration}ms`,
  } as CSSProperties;
}
