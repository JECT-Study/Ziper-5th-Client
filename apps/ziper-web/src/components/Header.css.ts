import { style } from '@vanilla-extract/css';
import { typography, vars } from '../styles/theme.css';

// 하단 네비처럼 화면 위에 붙는다(BottomNavigation.css.ts 와 같은 방식).
// body 의 위 safe-area 여백(global.css.ts)까지 올라가 덮어서, 노치·상태 표시줄 뒤로 내용이 비치지 않게 한다.
const safeTop = 'env(safe-area-inset-top, 0px)';

const sticky = {
  position: 'sticky',
  top: 0,
  zIndex: 1,
  marginTop: `calc(-1 * ${safeTop})`,
  paddingTop: `calc(${vars.space[16]} + ${safeTop})`,
  backgroundColor: vars.color.background,
} as const;

export const main = style({
  ...sticky,
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  paddingRight: vars.space[16],
  paddingBottom: vars.space[16],
  paddingLeft: vars.space[16],
});

export const sub = style({
  ...sticky,
  display: 'flex',
  alignItems: 'center',
  // 내용 높이 56 에 위 safe-area 만큼 더한다.
  boxSizing: 'border-box',
  height: `calc(56px + ${safeTop})`,
  paddingRight: vars.space[16],
  paddingBottom: vars.space[16],
  paddingLeft: vars.space[16],
});

export const title = style({
  position: 'absolute',
  left: '50%',
  transform: 'translateX(-50%)',
  margin: 0,
  ...typography.title2Bold,
  color: vars.color.text.strong,
  whiteSpace: 'nowrap',
});

export const right = style({ marginLeft: 'auto', display: 'flex' });

export const iconButton = style({
  position: 'relative',
  display: 'inline-flex',
  padding: 0,
  border: 'none',
  background: 'none',
  color: vars.color.icon.strong,
  // 누르는 영역만 넓힌다.
  '::after': { content: '', position: 'absolute', inset: -10 },
});
