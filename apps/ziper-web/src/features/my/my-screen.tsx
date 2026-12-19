import { useNavigate } from '@tanstack/react-router';
import { useGetMyProfile } from '@ziper/api';
import type { MyProfileResponse } from '@ziper/api/schemas';
import { useState, type ReactNode } from 'react';
import { usePlatform } from '../../bridge/provider';
import { BottomNavigation, Button, HeaderSub, Modal, showToast } from '../../components';
import { useLogout } from '../auth';
import { useBackLayer } from '../../shared/use-back-layer';
import { useTabNavigation } from '../../shared/use-tab-navigation';
import { myProfileOptions } from './profile';
import * as styles from './my.css';

// 약관 본문은 랜딩(ziper-landing)의 /terms/{service|privacy} 페이지에 있다. 가입 화면의 약관 보기와 같은 주소다.
const TERMS_URL = 'https://ziper.cc/terms';

const PROVIDER_NAMES: Record<MyProfileResponse['authProvider'], string> = {
  EMAIL: '이메일',
  KAKAO: '카카오',
  NAVER: '네이버',
  APPLE: 'Apple',
};

export function MyScreen() {
  const navigate = useNavigate();
  const selectTab = useTabNavigation();
  const { platform, status } = usePlatform();
  const { logout, pending: loggingOut } = useLogout();
  const profile = useGetMyProfile(myProfileOptions);
  const me = profile.data?.data;

  const [confirmLogout, setConfirmLogout] = useState(false);
  const closeLogout = () => {
    if (!loggingOut) setConfirmLogout(false);
  };
  // 확인 창을 history 한 칸으로 묶어, 뒤로 가기가 창부터 닫게 한다.
  const discardLayer = useBackLayer(confirmLogout, closeLogout);

  async function logoutAndLeave() {
    await logout();
    // 확인 창의 history 칸을 걷은 뒤 넘어가야 로그인 화면에서 뒤로 가기로 창이 다시 열리지 않는다.
    await discardLayer();
    setConfirmLogout(false);
    void navigate({ to: '/login', replace: true });
  }

  // 앱 브리지가 준비되기 전에 누르면 이동·외부 열기가 실패한다.
  const bridgeReady = status !== 'initializing';
  const openTerms = (page: 'service' | 'privacy') =>
    void platform.external
      .open(`${TERMS_URL}/${page}`)
      .catch(() => showToast('약관을 열지 못했어요.'));

  return (
    <main className={styles.page}>
      <HeaderSub title="마이페이지" className={styles.header} />
      <div className={styles.body}>
        <section className={styles.account} aria-label="내 계정">
          <div className={styles.identity}>
            {me ? (
              <>
                <p className={styles.nickname}>{me.nickname}</p>
                <p className={styles.accountLabel}>
                  {me.email ?? `${PROVIDER_NAMES[me.authProvider]} 계정`}
                </p>
              </>
            ) : profile.isError ? (
              <p className={styles.accountLabel}>내 정보를 불러오지 못했어요</p>
            ) : (
              <>
                <p className={styles.nickname}>
                  <span className={styles.placeholder}>닉네임</span>
                </p>
                <p className={styles.accountLabel}>
                  <span className={styles.placeholder}>계정</span>
                </p>
              </>
            )}
          </div>
          {profile.isError && !me ? (
            <button
              type="button"
              className={styles.editButton}
              onClick={() => void profile.refetch()}
            >
              다시 시도
            </button>
          ) : (
            <button
              type="button"
              className={styles.editButton}
              disabled={!me}
              onClick={() => void navigate({ to: '/my/nickname' })}
            >
              프로필 수정
            </button>
          )}
        </section>

        <MenuSection title="약관">
          <MenuItem disabled={!bridgeReady} onClick={() => openTerms('service')}>
            서비스 이용약관
          </MenuItem>
          <MenuItem disabled={!bridgeReady} onClick={() => openTerms('privacy')}>
            개인정보 처리 방침
          </MenuItem>
          {/* TODO: 오픈소스 라이선스 페이지가 생기면 연결한다. */}
          <MenuItem onClick={() => showToast('오픈소스 라이선스는 준비 중이에요')}>
            오픈소스 라이선스
          </MenuItem>
        </MenuSection>

        <MenuSection title="휴지통">
          <MenuItem
            disabled={!bridgeReady}
            onClick={() =>
              void platform.navigation
                .push('/trash')
                .catch(() => showToast('휴지통을 열지 못했어요.'))
            }
          >
            삭제된 상품/복구
          </MenuItem>
        </MenuSection>

        <MenuSection title="계정">
          {/* 소셜로만 가입해 비밀번호가 없는 계정은 바꿀 비밀번호가 없다. */}
          {me?.hasPassword && (
            <MenuItem onClick={() => void navigate({ to: '/my/password' })}>비밀번호 변경</MenuItem>
          )}
          <MenuItem onClick={() => setConfirmLogout(true)}>로그아웃</MenuItem>
          <MenuItem onClick={() => void navigate({ to: '/my/withdraw' })}>회원 탈퇴</MenuItem>
        </MenuSection>

        <p className={styles.version}>V.{__APP_VERSION__}</p>
      </div>
      <BottomNavigation
        active="my"
        onSelect={selectTab}
        onAdd={
          bridgeReady
            ? () => void platform.navigation.push('/products/new').catch(() => {})
            : undefined
        }
      />
      <Modal
        open={confirmLogout}
        title="로그아웃하시겠습니까?"
        onClose={closeLogout}
        actions={
          <>
            <Button variant="secondary" disabled={loggingOut} onClick={closeLogout}>
              아니요
            </Button>
            <Button loading={loggingOut} onClick={() => void logoutAndLeave()}>
              로그아웃
            </Button>
          </>
        }
      />
    </main>
  );
}

function MenuSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      <ul className={styles.menu}>{children}</ul>
    </section>
  );
}

function MenuItem({
  children,
  disabled,
  onClick,
}: {
  children: ReactNode;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <li className={styles.menuItem}>
      <button type="button" className={styles.menuButton} disabled={disabled} onClick={onClick}>
        {children}
      </button>
    </li>
  );
}
