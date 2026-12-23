import { useLocation, useNavigate, useRouter } from '@tanstack/react-router';
import type { BottomTab } from '../components';
import { historyDepth } from '../platform/navigation';
import { waitForHistory } from './wait-for-route-exit';

const TAB_PATHS: Record<BottomTab, string> = {
  home: '/',
  board: '/boards',
  rediscover: '/rediscover',
  my: '/my',
};

/**
 * 하단 탭을 누르면 그 탭 화면으로 바꾼다. 보드 상세처럼 탭 아래 화면에서는 같은 탭을 눌러도 그 탭의 첫 화면으로 간다.
 *
 * 탭은 앱 네이티브 이동(platform.navigation)을 쓰지 않는다. 네이티브는 화면을 스택에 바꿔 끼우면서
 * 슬라이드로 넘어가서, 탭처럼 화면만 바뀌지 않는다. 지금 WebView 안에서 주소만 바꾸고(replace),
 * history 를 쌓지 않으니 뒤로 가기도 탭 사이를 거슬러 가지 않는다.
 *
 * 구매 완료 목록처럼 WebView 안에서 들어간 화면에서 누르면, 먼저 첫 기록까지 되돌아간 뒤 바꾼다.
 * 그 자리에서 바로 바꾸면 들어오기 전 기록이 뒤에 남아서, 탭 화면에서 뒤로 가기가 또 다른 탭 화면으로 간다.
 */
export function useTabNavigation() {
  const router = useRouter();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (tab: BottomTab) => {
    const path = TAB_PATHS[tab];
    if (path === pathname) return;
    const { history } = router;
    const steps = historyDepth(history);
    if (steps === 0) {
      void navigate({ to: path, replace: true });
      return;
    }
    void waitForHistory(
      history,
      () => history.go(-steps),
      () => historyDepth(history) === 0,
    ).then((reached) => {
      // 되돌아가지 못했으면(막힌 이동 등) 기록을 더 흐트러뜨리지 않게 그대로 둔다.
      if (reached && history.location.pathname !== path) {
        void navigate({ to: path, replace: true });
      }
    });
  };
}
