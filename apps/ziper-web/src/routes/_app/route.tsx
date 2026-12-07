import { createFileRoute } from '@tanstack/react-router';
import { requireSignedIn } from '../../features/auth';

export const Route = createFileRoute('/_app')({
  // 세션은 브라우저에서만 확인할 수 있다(쿠키 재발급). 확인하는 동안은 루트의 스플래시가 덮는다.
  ssr: false,
  beforeLoad: requireSignedIn,
});
