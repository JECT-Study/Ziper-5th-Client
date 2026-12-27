import { style } from '@vanilla-extract/css';
import { typography, vars } from '../styles/theme.css';

// 화면 한가운데에 띄운다. 머리글의 뒤로 가기는 그대로 누를 수 있다.
export const screen = style({
  position: 'fixed',
  inset: 0,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: vars.space[16],
  pointerEvents: 'none',
});

// 뒤 화면을 가리고 누르지 못하게 막는다.
export const cover = style({
  zIndex: 100,
  backgroundColor: vars.color.background,
  pointerEvents: 'auto',
});

export const spinner = style({ display: 'inline-flex', color: vars.color.text.strong });

export const message = style({
  ...typography.title2Bold,
  margin: 0,
  color: vars.color.text.default,
  textAlign: 'center',
});

export const description = style({
  ...typography.body2Medium,
  display: 'block',
  position: 'absolute',
  insetInline: vars.space[16],
  marginTop: vars.space[8],
});
