import { globalStyle, keyframes, style, styleVariants } from '@vanilla-extract/css';
import { typography, vars } from '../../styles/theme.css';
import { viewportHeight, pageMaxWidth } from '../../styles/viewport';

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export const page = style({
  height: viewportHeight,
  maxWidth: pageMaxWidth,
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
  // 나가는 카드만 자르고, 세로는 safe-area 까지 덮도록 둔다.
  overflowX: 'clip',
});

export const header = style({
  flexShrink: 0,
  borderBottom: `1px solid ${vars.color.border.subtle}`,
});

export const body = style({
  position: 'relative',
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
});

const appear = keyframes({ from: { opacity: 0 } });
export const loading = style({
  animation: `${appear} 100ms ease-out 150ms backwards`,
  '@media': { [REDUCED_MOTION]: { animationDuration: '1ms' } },
});

export const deck = style({
  // 민 정도는 삭제 -1 ~ 유지 1.
  vars: { '--swipe': '0', '--delete': '0', '--keep': '0', '--amount': '0' },
  position: 'relative',
  isolation: 'isolate',
  flex: 1,
  minHeight: 0,
  margin: `13px ${vars.space[16]} 0`,
  // 카드 양옆 여백에서 시작한 터치도 받는다.
  '::before': { content: '', position: 'absolute', inset: `0 calc(-1 * ${vars.space[16]})` },
});

// 마지막 카드가 나가는 동안 완료 화면 위에 남는다.
export const deckDone = style({ position: 'absolute', inset: 0, pointerEvents: 'none' });

// 끄는 동안에는 손가락을 바로 따라간다.
const layer = style({
  vars: {
    '--delete': 'max(0, -1 * var(--swipe))',
    '--keep': 'max(0, var(--swipe))',
    '--amount': 'calc(var(--delete) + var(--keep))',
  },
  position: 'absolute',
  inset: 0,
  transition: 'transform 240ms ease-out, opacity 240ms ease-out',
  selectors: { [`${deck}[data-dragging] &`]: { transition: 'none' } },
  '@media': { [REDUCED_MOTION]: { transition: 'none' } },
});

// 카드를 잡은 동안 브라우저가 스크롤하지 않게 한다.
export const topCard = style([
  layer,
  {
    zIndex: 2,
    touchAction: 'none',
  },
]);
const restore = keyframes({ from: { transform: 'var(--from)' } });
export const restoredCard = style({
  animation: `${restore} 320ms ease-out`,
  '@media': { [REDUCED_MOTION]: { animation: 'none' } },
});
export const nextCard = style([
  layer,
  {
    zIndex: 1,
    // 줄어든 높이의 절반(2.9%)만큼 더 내려 아래쪽이 12px 보이게 한다.
    transform:
      'translateY(calc((12px + 2.9%) * (1 - var(--amount)))) scale(calc(0.942 + 0.058 * var(--amount)))',
  },
]);

const leave = keyframes({
  from: { transform: 'var(--from)' },
  to: { transform: 'var(--to)' },
});
export const exitingCard = style([
  layer,
  {
    zIndex: 3,
    pointerEvents: 'none',
    bottom: 'auto',
    animation: `${leave} var(--duration) ease-out forwards`,
    // 끝났다는 이벤트로 카드를 지우므로 애니메이션을 없애지 않고 짧게 둔다.
    '@media': { [REDUCED_MOTION]: { animationDuration: '1ms' } },
  },
]);

// 버튼으로 처리하면 띠가 다 나온 자리를 지나 나간다.
const throwOut = keyframes({
  '35%': { transform: 'var(--armed)', animationTimingFunction: 'ease-in' },
  to: { transform: 'var(--to)' },
});
export const thrownCard = style({ animationName: throwOut });

const sides = {
  DELETE: { amount: 'var(--delete)', color: vars.color.status.negative },
  KEEP: { amount: 'var(--keep)', color: vars.palette.lime500 },
};
// 밀면 띠와 맞닿는 위쪽 모서리가 펴진다.
const swipedRadius = `calc(${vars.radius.l} * (1 - var(--amount))) calc(${vars.radius.l} * (1 - var(--amount))) ${vars.radius.l} ${vars.radius.l}`;
const rise = keyframes({ from: { transform: 'none', opacity: 0 } });
export const band = styleVariants(sides, ({ amount, color }) => [
  layer,
  {
    bottom: 'auto',
    height: 46,
    paddingTop: vars.space[4],
    borderRadius: `${vars.radius.l} ${vars.radius.l} 0 0`,
    backgroundColor: color,
    color: vars.color.text.white,
    ...typography.subtitle1Bold,
    textAlign: 'center',
    opacity: `calc(8 * ${amount})`,
    transform: `translateY(calc(-30px * ${amount}))`,
    selectors: {
      [`${thrownCard} > &`]: { animation: `${rise} calc(var(--duration) * 0.35) ease` },
    },
  },
]);
export const edge = styleVariants(sides, ({ amount, color }) => [
  layer,
  {
    border: `2px solid ${color}`,
    borderRadius: swipedRadius,
    opacity: amount,
    pointerEvents: 'none',
  },
]);

export const card = style({
  position: 'relative', // 띠를 가린다.
  width: '100%',
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[12],
  padding: vars.space[16],
  overflow: 'hidden',
  border: `1px solid ${vars.color.border.subtle}`,
  borderRadius: vars.radius.l,
  backgroundColor: vars.palette.gray100,
  transition: 'background-color 240ms ease-out, border-color 240ms ease-out',
  '@media': { [REDUCED_MOTION]: { transition: 'none' } },
  selectors: {
    [`${topCard} > &, ${exitingCard} > &`]: { borderRadius: swipedRadius },
    [`${nextCard} > &`]: {
      backgroundColor: `color-mix(in srgb, ${vars.palette.gray100} calc(100% * var(--amount)), ${vars.palette.gray200})`,
      borderColor: `color-mix(in srgb, ${vars.color.border.subtle} calc(100% * var(--amount)), ${vars.palette.gray300})`,
    },
    [`${deck}[data-dragging] &`]: { transition: 'none' },
  },
});

const shadeTop = style({
  position: 'absolute',
  zIndex: 1,
  inset: '0 0 auto',
  height: 86,
  pointerEvents: 'none',
  transition: 'opacity 240ms ease-out',
  selectors: { [`${deck}[data-dragging] &`]: { transition: 'none' } },
  '@media': { [REDUCED_MOTION]: { transition: 'none' } },
});
export const shade = styleVariants(
  {
    base: { amount: 'calc(1 - var(--amount))', color: '#00000033' },
    DELETE: { amount: 'var(--delete)', color: '#d82c3b52' },
    KEEP: { amount: 'var(--keep)', color: '#5cd10052' },
  },
  ({ amount, color }) => [
    shadeTop,
    { background: `linear-gradient(${color}, transparent)`, opacity: amount },
  ],
);

export const segments = style({
  position: 'absolute',
  zIndex: 1,
  inset: '0 0 auto',
  display: 'flex',
  gap: vars.space[4],
  padding: '13px 19px',
  pointerEvents: 'none',
});

export const segment = style({
  flex: 1,
  height: 3,
  borderRadius: 1.5,
  backgroundColor: vars.palette.gray300,
  opacity: 0.6,
});

export const segmentActive = style({ backgroundColor: vars.color.background, opacity: 1 });

export const media = style({
  position: 'relative',
  flex: 1,
  minHeight: 0,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  overflow: 'hidden',
  borderRadius: vars.radius.m,
  backgroundColor: vars.palette.gray150,
});

export const photo = style({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
  pointerEvents: 'none',
});

export const artwork = style({
  width: '60%',
  height: '80%',
  objectFit: 'contain',
  pointerEvents: 'none',
});

export const info = style({ flexShrink: 0 });

export const shop = style({
  margin: 0,
  ...typography.body2Medium,
  color: vars.color.text.default,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
});

const clamp = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  overflowWrap: 'anywhere',
} as const;

export const title = style({
  margin: 0,
  ...typography.title2Bold,
  ...clamp,
  color: vars.color.text.strong,
  wordBreak: 'keep-all',
});

export const price = style({
  margin: `${vars.space[8]} 0 0`,
  ...typography.title1Bold,
  color: vars.color.text.strong,
});

export const memo = style({
  flexShrink: 0,
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[4],
  padding: vars.space[12],
  borderRadius: vars.radius.m,
  backgroundColor: vars.palette.gray200,
  ...typography.body3Medium,
});

export const memoLabel = style({ margin: 0, color: vars.color.text.default });
export const memoText = style({ margin: 0, ...clamp, color: vars.color.text.strong });

export const skeletonMedia = style([media, { backgroundColor: vars.palette.gray200 }]);

const line = style({ backgroundColor: vars.palette.gray300, borderRadius: vars.radius.xs });
export const skeletonLine = styleVariants({
  shop: [line, { width: '20%', height: 12, margin: '5px 0 10px' }],
  title: [line, { width: '70%', height: 16 }],
  price: [line, { width: '32%', height: 20, margin: '15px 0 4px' }],
  memoLabel: [line, { width: '20%', height: 10, margin: '4px 0' }],
  memoText: [line, { width: '46%', height: 12, margin: '3px 0' }],
});

export const actions = style({
  position: 'relative',
  flexShrink: 0,
  display: 'flex',
  gap: vars.space[8],
  padding: `28px ${vars.space[16]} 11px`,
});

// 안내가 덮을 때도 버튼은 밝게 남는다.
export const actionsAboveGuide = style({ zIndex: 3 });

export const action = style({ flex: 1, minWidth: 0, selectors: { '&&': { padding: 0 } } });
export const deleteAction = style([
  action,
  { selectors: { '&&:not(:disabled)': { color: vars.color.accent.red } } },
]);

export const undoSlot = style({
  position: 'relative',
  flexShrink: 0,
  height: 23,
  transition: 'height 240ms ease-out',
  '@media': { [REDUCED_MOTION]: { transition: 'none' } },
});

export const undoToast = style({
  position: 'absolute',
  bottom: 0,
  left: 0,
  right: 0,
  width: 'fit-content',
  margin: '0 auto',
  padding: vars.space[12],
  borderRadius: vars.radius.s,
  backgroundColor: vars.palette.gray900,
  color: vars.color.text.white,
  ...typography.body2Medium,
  whiteSpace: 'nowrap',
});
export const undoButton = style({
  display: 'flex',
  gap: vars.space[12],
  margin: `calc(-1 * ${vars.space[12]})`,
  padding: vars.space[12],
  border: 'none',
  background: 'none',
  color: 'inherit',
  font: 'inherit',
});

export const result = style({
  flex: 1,
  minHeight: 0,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  alignItems: 'stretch',
  gap: vars.space[24],
  // 시안은 가운데보다 21px 위
  padding: `${vars.space[16]} ${vars.space[16]} 58px`,
  overflowY: 'auto',
  textAlign: 'center',
});

export const resultHead = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 13,
});

export const completeIcon = style({ width: 64, height: 64, padding: 2.67 });

export const emptyIcon = style({
  width: 64,
  height: 64,
  display: 'grid',
  placeItems: 'center',
  borderRadius: vars.radius.full,
  backgroundColor: vars.palette.lime50,
  color: vars.palette.lime800,
  fontSize: 28,
});

export const resultTitle = style({
  margin: 0,
  ...typography.headline2Bold,
  color: vars.color.text.strong,
  whiteSpace: 'pre-line',
  wordBreak: 'keep-all',
});

export const emptyText = style({
  margin: 0,
  ...typography.body2Medium,
  color: vars.color.text.default,
  whiteSpace: 'pre-line',
});

export const report = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[4],
  margin: '0 3px',
  padding: '19px 11px',
  border: `1px solid ${vars.color.border.subtle}`,
  borderRadius: vars.radius.l,
});

export const reportCounts = style({
  display: 'flex',
  justifyContent: 'center',
  gap: vars.space[4],
  margin: `0 0 ${vars.space[12]}`,
  padding: 0,
  listStyle: 'none',
});

export const reportCount = style({
  padding: `2px ${vars.space[8]}`,
  borderRadius: vars.radius.full,
  ...typography.body3Medium,
  backgroundColor: vars.palette.gray150,
  color: vars.color.text.default,
});

export const reportTotal = style([
  reportCount,
  {
    ...typography.caption1Bold,
    backgroundColor: vars.palette.gray900,
    color: vars.color.text.white,
  },
]);

export const reportLabel = style({
  margin: 0,
  ...typography.subtitle1Semibold,
  color: vars.color.text.strong,
});

export const reportAmount = style({
  margin: 0,
  ...typography.headline1Bold,
  color: vars.palette.lime700,
});

export const reportNote = style({
  margin: `${vars.space[4]} 0 0`,
  ...typography.body3Medium,
  color: vars.palette.gray600,
});

export const status = style({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: vars.space[12],
  ...typography.body2Medium,
  color: vars.color.text.default,
});

// 사용법. 터치는 아래 카드·버튼이 받는다.
export const guide = style({
  position: 'absolute',
  inset: 0,
  zIndex: 2,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  paddingBottom: 97,
  color: vars.color.text.white,
  pointerEvents: 'none',
  '::before': {
    content: '',
    position: 'fixed',
    inset: 0,
    zIndex: -1,
    backgroundColor: vars.color.overlay.dimmed,
  },
});

export const guideBody = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: vars.space[24],
});

export const guideRow = style({ display: 'flex', alignItems: 'center', gap: vars.space[8] });

const chip = style({
  padding: `${vars.space[6]} ${vars.space[16]}`,
  borderRadius: vars.radius.full,
  ...typography.caption1Bold,
});

export const guideChip = styleVariants({
  delete: [
    chip,
    {
      marginRight: vars.space[8],
      backgroundColor: vars.color.secondary.default,
      color: vars.color.status.negative,
    },
  ],
  keep: [
    chip,
    {
      marginLeft: vars.space[8],
      backgroundColor: vars.color.primary.default,
      color: vars.color.icon.strong,
    },
  ],
});

export const guideHands = style({ display: 'flex', alignItems: 'center', gap: vars.space[8] });
const hand = style({ lineHeight: 1, textAlign: 'center' });
export const guideHand = style([hand, { width: 42, fontSize: 41.45 }]);
export const guideHandFaded = style([hand, { width: 25, fontSize: 24.5, opacity: 0.35 }]);

export const guideLine = style({
  width: 190,
  height: 1.4,
  stroke: vars.palette.gray150,
  strokeWidth: 1.4,
  strokeLinecap: 'round',
  strokeDasharray: '3.3 6.43',
});

export const guideMessage = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: vars.space[6],
  textAlign: 'center',
  textShadow: '0 0 12px rgba(0, 0, 0, 0.64), 0 0 4px rgba(0, 0, 0, 0.32)',
});

export const guideTitle = style({ ...typography.title1Bold, whiteSpace: 'pre-line' });
export const guideText = style({
  ...typography.subtitle1Semibold,
  color: vars.palette.gray200,
});

export const guideOptOut = style({ minHeight: 44, pointerEvents: 'auto' });
globalStyle(`${guideOptOut} > span[aria-hidden]`, { width: 20, height: 20 });
