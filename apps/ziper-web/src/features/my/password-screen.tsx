import { useChangePassword } from '@ziper/api';
import { ApiError, errorMessage, isRejected } from '@ziper/api/http';
import { useState } from 'react';
import * as v from 'valibot';
import { Button, TextField, showToast } from '../../components';
import { StepScreen, passwordSchema, stepFields } from '../auth';
import { useLeave } from './use-leave';

const SAME_PASSWORD = '이전과 동일한 비밀번호는 사용할 수 없습니다.';

// Figma "마이페이지 - 비밀번호 변경" (1220:9786 기본 · 1220:10573 입력 · 1220:11166 에러 · 1220:11483 완료)
export function PasswordScreen() {
  const leave = useLeave();
  const change = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  // 서버가 현재 비밀번호가 틀렸다고 답한 값. 그 값을 고치면 오류를 지운다.
  const [wrongCurrent, setWrongCurrent] = useState<string | null>(null);

  const newValid = v.is(passwordSchema, newPassword);
  const same = newPassword.length > 0 && newPassword === currentPassword;
  const matches = confirm.length > 0 && confirm === newPassword;
  const currentError =
    wrongCurrent !== null && wrongCurrent === currentPassword
      ? '현재 비밀번호가 일치하지 않습니다.'
      : undefined;
  const newError = same ? SAME_PASSWORD : newPassword.length > 0 && !newValid ? true : undefined;
  const canSubmit = currentPassword.length > 0 && newValid && !same && matches && !currentError;

  function submit() {
    if (!canSubmit || change.isPending) return;
    change.mutate(
      { data: { currentPassword, newPassword } },
      {
        onSuccess: () => {
          showToast('비밀번호가 변경되었습니다.');
          leave();
        },
        onError: (failure) => {
          const code = failure instanceof ApiError ? failure.code : undefined;
          if (code === 'CURRENT_PASSWORD_MISMATCH') setWrongCurrent(currentPassword);
          else if (!isRejected(failure)) {
            // 5xx·응답 유실은 이미 바뀌었을 수 있다. 다시 보내면 "현재 비밀번호 불일치"가 나므로 나간다.
            showToast('변경 결과를 확인하지 못했어요. 새 비밀번호로 로그인되는지 확인해 주세요.');
            leave();
          } else {
            // 같은 비밀번호·규칙 위반은 화면에서 먼저 막는다. 시도 횟수 초과(429)·소셜 계정 등은 서버 문구를 그대로 보여준다.
            showToast(errorMessage(failure, '비밀번호를 변경하지 못했어요. 다시 시도해 주세요.'));
          }
        },
      },
    );
  }

  return (
    <StepScreen
      headerTitle="비밀번호 변경"
      onBack={leave}
      title="비밀번호를 변경해주세요"
      actions={
        <Button disabled={!canSubmit} loading={change.isPending} onClick={submit}>
          변경 완료
        </Button>
      }
    >
      <div className={stepFields}>
        <TextField
          label="현재 비밀번호"
          type="password"
          autoComplete="current-password"
          placeholder="현재 비밀번호를 입력해주세요"
          value={currentPassword}
          onChange={(event) => setCurrentPassword(event.target.value)}
          error={currentError}
          autoFocus
        />
        <TextField
          label="새 비밀번호"
          type="password"
          autoComplete="new-password"
          placeholder="새 비밀번호를 입력해주세요"
          value={newPassword}
          onChange={(event) => setNewPassword(event.target.value)}
          helperText={
            newPassword ? '영문, 숫자, 특수문자 조합 8자리 이상으로 입력해주세요.' : undefined
          }
          error={newError}
        />
        <TextField
          label="새 비밀번호 확인"
          type="password"
          autoComplete="new-password"
          placeholder="새 비밀번호를 다시 입력해주세요"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          success={matches}
          helperText={matches ? '비밀번호가 일치합니다.' : undefined}
          error={confirm.length > 0 && !matches ? '비밀번호가 일치하지 않습니다.' : undefined}
        />
      </div>
    </StepScreen>
  );
}
