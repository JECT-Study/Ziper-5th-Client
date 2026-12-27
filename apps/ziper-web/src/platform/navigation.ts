import type { AnyRouter, RouterHistory } from '@tanstack/react-router';
import type { WebNavigation } from '@ziper/bridge/contract';

// 여기에 오면 그 앞 기록(로그인·약관·가입 폼)으로는 돌아가지 않는다.
// 웹은 history 를 지울 수 없어서, 앱에 알려 주는 깊이(depth)를 이 화면부터 다시 센다.
// 깊이가 0 이면 앱이 스와이프·뒤로 가기를 웹 기록으로 넘기지 않는다(ziper-mobile web-screen).
const HISTORY_ROOTS = new Set(['/signup/complete']);

// 하단 탭 이동(use-tab-navigation)도 같은 바닥까지만 되돌아가야 해서 history 마다 하나를 함께 쓴다.
const floors = new WeakMap<RouterHistory, number>();

/** 이 WebView 의 첫 화면(또는 가입 완료 화면)에서 몇 걸음 들어와 있는지. */
export function historyDepth(history: RouterHistory) {
  const { pathname, state } = history.location;
  const index = Math.max(0, state.__TSR_index ?? 0);
  if (HISTORY_ROOTS.has(pathname)) floors.set(history, index);
  return Math.max(0, index - (floors.get(history) ?? 0));
}

let backHeld = false;
export const setBackHeld = (held: boolean) => {
  backHeld = held;
};

export function createWebNavigation(router: AnyRouter): WebNavigation {
  // 브라우저에서는 앱이 depth 를 묻지 않으므로, 가입 완료 화면을 지날 때 바닥을 직접 기록해 둔다.
  router.history.subscribe(() => historyDepth(router.history));
  return {
    async push(path) {
      await router.navigate({ to: path });
    },
    async replace(path) {
      await router.navigate({ to: path, replace: true });
    },
    async back() {
      router.history.back();
    },
    // 막는 동안 1 로 알리면 앱이 뒤로 가기를 웹에 넘기고, 웹은 돌아갈 기록이 없어 그대로 있는다.
    depth: () =>
      historyDepth(router.history) ||
      Number(backHeld && !router.history.location.state.__TSR_index),
  };
}
