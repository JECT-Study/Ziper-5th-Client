import { useNavigate, useRouter } from '@tanstack/react-router';

/**
 * 마이페이지 하위 화면에서 나간다. 마이에서 들어왔으면 history 를 되돌리고,
 * 주소로 바로 들어왔으면(새로고침 등) 마이 탭으로 바꿔 넣는다.
 * 같은 WebView 안에서 열기 때문에, 돌아가면 마이 화면이 바뀐 정보를 바로 보여준다.
 */
export function useLeave() {
  const router = useRouter();
  const navigate = useNavigate();
  return () => {
    if (router.history.canGoBack()) router.history.back();
    else void navigate({ to: '/my', replace: true });
  };
}
