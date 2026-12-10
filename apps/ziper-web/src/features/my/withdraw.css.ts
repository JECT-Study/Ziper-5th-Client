import { globalStyle, style } from '@vanilla-extract/css';
import { typography, vars } from '../../styles/theme.css';
import { viewportHeight, pageMaxWidth } from '../../styles/viewport';

// Figma "회원 탈퇴 · 필수 선택 및 동의 상태" (1025:15316 · 1025:15615 · 1025:15759)

export const page = style({
  minHeight: viewportHeight,
  maxWidth: pageMaxWidth,
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
});

export const main = style({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  padding: `28px ${vars.space[16]} 33px`,
});

export const intro = style({
  display: 'flex',
  flexDirection: 'column',
  gap: 15,
});

export const title = style({
  margin: 0,
  ...typography.headline2Bold,
  color: vars.color.text.strong,
});

export const notice = style({
  margin: 0,
  padding: `${vars.space[12]} 9px`,
  borderRadius: vars.radius.s,
  backgroundColor: vars.palette.gray100,
  ...typography.body2Medium,
  color: vars.color.text.default,
  whiteSpace: 'pre-line',
});

export const reasons = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[8],
  margin: '28px 0 0',
  padding: 0,
  border: 'none',
  minInlineSize: 0,
});

export const legend = style({
  padding: `${vars.space[12]} 0`,
  ...typography.title3Bold,
  color: vars.color.text.strong,
});

export const required = style({ color: vars.color.accent.red });

export const options = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[16],
});

export const detail = style({ marginTop: vars.space[24] });

// 동의는 내용 아래 끝, 버튼 바로 위에 붙는다.
export const agreement = style({
  marginTop: 'auto',
  paddingTop: vars.space[32],
  alignItems: 'flex-start',
});

// Figma 동의 문구는 두 줄로 나누고 기본 글자색·SemiBold 를 쓴다.
globalStyle(`${agreement} > span:last-child`, {
  ...typography.subtitle1Semibold,
  color: vars.color.text.default,
  whiteSpace: 'pre-line',
});

export const bottom = style({
  position: 'sticky',
  bottom: 0,
});
