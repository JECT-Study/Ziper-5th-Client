// body 가 safe-area 만큼 위아래 여백을 주므로(global.css.ts), 화면을 채우는 높이는 그만큼 뺀다.
// 그냥 100dvh 를 쓰면 앱 WebView 에서 아래쪽 버튼이 홈 인디케이터 밑으로 밀린다.
export const viewportHeight =
  'calc(100dvh - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))';

// 화면 폭 상한. 기기에 따라 global.css.ts 가 :root 에 값을 정한다.
// - 컴퓨터(마우스·트랙패드가 주 입력): 모바일 크기 기둥(480)으로 가운데 둔다.
// - 폰·태블릿(터치가 주 입력): 태블릿 세로(iPad Pro 13" = 1024)까지 꽉 채운다.
// - 앱(WebView): 상한 없이 기기 폭을 다 쓴다. __root.tsx 의 appFrameScript 가 html 인라인 스타일로 none 을 넣는다.
// 예전처럼 어디서나 480 이면, 큰 화면·작은 화면 크기 설정의 Android 와 태블릿에서 양옆이 흰 띠로 비었다.
export const pageWidthVar = '--ziper-page-width';
export const pageMaxWidth = `var(${pageWidthVar}, 480px)`;
