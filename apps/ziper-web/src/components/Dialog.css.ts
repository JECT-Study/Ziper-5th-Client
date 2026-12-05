import { globalStyle, keyframes, style } from '@vanilla-extract/css';
import { vars } from '../styles/theme.css';

// 어두운 바탕(::backdrop)은 motion 으로 움직일 수 없어 열릴 때는 CSS 로 흐리게 나타낸다.
// 닫힐 때는 모달을 먼저 풀어 ::backdrop 이 없어지므로 fadingBackdrop 이 대신 사라진다(Dialog.tsx).
const backdropIn = keyframes({ from: { opacity: 0 } });

export const dialog = style({
  position: 'fixed',
  border: 0,
  padding: 0,
  color: vars.color.text.strong,
  backgroundColor: vars.color.background,
  flexDirection: 'column',
  selectors: {
    '&[open]': { display: 'flex' },
    // 닫히는 모션이 도는 동안에는 누를 수 없다. 모달이 풀려 맨 위 층(top layer)을 벗어나므로 z-index 로 올린다.
    '&[data-closing]': { pointerEvents: 'none', zIndex: 1001 },
  },
  '::backdrop': {
    backgroundColor: vars.color.overlay.dimmed,
    animation: `${backdropIn} 0.3s cubic-bezier(0.23, 1, 0.32, 1)`,
  },
});

export const fadingBackdrop = style({
  position: 'fixed',
  inset: 0,
  zIndex: 1000,
  pointerEvents: 'none',
  backgroundColor: vars.color.overlay.dimmed,
});
globalStyle(`${dialog}[data-dismiss-on-backdrop]::backdrop`, { cursor: 'pointer' });
globalStyle(`body:has(${dialog}[open])`, { overflow: 'hidden' });
