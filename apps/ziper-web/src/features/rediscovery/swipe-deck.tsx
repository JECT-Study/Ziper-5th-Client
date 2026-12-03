import type { RediscoveryCardResponse } from '@ziper/api/schemas';
import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { RediscoveryCard, type CardProgress } from './rediscovery-card';
import type { SwipeAction } from './use-rediscovery-session';
import * as styles from './rediscovery.css';

const COMMIT_RATIO = 0.25;
const FLICK_VELOCITY = 0.3;
const FLICK_DISTANCE = 40;
const DRAG_SLOP = 8;
const VERTICAL_FOLLOW = 0.25;

type Pose = { x: number; y: number };
type Exit = {
  id: number;
  card: RediscoveryCardResponse;
  progress: CardProgress;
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

const translate = ({ x, y }: Pose) => `translate3d(${x}px, ${y}px, 0)`;

type SwipeDeckProps = {
  card: RediscoveryCardResponse;
  next?: RediscoveryCardResponse;
  progress: CardProgress;
  disabled?: boolean;
  onDecide: (action: SwipeAction) => void;
};

export function SwipeDeck({ card, next, progress, disabled, onDecide }: SwipeDeckProps) {
  const top = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const exitId = useRef(0);
  const [exits, setExits] = useState<Exit[]>([]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    const element = top.current;
    if (!event.isPrimary || event.button !== 0 || !element || disabled) return;
    // 제자리로 돌아가는 중에 다시 잡으면 지금 위치에서 이어서 움직인다.
    const current = getComputedStyle(element).transform;
    const { e: x, f: y } = current === 'none' ? { e: 0, f: 0 } : new DOMMatrix(current);
    element.style.transition = 'none';
    element.style.transform = translate({ x, y });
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
    const element = top.current;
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
    element.style.transform = translate(state.pose);
  }

  function release(event: PointerEvent<HTMLDivElement>) {
    const state = drag.current;
    const element = top.current;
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
      setExits((list) => [
        ...list,
        { id: ++exitId.current, card, progress, from: state.pose, speed: Math.abs(velocity) },
      ]);
      onDecide(x < 0 ? 'DELETE' : 'KEEP');
      return;
    }
    element.style.transition = 'transform 240ms ease-out';
    element.style.transform = '';
  }

  return (
    <div className={styles.deck}>
      {next && (
        <div key={next.cardId} className={styles.nextCard} aria-hidden>
          <RediscoveryCard card={next} position={progress.position + 1} total={progress.total} />
        </div>
      )}
      <div
        key={card.cardId}
        ref={top}
        className={styles.topCard}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <RediscoveryCard card={card} {...progress} />
      </div>
      {exits.map((exit) => (
        <ExitingCard
          key={exit.id}
          exit={exit}
          onDone={() => setExits((list) => list.filter((item) => item !== exit))}
        />
      ))}
    </div>
  );
}

function ExitingCard({ exit, onDone }: { exit: Exit; onDone: () => void }) {
  const element = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useLayoutEffect(() => {
    const node = element.current!;
    const to = { x: Math.sign(exit.from.x) * window.innerWidth, y: exit.from.y };
    const distance = Math.abs(to.x - exit.from.x);
    const duration = Math.max(160, Math.min(320, distance / Math.max(exit.speed, 1.5)));
    const animation = node.animate(
      { transform: [translate(exit.from), translate(to)] },
      { duration, easing: 'ease-out', fill: 'forwards' },
    );
    animation.onfinish = () => done.current();
    return () => animation.cancel();
  }, [exit]);
  return (
    <div ref={element} className={styles.exitingCard} aria-hidden>
      <RediscoveryCard card={exit.card} {...exit.progress} />
    </div>
  );
}
