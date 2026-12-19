import { globalStyle } from '@vanilla-extract/css';
import { vars } from './theme.css';
import { pageWidthVar } from './viewport';

globalStyle('*, *::before, *::after', {
  boxSizing: 'border-box',
});

// 모바일 WebView 는 누른 요소에 회색 강조를 깜빡 띄운다. 누름 상태는 각 컴포넌트가 직접 그린다.
globalStyle('html', {
  WebkitTapHighlightColor: 'transparent',
});

// 맥 트랙패드·iOS Safari 는 문서 끝에서 더 굴리면 화면이 고무줄처럼 늘어났다 돌아온다(바운스).
// 앱처럼 보이도록 끈다. 시트처럼 안쪽 스크롤이 있는 곳은 각자 overscrollBehavior 를 따로 둔다.
globalStyle('html, body', {
  overscrollBehaviorY: 'none',
});

// 앱처럼 쓰는 화면이라 글자 드래그 선택과 iOS 길게 누르기 메뉴(복사·저장·미리보기)를 끈다.
// Android 이미지 길게 누르기와 데스크톱 오른쪽 클릭은 CSS 로 안 막혀서 __root 의 contextmenu 처리가 맡는다.
globalStyle('body', {
  userSelect: 'none',
  WebkitUserSelect: 'none',
  WebkitTouchCallout: 'none',
});

// 입력칸까지 막으면 커서 이동·선택·붙여넣기가 안 된다.
globalStyle('input, textarea, [contenteditable]:not([contenteditable="false"])', {
  userSelect: 'text',
  WebkitUserSelect: 'text',
  WebkitTouchCallout: 'default',
});

const clickable =
  ':where(a[href], button, summary, select, input:is([type="button"], [type="submit"], [type="reset"], [type="checkbox"], [type="radio"], [type="file"]), [role="button"], [role="link"], [role="tab"])';

globalStyle(`${clickable}:not(:disabled, [aria-disabled="true"])`, { cursor: 'pointer' });
globalStyle(`${clickable}:is(:disabled, [aria-disabled="true"])`, { cursor: 'default' });
globalStyle(
  'label:has(input:is([type="checkbox"], [type="radio"], [type="file"]):enabled:not([aria-disabled="true"]))',
  {
    cursor: 'pointer',
  },
);

// 스플래시 바탕 그라데이션(Figma 스플래시).
export const splashGradient = `linear-gradient(to bottom, ${vars.palette.lime300}, ${vars.palette.lime100})`;

globalStyle('body', {
  margin: 0,
  backgroundColor: vars.color.background,
  color: vars.color.text.strong,
  fontFamily: vars.font.family,
  // 앱 WebView 가 노치·홈 인디케이터 영역까지 그리므로 안전 영역만큼 띄운다.
  paddingTop: 'env(safe-area-inset-top)',
  paddingBottom: 'env(safe-area-inset-bottom)',
});

// 화면 폭 상한(pageMaxWidth). 컴퓨터는 480, 터치가 주 입력인 폰·태블릿은 1024 까지 넓힌다.
globalStyle(':root', {
  vars: { [pageWidthVar]: '480px' },
  '@media': { '(pointer: coarse)': { vars: { [pageWidthVar]: '1024px' } } },
});
