import { style } from '@vanilla-extract/css';
import { typography, vars } from '../../styles/theme.css';

// Figma "B-1 홈" (831:8092)

// 재발견 배너
export const bannerSection = style({ padding: `${vars.space[12]} ${vars.space[16]}` });

export const banner = style({
  position: 'relative',
  overflow: 'hidden',
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[12],
  width: '100%',
  padding: `${vars.space[24]} ${vars.space[16]}`,
  border: 'none',
  borderRadius: vars.radius.l,
  backgroundImage: `linear-gradient(to right, ${vars.palette.lime200}, ${vars.palette.lime300})`,
  textAlign: 'left',
  color: vars.color.text.strong,
});

// 343 폭 배너에서 왼쪽 175, 위 -6. 화면이 넓어져도 그림이 화살표 옆에 붙어 있도록 오른쪽 기준(16)으로 둔다.
export const bannerArt = style({
  position: 'absolute',
  top: -6,
  right: 16,
  width: 152,
  height: 137,
  objectFit: 'cover',
  pointerEvents: 'none',
});

export const bannerText = style({
  position: 'relative',
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[4],
});

export const bannerCaption = style({ ...typography.body3Medium });

export const bannerTitle = style({ ...typography.title2Bold });

export const bannerTitlePending = style([bannerTitle, { visibility: 'hidden' }]);

export const bannerChevron = style({ position: 'relative', flexShrink: 0 });

// 최근 저장
export const recentList = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 10,
  margin: `0 ${vars.space[16]}`,
  padding: `${vars.space[12]} ${vars.space[16]}`,
  listStyle: 'none',
  borderRadius: vars.radius.l,
  backgroundColor: vars.palette.gray100,
});

export const divider = style({
  height: 1,
  backgroundColor: vars.color.divider.strong,
});

export const item = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[12],
  width: '100%',
  height: 54,
  padding: 0,
  border: 'none',
  background: 'none',
  textAlign: 'left',
  color: 'inherit',
});

export const thumb = style({
  position: 'relative',
  overflow: 'hidden',
  flexShrink: 0,
  display: 'grid',
  placeItems: 'center',
  width: 54,
  height: 54,
  borderRadius: vars.radius.s,
  backgroundColor: vars.palette.gray800,
});

export const photo = style({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
});

export const fallback = style({ width: 48, height: 48, objectFit: 'contain' });

export const details = style({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: vars.space[8],
});

export const info = style({ minWidth: 0, display: 'flex', flexDirection: 'column' });

const ellipsis = { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } as const;

export const shop = style({
  ...typography.caption2Medium,
  ...ellipsis,
  color: vars.color.text.default,
});

export const title = style({
  ...typography.body3Medium,
  ...ellipsis,
  color: vars.color.text.strong,
});

export const price = style({
  flexShrink: 0,
  ...typography.subtitle1Semibold,
  color: vars.color.text.strong,
});

export const status = style({
  margin: 0,
  padding: `${vars.space[8]} 0`,
  ...typography.body3Medium,
  color: vars.color.text.default,
  textAlign: 'center',
});

export const statusAction = style({ display: 'flex', justifyContent: 'center' });
