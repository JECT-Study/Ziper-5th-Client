import { expect, it } from 'vitest';
import { swipeProgress } from './swipe-deck';

it.each([
  [0, 0],
  [-40, -0.5],
  [80, 1],
  [-300, -1],
])('turns a %ipx drag on a 320px card into %d', (x, expected) => {
  expect(swipeProgress(x, 320)).toBe(expected);
});
