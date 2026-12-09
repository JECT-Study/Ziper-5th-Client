import { useQueryClient } from '@tanstack/react-query';
import { getGetMyProfileQueryKey, useChangeNickname, useGetMyProfile } from '@ziper/api';
import { ApiError, errorMessage, isRejected } from '@ziper/api/http';
import { useState } from 'react';
import { Button, TextField, showToast } from '../../components';
import { NICKNAME_MAX, StepScreen, useNicknameCheck } from '../auth';
import { useLeave } from './use-leave';

// Figma "마이페이지 - 프로필 수정 (닉네임)" (1216:9431 · 1216:9469 · 1220:12514)
export function NicknameScreen() {
  const leave = useLeave();
  const queryClient = useQueryClient();
  const current = useGetMyProfile({ query: { select: ({ data }) => data.nickname } }).data;
  const [nickname, setNickname] = useState('');
  // 저장할 때 서버가 다시 거절한 이유. 입력을 고치면 지운다.
  const [rejected, setRejected] = useState<string>();
  const check = useNicknameCheck(nickname, current);
  const change = useChangeNickname();

  const error = rejected ?? check.error;
  const available = check.available && !rejected;

  function edit(value: string) {
    setNickname(value);
    setRejected(undefined);
  }

  function submit() {
    if (!available || change.isPending) return;
    change.mutate(
      { data: { nickname } },
      {
        onSuccess: () => {
          void queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
          showToast('닉네임이 변경되었습니다.');
          leave();
        },
        onError: (failure) => {
          if (failure instanceof ApiError && failure.code === 'DUPLICATE_NICKNAME') {
            // 확인한 뒤 다른 사람이 먼저 가져갔다.
            setRejected('이미 사용 중인 닉네임입니다');
          } else if (failure instanceof ApiError && failure.code === 'INVALID_NICKNAME') {
            setRejected(errorMessage(failure, '한글, 영문, 숫자 2~10자로 입력해주세요'));
          } else if (!isRejected(failure)) {
            // 5xx·응답 유실은 이미 바뀌었을 수 있다. 다시 보내지 않고 마이에서 결과를 보게 한다.
            void queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
            showToast('변경 결과를 확인하지 못했어요. 마이페이지에서 닉네임을 확인해 주세요.');
            leave();
          } else {
            showToast(errorMessage(failure, '닉네임을 변경하지 못했어요. 다시 시도해 주세요.'));
          }
        },
      },
    );
  }

  return (
    <StepScreen
      headerTitle="프로필 수정"
      onBack={leave}
      title="닉네임을 변경해주세요"
      description="프로필에 표시되는 이름으로, 언제든 변경할 수 있어요"
      actions={
        <Button disabled={!available} loading={change.isPending} onClick={submit}>
          변경 완료
        </Button>
      }
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <TextField
          label="닉네임"
          placeholder={current ?? '닉네임을 입력해 주세요'}
          value={nickname}
          onChange={(event) => edit(event.target.value)}
          onClear={() => edit('')}
          loading={check.checking && !rejected}
          maxLength={NICKNAME_MAX}
          showCounter
          error={error}
          success={available}
          helperText={
            available ? '사용 가능한 닉네임입니다' : '영문 포함 최대 10자 이내로 입력해주세요.'
          }
          enterKeyHint="done"
          autoFocus
        />
      </form>
    </StepScreen>
  );
}
