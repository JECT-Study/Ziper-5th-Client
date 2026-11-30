import { createFileRoute } from '@tanstack/react-router';
import { Splash } from '../../components';
import { requireSignedIn } from '../../features/auth';

export const Route = createFileRoute('/_app')({
  // 세션은 브라우저에서만 확인할 수 있다(쿠키 재발급).
  ssr: false,
  beforeLoad: requireSignedIn,
  // ssr: false 라 서버는 이 자리를 비워 보낸다. 대신 스플래시를 HTML 에 그려서, JS 를 받고 세션을 확인하는 동안 흰 화면이 보이지 않게 한다.
  pendingComponent: Splash,
  pendingMs: 0,
});
