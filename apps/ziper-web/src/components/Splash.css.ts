import { style } from '@vanilla-extract/css';
import { splashGradient } from '../styles/global.css';

// Figma 스플래시(lime300 → lime100 세로 그라데이션 + 가운데 로고). 앱 스플래시(ziper-mobile)와 같은 모습이다.
// 폭은 다른 화면처럼 모바일 크기(최대 480)로 가운데 두고, 높이는 안전 영역까지 덮는다(위아래가 흰 띠로 남지 않게).
// 사라질 때 안쪽(zoom)이 커지므로 틀은 overflow 를 잘라 480 열 밖으로 나가지 않게 한다.
export const splash = style({
  position: 'fixed',
  inset: 0,
  zIndex: 100,
  margin: '0 auto',
  width: '100%',
  maxWidth: 480,
  overflow: 'hidden',
});

export const zoom = style({
  width: '100%',
  height: '100%',
  display: 'grid',
  placeItems: 'center',
  backgroundImage: splashGradient,
});

export const logo = style({ width: 200, height: 'auto' });
