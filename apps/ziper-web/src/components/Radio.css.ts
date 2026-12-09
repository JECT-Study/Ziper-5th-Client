import { style } from '@vanilla-extract/css';
import selectedIcon from '../assets/components/radio-selected.svg';
import unselectedIcon from '../assets/components/radio-unselected.svg';
import { typography, vars } from '../styles/theme.css';

export const root = style({
  display: 'flex',
  alignItems: 'center',
  gap: vars.space[8],
});

// 실제 라디오는 접근성을 위해 남겨 두고 화면에서만 숨긴다(Checkbox 와 같은 방식).
export const input = style({
  position: 'absolute',
  width: 1,
  height: 1,
  margin: 0,
  opacity: 0,
});

export const circle = style({
  flexShrink: 0,
  width: 24,
  height: 24,
  backgroundImage: `url("${unselectedIcon}")`,
  backgroundSize: '100% 100%',
  selectors: {
    [`${input}:checked + &`]: { backgroundImage: `url("${selectedIcon}")` },
    [`${input}:focus-visible + &`]: {
      borderRadius: vars.radius.full,
      outline: `2px solid ${vars.palette.lime600}`,
      outlineOffset: 2,
    },
    [`${input}:disabled + &`]: { opacity: 0.5 },
  },
});

export const label = style({
  ...typography.subtitle1Semibold,
  color: vars.color.text.default,
});
