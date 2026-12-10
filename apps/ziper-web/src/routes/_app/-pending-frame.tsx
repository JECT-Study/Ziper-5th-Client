import { useLocation } from '@tanstack/react-router';
import { usePlatform } from '../../bridge/provider';
import {
  BottomNavigation,
  HeaderIconButton,
  HeaderMain,
  HeaderSub,
  type BottomTab,
} from '../../components';
import * as boardStyles from '../../features/board/board.css';
import * as page from '../../features/board/board-detail.css';
import * as trashStyles from '../../features/trash/trash.css';
import * as myStyles from '../../features/my/my.css';

// 로그인 확인(_app beforeLoad) 중에 그리는 화면 틀. 서버 렌더를 끈 라우트라 이 틀이 HTML 에 들어가서,
// 앱이 새 웹뷰를 띄워도 흰 화면 대신 바로 헤더·탭 바가 보인다. 내용(스켈레톤)은 각 화면이 그린다.
// 각 화면과 같은 헤더·스타일을 써야 확인이 끝나고 화면이 바뀔 때 틀이 움직이지 않는다.

type Frame = {
  header: 'main' | { title: string; className?: string; back: boolean };
  tab: BottomTab;
};

function frameFor(pathname: string): Frame | null {
  if (pathname === '/') return { header: 'main', tab: 'home' };
  if (pathname === '/boards')
    return {
      header: { title: '내 보드', className: boardStyles.tabHeader, back: false },
      tab: 'board',
    };
  // 보드 이름은 데이터를 받아야 알 수 있어서, 보드 상세 화면도 처음에는 빈 제목을 그린다.
  if (/^\/boards\/\d+$/.test(pathname)) return { header: { title: '', back: true }, tab: 'board' };
  if (pathname === '/trash')
    return { header: { title: '휴지통', className: trashStyles.header, back: true }, tab: 'my' };
  if (pathname === '/my')
    return { header: { title: '마이페이지', className: myStyles.header, back: false }, tab: 'my' };
  return null;
}

export function PendingFrame() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const { platform } = usePlatform();
  const frame = frameFor(pathname);
  if (!frame) return null;
  const { header, tab } = frame;
  return (
    <main className={page.page}>
      {header === 'main' ? (
        <HeaderMain right={<HeaderIconButton icon="bell-line" label="알림" />} />
      ) : (
        <HeaderSub
          title={header.title}
          className={header.className}
          onBack={header.back ? () => void platform.navigation.back().catch(() => {}) : undefined}
        />
      )}
      <div className={page.body} />
      {/* 확인이 끝나기 전에는 탭을 옮기지 않는다. 비활성 모양이 되지 않게 빈 동작을 준다. */}
      <BottomNavigation active={tab} onSelect={() => {}} />
    </main>
  );
}
