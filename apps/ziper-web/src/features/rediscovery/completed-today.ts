import { getAccessToken, userIdOf } from '@ziper/api/http';
import { useSyncExternalStore } from 'react';

// 홈 배너용. 다른 계정에서 보이지 않도록 사용자 id 를 함께 둔다.
const KEY = 'ziper:rediscoveryCompleted';

type Completed = { count: number; userId: string | null; date: string };

export const currentUserId = () => {
  const token = getAccessToken();
  return token && userIdOf(token);
};
const today = () => ({ userId: currentUserId(), date: new Date().toDateString() });

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export function saveCompletedToday(count: number) {
  localStorage.setItem(KEY, JSON.stringify({ count, ...today() }));
  listeners.forEach((listener) => listener());
}

export function loadCompletedToday() {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Completed | null;
  const { userId, date } = today();
  return saved && saved.userId === userId && saved.date === date ? saved.count : null;
}

/** 화면을 떠난 뒤 요청이 끝나 저장돼도 홈 배너가 바로 바뀐다. */
export const useCompletedToday = () =>
  useSyncExternalStore(subscribe, loadCompletedToday, () => null);
