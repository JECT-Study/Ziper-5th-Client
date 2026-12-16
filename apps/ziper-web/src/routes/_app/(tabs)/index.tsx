import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useGetHomeSummary } from '@ziper/api';
import { useState } from 'react';
import { usePlatform } from '../../../bridge/provider';
import { BottomNavigation, HeaderIconButton, HeaderMain, showToast } from '../../../components';
import { HomeBoards } from '../../../features/board';
import { RecentProducts, RediscoveryBanner } from '../../../features/home';
import { useCompletedToday } from '../../../features/rediscovery';
import { track } from '../../../shared/analytics';
import { useTabNavigation } from '../../../shared/use-tab-navigation';
import * as styles from '../../../styles/home.css';

export const Route = createFileRoute('/_app/(tabs)/')({
  component: HomePage,
});

const RECENT_LIMIT = 3;

function HomePage() {
  const { platform, status } = usePlatform();
  const [registration, setRegistration] = useState<'idle' | 'opening' | 'error'>('idle');
  const selectTab = useTabNavigation();
  const navigate = useNavigate();
  // 내 보드는 보드 수정·삭제 뒤 갱신되는 useGetBoards 를 그대로 쓰고, 여기서는 배너·최근 저장만 쓴다.
  const summary = useGetHomeSummary({ recentLimit: RECENT_LIMIT });
  const data = summary.data?.data;
  const completed = useCompletedToday();

  async function openRegistration() {
    setRegistration('opening');
    try {
      await platform.navigation.push('/products/new');
      setRegistration('idle');
    } catch {
      setRegistration('error');
    }
  }

  return (
    <main className={styles.page}>
      <HeaderMain right={<HeaderIconButton icon="bell-line" label="알림" />} />
      <div className={styles.content}>
        <RediscoveryBanner
          count={data?.rediscoveryCount}
          completed={completed}
          // 최근 저장(구매 예정) 상품이 없으면 재발견할 상품도 없다. 그때는 상품 등록을 권한다.
          empty={data?.recentProducts.length === 0}
          onOpen={() => {
            track('rediscovery_banner_click');
            selectTab('rediscover');
          }}
          onRegister={() => {
            if (registration !== 'opening' && status !== 'initializing') void openRegistration();
          }}
        />
        <HomeBoards />
        <RecentProducts
          products={data?.recentProducts}
          isError={summary.isError}
          onRetry={() => void summary.refetch()}
          onOpen={(cardId) =>
            void navigate({ to: '/products/$cardId', params: { cardId: String(cardId) } }).catch(
              () => showToast('상품 상세를 열지 못했어요.'),
            )
          }
        />
        {registration === 'error' && (
          <p className={styles.error} role="alert">
            상품 추가 화면을 열지 못했어요.
          </p>
        )}
      </div>
      <BottomNavigation
        active="home"
        onSelect={selectTab}
        onAdd={
          registration === 'opening' || status === 'initializing' ? undefined : openRegistration
        }
      />
    </main>
  );
}
