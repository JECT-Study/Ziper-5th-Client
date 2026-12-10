import { createFileRoute } from '@tanstack/react-router';

// 앱이 다음 화면용으로 미리 켜 두는 빈 페이지(@ziper/bridge/contract 의 standbyPath).
// JS·브릿지만 켜 두었다가 앱이 화면에 붙이면서 appNavigateEvent 로 목적지를 알려 준다.
// 사람이 볼 화면이 아니라 검색에서 빼고, 로그인 확인도 목적지에서 한다.
export const Route = createFileRoute('/app/standby')({
  head: () => ({ meta: [{ name: 'robots', content: 'noindex' }] }),
  component: () => null,
});
