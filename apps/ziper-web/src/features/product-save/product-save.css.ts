import { globalStyle, style } from '@vanilla-extract/css';
import * as loading from '../../components/LoadingScreen.css';
import { typography, vars } from '../../styles/theme.css';
import { viewportHeight, pageMaxWidth } from '../../styles/viewport';

export const shell = style({
  height: viewportHeight,
  minHeight: 220,
  maxWidth: pageMaxWidth,
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
  backgroundColor: vars.color.background,
});

export const notice = style([loading.screen, loading.cover]);
export const noticeClose = style({
  position: 'absolute',
  top: 'max(0px, env(safe-area-inset-top, 0px) - 6px)',
  right: 6,
  display: 'grid',
  placeItems: 'center',
  width: 44,
  height: 44,
  padding: 0,
  border: 0,
  background: 'none',
  color: vars.color.icon.strong,
});
export const noticeIcon = style({ color: vars.color.icon.disabled });

export const header = style({
  flexShrink: 0,
  display: 'grid',
  gridTemplateColumns: '56px 1fr 56px',
  alignItems: 'center',
  minHeight: 56,
  borderBottom: `1px solid ${vars.color.divider.strong}`,
});

export const title = style({ ...typography.title2Bold, textAlign: 'center', margin: 0 });

export const close = style({
  display: 'grid',
  placeItems: 'center',
  width: 56,
  height: 56,
  padding: 0,
  border: 0,
  background: 'none',
  color: vars.color.icon.strong,
});

export const body = style({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  padding: '8px 16px 0',
});

export const form = style({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  minHeight: 0,
  minWidth: 0,
});

export const fields = style({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[20],
  overflowY: 'auto',
  scrollPaddingBlock: vars.space[8],
  // Let focus rings reach into the gutter without changing the field alignment.
  margin: '-4px -4px 0',
  padding: '4px 4px 8px',
});

export const label = style({
  ...typography.body2Medium,
  color: vars.color.text.default,
  margin: 0,
});

export const group = style({ display: 'grid', gap: vars.space[8], minWidth: 0 });
export const fieldHeading = style({
  ...typography.subtitle1Semibold,
  display: 'flex',
  justifyContent: 'space-between',
  color: vars.palette.lime700,
});
export const required = style({ color: vars.palette.lime700 });
export const hint = style({
  ...typography.body3Medium,
  margin: 0,
  color: vars.palette.gray600,
});
export const linkField = style({ minWidth: 0 });
globalStyle(`${linkField} input`, { textOverflow: 'ellipsis' });
// Keep iOS WebView from zooming the form when a user focuses a 14px input.
globalStyle(`${shell} input:is([type="text"], [type="url"]):not([readonly])`, { fontSize: 16 });

export const cardImage = style({ display: 'grid', gap: vars.space[12], minWidth: 0 });
export const productCard = style({
  backgroundColor: vars.palette.gray100,
  borderRadius: vars.radius.l,
  display: 'grid',
  gridTemplateColumns: '81px minmax(0, 1fr) auto',
  gap: vars.space[14],
  alignItems: 'center',
  padding: vars.space[12],
});
export const productImage = style({
  position: 'relative',
  height: 81,
  borderRadius: vars.radius.m,
  backgroundColor: vars.palette.gray200,
  overflow: 'hidden',
});
export const productPhoto = style({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
});
export const productInfo = style({
  ...typography.caption2Medium,
  display: 'grid',
  gap: vars.space[2],
  color: vars.color.text.default,
});
export const productName = style({
  ...typography.body3Medium,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});
export const productPrice = style({ ...typography.title3Bold, color: vars.color.text.strong });
export const imageActions = style({
  display: 'grid',
  justifyItems: 'end',
  gap: vars.space[4],
  marginLeft: -4,
  '@media': { '(max-width: 359px)': { gridColumn: '1 / -1' } },
});
export const imageAction = style({
  ...typography.body3Medium,
  fontWeight: 400,
  minHeight: 30,
  padding: '0 7px',
  border: `1px solid ${vars.color.border.subtle}`,
  borderRadius: vars.radius.full,
  backgroundColor: vars.color.background,
  color: vars.color.text.strong,
  fontFamily: 'inherit',
  whiteSpace: 'nowrap',
});

export const inline = style({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr) auto auto',
  alignItems: 'start',
  gap: vars.space[4],
});
export const grow = style({
  minWidth: 0,
  '@media': { '(max-width: 359px)': { gridColumn: '1 / -1' } },
});

export const tags = style({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: vars.space[8],
});
export const tag = style({
  background: vars.color.background,
  boxShadow: `inset 0 0 0 1px ${vars.color.border.disabled}`,
});
export const customTag = style({ display: 'inline-flex', alignItems: 'center' });
export const removeTag = style({
  display: 'grid',
  placeItems: 'center',
  width: 44,
  height: 44,
  border: 0,
  padding: 0,
  background: 'none',
  color: vars.color.icon.default,
});
export const addTag = style({
  background: vars.color.background,
  boxShadow: `inset 0 0 0 1px ${vars.color.border.default}`,
});

export const boardPanel = style({
  backgroundColor: vars.palette.gray100,
  borderRadius: vars.radius.l,
  padding: '6px 12px 8px',
  minWidth: 0,
});
export const boardList = style({
  maxHeight: 220,
  overflowY: 'auto',
  scrollbarWidth: 'thin',
  listStyle: 'none',
  padding: 0,
  margin: 0,
});
export const boardRow = style({ display: 'flex' });
export const boardCheck = style({ position: 'relative', minHeight: 44, width: '100%' });
globalStyle(`${boardCheck} > span[aria-hidden]`, { width: 20, height: 20 });
globalStyle(`${boardCheck} > span:last-child`, {
  flex: 1,
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: vars.space[8],
});
export const boardCount = style({
  flexShrink: 0,
  ...typography.caption2Medium,
  color: vars.color.text.default,
});
export const boardActions = style({
  borderTop: `1px solid ${vars.color.divider.strong}`,
  paddingTop: vars.space[8],
  marginTop: vars.space[8],
});
export const addBoard = style({
  display: 'inline-flex',
  gap: vars.space[4],
  alignItems: 'center',
  minHeight: 36,
  border: 0,
  backgroundColor: 'transparent',
  color: vars.color.text.default,
  ...typography.body2Medium,
});

export const imageHint = style({ display: 'flex', gap: vars.space[4] });
export const imageHintIcon = style({ margin: '2px 0', color: vars.color.icon.default });
export const imageHintTitle = style({
  ...typography.subtitle1Semibold,
  flex: 1,
  margin: 0,
  wordBreak: 'keep-all',
  color: vars.color.text.strong,
});
export const imageHintText = style({
  ...typography.body3Medium,
  display: 'block',
  color: vars.color.text.default,
});

export const cardOptions = style({
  display: 'flex',
  gap: vars.space[8],
  overflowX: 'auto',
  scrollbarWidth: 'thin',
  padding: 2,
});
export const cardOption = style({
  flex: '0 0 100px',
  border: `1px solid ${vars.color.border.subtle}`,
  borderRadius: vars.radius.m,
  backgroundColor: vars.color.background,
  color: vars.color.text.default,
  padding: vars.space[8],
  display: 'grid',
  placeItems: 'center',
  gap: vars.space[4],
  ...typography.body3Medium,
  '@media': { '(min-width: 480px)': { flex: '1 1 0', minWidth: 0 } },
  selectors: {
    '&[aria-pressed="true"]': {
      borderColor: vars.palette.gray800,
      backgroundColor: vars.palette.gray800,
      color: vars.color.text.white,
    },
  },
});
export const template = style({
  width: 84,
  maxWidth: '100%',
  height: 84,
  objectFit: 'contain',
  borderRadius: vars.radius.s,
});
export const upload = style([
  template,
  {
    display: 'grid',
    placeItems: 'center',
    objectFit: 'cover',
    backgroundColor: vars.palette.gray100,
    color: vars.color.icon.default,
  },
]);

export const feedback = style({
  margin: 0,
  ...typography.body2Medium,
  color: vars.color.text.default,
});
export const error = style({
  margin: 0,
  ...typography.body2Medium,
  color: vars.color.status.negative,
});
export const footer = style({
  display: 'grid',
  gap: vars.space[8],
  flexShrink: 0,
  paddingTop: vars.space[12],
  paddingBottom: vars.space[16],
});
