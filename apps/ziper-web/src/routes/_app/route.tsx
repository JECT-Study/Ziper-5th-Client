import { createFileRoute } from '@tanstack/react-router';
import { prefetchGetMyProfileQuery } from '@ziper/api';
import { requireSignedIn } from '../../features/auth';
import { myProfileOptions } from '../../features/my/profile';
import { PendingFrame } from './-pending-frame';

export const Route = createFileRoute('/_app')({
  // 세션은 브라우저에서만 확인할 수 있다(쿠키 재발급). 확인하는 동안은 화면 틀(PendingFrame)을 그린다.
  // 서버 렌더를 끈 라우트라 이 틀이 HTML 에 들어간다. 브라우저 첫 진입은 그 위를 루트의 스플래시가 덮는다.
  ssr: false,
  beforeLoad: requireSignedIn,
  loader: ({ context }) => {
    void prefetchGetMyProfileQuery(context.queryClient, {
      query: { ...myProfileOptions.query, retry: false },
    });
  },
  pendingComponent: PendingFrame,
  // 기본값(1초 기다렸다 표시, 한 번 뜨면 0.5초 유지)이면 앱이 미리 켠 웹뷰에서 흰 화면이 남거나 내용이 늦게 뜬다.
  pendingMs: 0,
  pendingMinMs: 0,
});
