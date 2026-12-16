import {
  getChangeNicknameMutationKey,
  getChangePasswordMutationKey,
  getCreateBoardMutationKey,
  getDeleteBoardMutationKey,
  getDeleteProductCardMutationKey,
  getDeleteTrashProductsMutationKey,
  getGetRediscoveryReportMutationKey,
  getLoginWithEmailMutationKey,
  getLoginWithOAuthCodeMutationKey,
  getPurchaseProductMutationKey,
  getRenameBoardMutationKey,
  getRestoreTrashProductMutationKey,
  getSignupWithEmailMutationKey,
  getSignupWithOAuthMutationKey,
  getUpdateProductCardMutationKey,
  getWithdrawUserMutationKey,
  type DeleteTrashProductsMutationVariables,
  type GetRediscoveryReportMutationVariables,
  type LoginWithOAuthCodeMutationResult,
  type LoginWithOAuthCodeMutationVariables,
  type WithdrawUserMutationVariables,
} from '@ziper/api';
import type { WithdrawUserRequestReason } from '@ziper/api/schemas';
import type { VerifyResult } from '../features/auth/hooks/useVerifyEmailCode';
import type {
  ProductSaveInput,
  ProductSaveResult,
} from '../features/product-save/use-save-product';
import { track, trackLogin } from './analytics';

/** 생성된 훅이 아니라 직접 만든 mutation 에 붙이는 이름. */
export const saveProductKey = ['saveProduct'] as const;
export const verifyEmailKey = ['verifyEmail'] as const;

// 기타 사유의 직접 입력 글은 개인정보가 섞일 수 있어 보내지 않는다.
const withdrawReasons: Record<WithdrawUserRequestReason, string> = {
  RARELY_USED: '자주 사용하지 않음',
  HARD_TO_USE: '기능 찾기 어려움',
  INCONVENIENT_SAVING: '저장 과정 불편',
  OTHER: '기타',
};

const trackers: Record<string, (result: unknown, variables: unknown) => void> = {
  [getLoginWithEmailMutationKey()[0]]: () => trackLogin('email'),
  [getLoginWithOAuthCodeMutationKey()[0]]: (result, variables) => {
    const { data } = result as LoginWithOAuthCodeMutationResult;
    // 처음 온 사람은 아직 로그인된 게 아니다. 약관에 동의하면 sign_up 으로 센다.
    if (data.authType === 'SIGNUP_REQUIRED') return;
    trackLogin((variables as LoginWithOAuthCodeMutationVariables).provider);
  },
  [verifyEmailKey[0]]: (result) => {
    if ((result as VerifyResult) === 'verified') track('sign_up_email_verified');
  },
  [getSignupWithEmailMutationKey()[0]]: () => track('sign_up', { method: '이메일' }),
  [getSignupWithOAuthMutationKey()[0]]: () => track('sign_up', { method: '소셜' }),
  [getWithdrawUserMutationKey()[0]]: (_, variables) =>
    track('withdraw', {
      reason: withdrawReasons[(variables as WithdrawUserMutationVariables).data.reason],
    }),
  [getChangeNicknameMutationKey()[0]]: () => track('nickname_change'),
  [getChangePasswordMutationKey()[0]]: () => track('password_change'),

  [saveProductKey[0]]: (result, variables) => {
    // 이 mutation 은 저장에 실패해도 던지지 않고 결과로 알려 준다.
    if ((result as ProductSaveResult).status !== 'done') return;
    track('product_save', {
      entry: window.location.pathname === '/products/shared' ? '외부 공유' : '링크 입력',
      input:
        (variables as ProductSaveInput).metadataSource === 'CLIENT' ? '자동 입력' : '직접 입력',
    });
  },
  [getUpdateProductCardMutationKey()[0]]: () => track('product_edit'),
  // GA4 가 매출로 집계하는 purchase 와 겹치지 않는 이름을 쓴다.
  [getPurchaseProductMutationKey()[0]]: () => track('product_purchase'),
  [getDeleteProductCardMutationKey()[0]]: () => track('product_trash'),
  [getRestoreTrashProductMutationKey()[0]]: () => track('product_restore'),
  [getDeleteTrashProductsMutationKey()[0]]: (_, variables) =>
    track('product_delete_forever', {
      product_count: (variables as DeleteTrashProductsMutationVariables).data.productIds.length,
    }),

  [getCreateBoardMutationKey()[0]]: () => track('board_create'),
  [getRenameBoardMutationKey()[0]]: () => track('board_rename'),
  [getDeleteBoardMutationKey()[0]]: () => track('board_delete'),

  // 결과 리포트는 마지막 카드까지 처리했을 때만 요청한다.
  [getGetRediscoveryReportMutationKey()[0]]: (_, variables) =>
    track('rediscovery_complete', {
      product_count: (variables as GetRediscoveryReportMutationVariables).data.items.length,
    }),
};

/** 성공한 mutation 을 GA4 이벤트로 남긴다. 재발견 처리는 되돌리기가 있어 세션 훅에서 직접 남긴다. */
export function trackMutation(key: readonly unknown[] | undefined, result: unknown, vars: unknown) {
  trackers[String(key?.[0])]?.(result, vars);
}
