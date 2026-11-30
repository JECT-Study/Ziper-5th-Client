import { style } from '@vanilla-extract/css';
import { vars } from '../styles/theme.css';

// 앱 스플래시(ziper-mobile app.json)와 같은 바탕색·로고 크기로 맞춘다. 앱에서 웹으로 넘어갈 때 화면이 튀지 않는다.
// 폭은 다른 화면처럼 모바일 크기(최대 480)로 가운데 두고, 높이는 안전 영역까지 덮는다(위아래가 흰 띠로 남지 않게).
export const splash = style({
  position: 'fixed',
  top: 0,
  bottom: 0,
  left: '50%',
  transform: 'translateX(-50%)',
  width: '100%',
  maxWidth: 480,
  display: 'grid',
  placeItems: 'center',
  backgroundColor: vars.palette.lime300,
});

export const logo = style({ width: 200, height: 'auto' });
