import { style } from '@vanilla-extract/css';
import { typography, vars } from '../../styles/theme.css';

export const intro = style({
  display: 'grid',
  gap: vars.space[8],
  paddingTop: vars.space[20],
  paddingBottom: vars.space[4],
});

export const heading = style({ ...typography.headline2Bold, margin: 0 });
export const description = style({
  ...typography.body2Medium,
  color: vars.color.text.default,
  margin: 0,
});

export const paste = style({
  ...typography.subtitle1Semibold,
  flexShrink: 0,
  margin: '-6px -4px -6px 0', // 입력칸이 높아지지 않게 한다.
  padding: `6px ${vars.space[8]}`,
  border: 0,
  borderRadius: 10,
  background: vars.color.primary.default,
  color: vars.color.text.strong,
  fontFamily: 'inherit',
  whiteSpace: 'nowrap',
  ':active': { background: vars.color.primary.pressed },
});

export const shops = style({
  display: 'grid',
  gap: vars.space[4],
  marginTop: vars.space[4],
  padding: vars.space[16],
  borderRadius: vars.radius.l,
  background: vars.palette.gray100,
});
export const shopNames = style({
  ...typography.title3Bold,
  margin: 0,
  color: vars.color.text.strong,
});
export const otherShops = style({
  ...typography.body3Medium,
  margin: '6px 0 0',
  paddingTop: 10,
  borderTop: `1px solid ${vars.color.divider.strong}`,
  color: vars.color.text.default,
});
