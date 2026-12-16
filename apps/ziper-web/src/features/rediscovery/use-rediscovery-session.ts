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
import { trackRediscoverySwipe } from '../../shared/analytics';
import { currentUserId, saveCompletedToday } from './completed-today';

export type SwipeAction = Exclude<RediscoveryActionRequestAction, 'PURCHASE'>;
export type Decision = { card: RediscoveryCardResponse; action: RediscoveryActionRequestAction };
export type SessionSnapshot = {
  cards: readonly RediscoveryCardResponse[];
  index: number;
  sent: Decision[];
};

const UNDO_MS = 3_000;
const [rediscoveryKey] = getGetRediscoveryCardsQueryKey();

/**
 * 삭제는 되돌릴 수 있게 3초 뒤에 보낸다. 다음 카드를 처리하거나 화면을 떠나면 바로 보낸다.
 * 되돌리기가 없는 유지·구매 완료와 마지막 카드는 바로 보낸다.
 */
export function useRediscoverySession(start: SessionSnapshot) {
  const [cards] = useState(start.cards);
  const queryClient = useQueryClient();
  const { mutateAsync } = useApplyRediscoveryAction();
  const report = useGetRediscoveryReport();
  const [index, setIndex] = useState(start.index);
  const [pending, setPending] = useState<Decision | null>(null);
  const [sent, setSent] = useState(start.sent);
  const [settled, setSettled] = useState(start.index >= start.cards.length);
  const [userId] = useState(currentUserId);
  const [restored, setRestored] = useState<RediscoveryCardResponse>();
  const [purchasing, setPurchasing] = useState(false);
  const pendingRef = useRef<Decision | null>(null);
  const sentRef = useRef(sent);
  // 다시 그려지기 전에 또 눌러도 같은 카드를 두 번 처리하지 않는다.
  const handled = useRef<RediscoveryCardResponse>(undefined);
  const inFlight = useRef(new Set<Promise<unknown>>());
  const mounted = useRef(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const send = useCallback(
    (decision: Decision) => {
      const update = (decisions: Decision[]) => {
        sentRef.current = decisions;
        setSent(decisions);
      };
      update([...sentRef.current, decision]);
      trackRediscoverySwipe(decision.action);
      const request = mutateAsync({
        cardId: decision.card.cardId,
        data: { action: decision.action },
      })
        .then(
          () => true,
          (error: unknown) => {
            if (isRejected(error)) {
              update(sentRef.current.filter((item) => item !== decision));
              showToast(errorMessage(error, '상품을 처리하지 못했어요.'));
            } else {
              // 응답을 못 받았어도 반영됐을 수 있어 리포트에 남긴다.
              showToast('처리 결과를 확인하지 못했어요. 보드에서 확인해 주세요.');
            }
            return false;
          },
        )
        .finally(() => {
          inFlight.current.delete(request);
          // 화면을 떠난 뒤에 끝나기도 하므로 effect 가 아니라 여기서 기록한다.
          if (handled.current === cards.at(-1) && inFlight.current.size === 0) {
            setSettled(true);
            if (sentRef.current.length > 0 && userId === currentUserId()) {
              saveCompletedToday(sentRef.current.length);
            }
          }
          void queryClient.invalidateQueries({
            predicate: (query) => query.queryKey[0] !== rediscoveryKey,
          });
        });
      inFlight.current.add(request);
      return request;
    },
    [cards, userId, mutateAsync, queryClient],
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
    if (!card || handled.current === card) return false;
    handled.current = card;
    flush();
    if (action === 'DELETE' && index + 1 < cards.length) {
      pendingRef.current = { card, action };
      setPending(pendingRef.current);
      timer.current = setTimeout(flush, UNDO_MS);
    } else {
      void send({ card, action });
    }
    setRestored(undefined);
    setIndex(index + 1);
    return true;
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
      onPurchased({ cards, index: index + 1, sent: sentRef.current });
    } else {
      setIndex(index + 1);
    }
  }

  function undo() {
    if (!pendingRef.current) return;
    setRestored(pendingRef.current.card);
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
  const { mutate: requestReport, reset: resetReport } = report;
  useEffect(() => {
    if (!finished || !settled || sent.length === 0) return;
    requestReport({
      data: { items: sent.map(({ card, action }) => ({ cardId: card.cardId, action })) },
    });
    return resetReport;
  }, [finished, settled, sent, requestReport, resetReport]);

  return {
    card: cards[index],
    next: cards[index + 1],
    index,
    total: cards.length,
    finished,
    pending,
    restored,
    purchasing,
    decisions: sent,
    deleteTotalPrice: report.data?.data.deleteTotalPrice,
    decide,
    purchase,
    undo,
  };
}
