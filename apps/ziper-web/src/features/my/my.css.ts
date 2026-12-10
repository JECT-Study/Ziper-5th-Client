import { style } from '@vanilla-extract/css';
import { typography, vars } from '../../styles/theme.css';
import { viewportHeight, pageMaxWidth } from '../../styles/viewport';

// Figma "마이페이지" (707:6760)

export const page = style({
  minHeight: viewportHeight,
  maxWidth: pageMaxWidth,
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
});

export const header = style({ borderBottom: `1px solid ${vars.color.border.subtle}` });

export const body = style({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[24],
  padding: `18px ${vars.space[16]} ${vars.space[24]}`,
});

export const account = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[12],
  padding: `${vars.space[24]} ${vars.space[16]}`,
  border: `1px solid ${vars.color.border.default}`,
  borderRadius: vars.radius.l,
});

export const identity = style({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[4],
});

export const nickname = style({
  margin: 0,
  ...typography.title3Bold,
  color: vars.color.text.strong,
  overflowWrap: 'anywhere',
});

export const accountLabel = style({
  margin: 0,
  ...typography.body3Medium,
  // Figma 가 토큰이 아닌 #666 을 쓴다.
  color: '#666666',
  overflowWrap: 'anywhere',
});

// 불러오는 동안 글자 자리를 잡아 둔다.
export const placeholder = style({
  display: 'inline-block',
  width: 80,
  borderRadius: vars.radius.xs,
  backgroundColor: vars.palette.gray100,
  color: 'transparent',
});

export const editButton = style({
  flexShrink: 0,
  padding: `${vars.space[8]} ${vars.space[16]}`,
  border: 'none',
  borderRadius: vars.radius.full,
  backgroundColor: vars.palette.gray900,
  ...typography.subtitle1Semibold,
  color: vars.color.text.white,
  selectors: { '&:disabled': { opacity: 0.4 } },
});

export const section = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[12],
});

export const sectionTitle = style({
  margin: 0,
  ...typography.body1Medium,
  color: vars.color.text.default,
});

export const menu = style({
  display: 'flex',
  flexDirection: 'column',
  margin: 0,
  padding: `${vars.space[8]} ${vars.space[16]}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.palette.gray100,
  listStyle: 'none',
});

// 메뉴 사이 구분선. Figma 는 글자 사이 12px 간격 가운데에 선을 둔다.
export const menuItem = style({
  selectors: {
    '& + &': { borderTop: `1px solid ${vars.color.divider.strong}` },
  },
});

export const menuButton = style({
  display: 'block',
  width: '100%',
  padding: `${vars.space[12]} 0`,
  border: 'none',
  background: 'none',
  textAlign: 'left',
  textDecoration: 'none',
  fontSize: 16,
  fontWeight: 500,
  lineHeight: '22px',
  color: vars.color.text.strong,
  selectors: { '&:disabled': { color: vars.color.text.disabled } },
});

export const version = style({
  margin: 0,
  fontSize: 16,
  fontWeight: 500,
  lineHeight: '22px',
  color: vars.palette.gray400,
});
