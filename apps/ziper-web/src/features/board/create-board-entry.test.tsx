// @vitest-environment happy-dom
import { getGetBoardsMockHandler } from '@ziper/api/msw';
import { act, type ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { render } from '../../test/dom';
import { server } from '../../test/server';
import { BoardsScreen } from './boards-screen';
import { HomeBoards } from './home-boards';

vi.mock('@tanstack/react-router', () => ({ useNavigate: () => vi.fn(), useRouter: () => null }));
vi.mock('../../shared/use-tab-navigation', () => ({ useTabNavigation: () => vi.fn() }));
vi.mock('../../bridge/provider', () => ({
  usePlatform: () => ({ status: 'web', platform: { navigation: { push: vi.fn() } } }),
}));

beforeEach(() => {
  server.use(
    getGetBoardsMockHandler({
      boards: [],
      purchasedSummary: { productCount: 0, previewImages: [] },
    }),
  );
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (
    this: HTMLDialogElement,
  ) {
    this.open = true;
  });
});

it.each<[string, ReactNode, string]>([
  ['home', <HomeBoards />, '#home-boards-title + button'],
  ['board tab', <BoardsScreen />, 'header button[aria-label="새 보드 만들기"]'],
])('creates a board from the %s header', async (_, screen, selector) => {
  await render(screen);
  await act(async () => document.querySelector<HTMLButtonElement>(selector)!.click());
  expect(document.querySelector('dialog')?.textContent).toContain('보드 만들기');
});
