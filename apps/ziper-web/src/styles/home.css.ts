import { style } from '@vanilla-extract/css';
import { vars } from './theme.css';
import { viewportHeight, pageMaxWidth } from './viewport';

export const page = style({
  minHeight: viewportHeight,
  maxWidth: pageMaxWidth,
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
});

export const content = style({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  paddingBottom: vars.space[24],
});

export const error = style({
  margin: 0,
  padding: `0 ${vars.space[16]}`,
  color: vars.color.status.negative,
});
