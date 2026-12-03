import { useQueryClient } from '@tanstack/react-query';
import {
  getGetRediscoveryCardsQueryKey,
  useApplyRediscoveryAction,
  useGetRediscoveryReport,
} from '@ziper/api';
import { errorMessage, isRejected } from '@ziper/api/http';
import type { RediscoveryActionRequestAction, RediscoveryCardResponse } from '@ziper/api/schemas';
import { useCallback, useEffect, useRef, useState } from 'react';
import { showToast } from '../../components';
import { saveCompletedToday } from './completed-today';

export type SwipeAction = Exclude<RediscoveryActionRequestAction, 'PURCHASE'>;
export type Decision = { card: RediscoveryCardResponse; action: RediscoveryActionRequestAction };
export type SessionSnapshot = {
  cards: readonly RediscoveryCardResponse[];
  index: number;
  applied: Decision[];
};

const UNDO_MS = 3_000;
const [rediscoveryKey] = getGetRediscoveryCardsQueryKey();

/**
 * 삭제·유지는 되돌릴 수 있게 3초 뒤에 보낸다. 다음 카드를 처리하거나 화면을 떠나면 바로 보낸다.
 * 구매 완료는 되돌리기가 없어 바로 보낸다.
 */
export function useRediscoverySession(start: SessionSnapshot) {
  const [cards] = useState(start.cards);
  const queryClient = useQueryClient();
  const { mutateAsync } = useApplyRediscoveryAction();
  const report = useGetRediscoveryReport();
  const [index, setIndex] = useState(start.index);
  const [pending, setPending] = useState<Decision | null>(null);
  const [applied, setApplied] = useState(start.applied);
  const [sending, setSending] = useState(0);
  const [purchasing, setPurchasing] = useState(false);
  const pendingRef = useRef<Decision | null>(null);
  const appliedRef = useRef(applied);
  // 다시 그려지기 전에 또 눌러도 같은 카드를 두 번 처리하지 않는다.
  const handled = useRef<RediscoveryCardResponse>(undefined);
  const inFlight = useRef(new Set<Promise<unknown>>());
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const send = useCallback(
    (decision: Decision) => {
      const apply = () => {
        appliedRef.current = [...appliedRef.current, decision];
        setApplied(appliedRef.current);
      };
      const request = mutateAsync({
        cardId: decision.card.cardId,
        data: { action: decision.action },
      })
        .then(
          () => {
            apply();
            return true;
          },
          (error: unknown) => {
            if (isRejected(error)) {
              showToast(errorMessage(error, '상품을 처리하지 못했어요.'));
            } else {
              // 응답을 못 받았어도 반영됐을 수 있어 리포트에는 넣는다.
              apply();
              showToast('처리 결과를 확인하지 못했어요. 보드에서 확인해 주세요.');
            }
            return false;
          },
        )
        .finally(() => {
          inFlight.current.delete(request);
          // 화면을 떠난 뒤에 끝나기도 하므로 effect 가 아니라 여기서 기록한다.
          const done =
            handled.current === cards.at(-1) && !pendingRef.current && inFlight.current.size === 0;
          if (done && appliedRef.current.length > 0) saveCompletedToday(appliedRef.current.length);
          setSending((count) => count - 1);
          void queryClient.invalidateQueries({
            predicate: (query) => query.queryKey[0] !== rediscoveryKey,
          });
        });
      inFlight.current.add(request);
      setSending((count) => count + 1);
      return request;
    },
    [cards, mutateAsync, queryClient],
  );

  const flush = useCallback(() => {
    clearTimeout(timer.current);
    const decision = pendingRef.current;
    if (!decision) return;
    pendingRef.current = null;
    setPending(null);
    void send(decision);
  }, [send]);

  function decide(action: SwipeAction) {
    const card = cards[index];
    if (!card || handled.current === card) return;
    handled.current = card;
    flush();
    pendingRef.current = { card, action };
    setPending(pendingRef.current);
    setIndex(index + 1);
    timer.current = setTimeout(flush, UNDO_MS);
  }

  /** 성공하면 다음 카드로 넘기지 않고, 이어서 볼 자리를 알려 준다. */
  async function purchase(onPurchased: (resume: SessionSnapshot) => void) {
    const card = cards[index];
    if (!card || handled.current === card) return;
    handled.current = card;
    flush();
    setPurchasing(true);
    const purchased = await send({ card, action: 'PURCHASE' });
    await Promise.all(inFlight.current);
    if (!mounted.current) return;
    setPurchasing(false);
    if (purchased) {
      onPurchased({ cards, index: index + 1, applied: appliedRef.current });
    } else {
      setIndex(index + 1);
    }
  }

  function undo() {
    if (!pendingRef.current) return;
    clearTimeout(timer.current);
    pendingRef.current = null;
    handled.current = undefined;
    setPending(null);
    setIndex((value) => value - 1);
  }

  useEffect(() => {
    mounted.current = true;
    const onHide = () => document.visibilityState === 'hidden' && flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', flush);
    return () => {
      mounted.current = false;
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);

  const finished = index >= cards.length;
  const settled = finished && !pending && sending === 0;
  const { mutate: requestReport, reset: resetReport } = report;
  useEffect(() => {
    if (!settled || applied.length === 0) return;
    requestReport({
      data: { items: applied.map(({ card, action }) => ({ cardId: card.cardId, action })) },
    });
    return resetReport;
  }, [settled, applied, requestReport, resetReport]);

  return {
    card: cards[index],
    next: cards[index + 1],
    index,
    total: cards.length,
    finished,
    pending,
    purchasing,
    decisions: pending ? [...applied, pending] : applied,
    deleteTotalPrice: report.data?.data.deleteTotalPrice,
    decide,
    purchase,
    undo,
  };
}
