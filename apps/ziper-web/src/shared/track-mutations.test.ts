import { beforeEach, expect, it, vi } from 'vitest';
import { saveProductKey, trackMutation, verifyEmailKey } from './track-mutations';

const track = vi.hoisted(() => vi.fn());
const trackLogin = vi.hoisted(() => vi.fn());
vi.mock('./analytics', () => ({ track, trackLogin }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('window', { location: { pathname: '/products/shared' } });
});

it('tracks a product save only when the server confirmed it', () => {
  const input = { metadataSource: 'CLIENT' };
  trackMutation(saveProductKey, { status: 'rejected', reason: 'duplicate' }, input);
  trackMutation(saveProductKey, { status: 'unknown' }, input);
  expect(track).not.toHaveBeenCalled();
  trackMutation(saveProductKey, { status: 'done', boardId: 1 }, input);
  expect(track.mock.calls).toEqual([['product_save', { entry: '외부 공유', input: '자동 입력' }]]);
});

it('does not count a social login that still needs sign-up', () => {
  const variables = { provider: 'kakao' };
  trackMutation(['loginWithOAuthCode'], { data: { authType: 'SIGNUP_REQUIRED' } }, variables);
  expect(trackLogin).not.toHaveBeenCalled();
  trackMutation(['loginWithOAuthCode'], { data: { authType: 'LOGIN' } }, variables);
  expect(trackLogin.mock.calls).toEqual([['kakao']]);
});

it('never sends the free-text withdrawal reason', () => {
  const data = { reason: 'OTHER', reasonDetail: '제 번호는 010-0000-0000' };
  trackMutation(['withdrawUser'], {}, { data });
  expect(track.mock.calls).toEqual([['withdraw', { reason: '기타' }]]);
});

it('ignores a wrong verification code and unknown mutations', () => {
  trackMutation(verifyEmailKey, 'mismatch', {});
  trackMutation(['reissue'], {}, {});
  trackMutation(undefined, {}, {});
  expect(track).not.toHaveBeenCalled();
});
