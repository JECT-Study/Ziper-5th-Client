import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { usePlatform } from '../../../bridge/provider';
import { BottomNavigation, Button, HeaderSub, showToast } from '../../../components';
import { useLogout } from '../../../features/auth';
import { useTabNavigation } from '../../../shared/use-tab-navigation';
import * as styles from '../../../styles/my.css';

export const Route = createFileRoute('/_app/(tabs)/my')({
  head: () => ({ meta: [{ title: '마이 | Ziper' }] }),
  component: MyPage,
});

// TODO: 마이페이지(JEC-25) 디자인이 나오면 화면을 채운다. 지금은 휴지통 진입과 로그아웃만 둔다.
function MyPage() {
  const navigate = useNavigate();
  const { logout, pending } = useLogout();
  const selectTab = useTabNavigation();
  const { platform, status } = usePlatform();

  async function logoutAndLeave() {
    await logout();
    navigate({ to: '/login', replace: true });
  }

  return (
    <main className={styles.page}>
      <HeaderSub title="마이" />
      <div className={styles.content}>
        <Button
          variant="secondary"
          size="small"
          // 앱 브리지가 준비되기 전에 누르면 이동이 실패한다.
          disabled={status === 'initializing'}
          onClick={() =>
            void platform.navigation
              .push('/trash')
              .catch(() => showToast('휴지통을 열지 못했어요.'))
          }
        >
          휴지통
        </Button>
        <Button variant="secondary" size="small" loading={pending} onClick={logoutAndLeave}>
          로그아웃
        </Button>
      </div>
      <BottomNavigation
        active="my"
        onSelect={selectTab}
        onAdd={
          status === 'initializing'
            ? undefined
            : () => void platform.navigation.push('/products/new').catch(() => {})
        }
      />
    </main>
  );
}
