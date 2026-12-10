import { globalStyle, keyframes, style } from '@vanilla-extract/css';
import { typography, vars } from '../../styles/theme.css';
import { viewportHeight, pageMaxWidth } from '../../styles/viewport';

// Figma "F. 휴지통 & 지정 복구" (1162:8906)

export const page = style({
  minHeight: viewportHeight,
  maxWidth: pageMaxWidth,
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
});

export const body = style({ flex: 1, display: 'flex', flexDirection: 'column' });

// Figma 휴지통 헤더는 아래에 구분선이 있다(border/subtle).
export const header = style({ borderBottom: `1px solid ${vars.color.border.subtle}` });

export const headerAction = style({
  padding: 0,
  border: 'none',
  background: 'none',
  ...typography.subtitle1Semibold,
  color: vars.color.text.strong,
});

// 선택 모드 상단 "전체 선택 · N개 선택"
export const selectBar = style({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  padding: `${vars.space[16]} ${vars.space[16]} 0`,
});

export const selectAll = style({});

globalStyle(`${selectAll} > span:last-child`, { color: vars.color.text.default });

export const selectedCount = style({ ...typography.subtitle1Bold, color: vars.color.text.strong });

export const list = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[12],
  margin: 0,
  padding: `18px ${vars.space[16]} ${vars.space[24]}`,
  listStyle: 'none',
});

export const card = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[16],
  padding: `${vars.space[12]} ${vars.space[16]}`,
  border: 'none',
  borderRadius: vars.radius.l,
  backgroundColor: vars.palette.gray100,
  // 길게 눌러 선택할 때 iOS 글자 선택·확대 메뉴가 뜨지 않게 한다.
  userSelect: 'none',
  WebkitUserSelect: 'none',
  WebkitTouchCallout: 'none',
});

// 선택 모드에서는 버튼이 빠지고 카드 전체가 선택 버튼이 된다.
export const selectableCard = style([
  card,
  {
    width: '100%',
    gap: vars.space[8],
    textAlign: 'left',
    color: 'inherit',
    font: 'inherit',
    selectors: {
      // 테두리 대신 안쪽 그림자로 그려서, 선택해도 카드 크기(Figma 126px)가 바뀌지 않게 한다.
      '&[aria-pressed="true"]': { boxShadow: `inset 0 0 0 1px ${vars.color.border.default}` },
      '&:focus-visible': { outline: `2px solid ${vars.palette.lime600}`, outlineOffset: 2 },
    },
  },
]);

export const item = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[12],
  width: '100%',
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

export const boardThumb = style([thumb, { backgroundColor: vars.palette.gray150 }]);

export const photo = style({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  objectFit: 'cover',
});

export const fallback = style({ width: 48, height: 48, objectFit: 'contain' });

export const details = style({ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' });

export const row = style({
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
  color: vars.color.icon.strong,
});

export const price = style({
  flexShrink: 0,
  ...typography.subtitle1Semibold,
  color: vars.color.text.strong,
});

export const dday = style({ display: 'flex', gap: 6, ...typography.body3Medium });

export const ddayCount = style({ ...typography.caption1Bold, color: vars.palette.lime700 });

export const ddayLabel = style({ color: vars.color.icon.default });

export const actions = style({ display: 'flex', gap: vars.space[8] });

export const action = style({
  flex: 1,
  height: 32,
  padding: 0,
  border: 'none',
  borderRadius: vars.radius.s,
  backgroundColor: vars.color.background,
  ...typography.caption1Bold,
  color: vars.color.text.strong,
  ':active': { backgroundColor: vars.palette.gray150 },
  ':disabled': { color: vars.color.text.disabled },
  ':focus-visible': { outline: `2px solid ${vars.palette.lime600}`, outlineOffset: 2 },
});

export const destructiveAction = style([action, { color: vars.color.accent.red }]);

export const empty = style({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 13,
  // 하단 탭만큼 올려 Figma 처럼 화면 가운데보다 조금 위에 둔다.
  paddingBottom: 103,
});

export const emptyIcon = style({ display: 'grid', placeItems: 'center', width: 64, height: 64 });

export const emptyText = style({
  margin: 0,
  ...typography.title2Bold,
  color: vars.color.text.default,
});

export const status = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: vars.space[12],
  padding: `${vars.space[48]} ${vars.space[16]}`,
  ...typography.body2Medium,
  color: vars.color.text.default,
  textAlign: 'center',
});

export const skeleton = style({
  height: 126,
  borderRadius: vars.radius.l,
  backgroundColor: vars.palette.gray100,
});

// 선택 모드 하단 "선택한 N개 영구 삭제"
export const selectFooter = style({
  position: 'sticky',
  bottom: 0,
  padding: `${vars.space[16]} ${vars.space[16]} calc(${vars.space[16]} + env(safe-area-inset-bottom))`,
  backgroundColor: vars.color.background,
});

// 복구 보드 시트
export const boardList = style({
  display: 'flex',
  flexDirection: 'column',
  gap: vars.space[8],
  margin: 0,
  padding: `0 ${vars.space[16]}`,
  listStyle: 'none',
});

export const sheetFooter = style({ padding: vars.space[16] });

// Checkbox 의 문구 자리에 썸네일·이름을 넣고, 순서를 뒤집어 체크박스를 오른쪽 끝에 둔다.
export const boardOption = style({
  display: 'flex',
  flexDirection: 'row-reverse',
  width: '100%',
  gap: vars.space[12],
  cursor: 'pointer',
});

globalStyle(`${boardOption} > span:last-child`, {
  flex: 1,
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[12],
});

export const boardText = style({ minWidth: 0, display: 'flex', flexDirection: 'column' });

export const boardName = style({
  ...typography.subtitle1Semibold,
  ...ellipsis,
  color: vars.color.text.strong,
});

export const boardCount = style({ ...typography.caption2Medium, color: vars.color.text.default });

// 보드를 불러오는 동안의 줄. 실제 줄(썸네일·이름 22px·개수 16px·체크박스 24px)과 같은 크기라 다 불러와도 밀리지 않는다.
const pulse = keyframes({ '50%': { opacity: 0.5 } });

const boardSkeleton = style({
  flexShrink: 0,
  borderRadius: 4,
  backgroundColor: vars.palette.gray200,
  animation: `${pulse} 1.2s ease-in-out infinite`,
  '@media': { '(prefers-reduced-motion: reduce)': { animation: 'none' } },
});

export const boardSkeletonRow = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[12],
});

export const boardSkeletonText = style({ flex: 1, display: 'flex', flexDirection: 'column' });

export const boardSkeletonThumb = style([
  boardSkeleton,
  { width: 54, height: 54, borderRadius: vars.radius.s },
]);

export const boardSkeletonName = style([
  boardSkeleton,
  { width: '45%', height: 14, margin: '4px 0' },
]);

export const boardSkeletonCount = style([
  boardSkeleton,
  { width: 24, height: 10, margin: '3px 0' },
]);

export const boardSkeletonCheck = style([
  boardSkeleton,
  { width: 24, height: 24, marginLeft: 'auto', borderRadius: 5.33 },
]);

export const sheetStatus = style({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: vars.space[12],
  padding: `${vars.space[24]} ${vars.space[16]}`,
  ...typography.body2Medium,
  color: vars.color.text.default,
  textAlign: 'center',
});
