import { useNavigate } from '@tanstack/react-router';
import { useWithdrawUser } from '@ziper/api';
import { errorMessage, isRejected } from '@ziper/api/http';
import type { WithdrawUserRequestReason as Reason } from '@ziper/api/schemas';
import { useState } from 'react';
import { Button, Checkbox, Footer, HeaderSub, Radio, TextField, showToast } from '../../components';
import { useLogout } from '../auth';
import { useLeave } from './use-leave';
import * as styles from './withdraw.css';

const REASONS: { value: Reason; label: string }[] = [
  { value: 'RARELY_USED', label: '앱을 자주 사용하지 않아요' },
  { value: 'HARD_TO_USE', label: '원하는 기능을 찾기 어려워요' },
  { value: 'INCONVENIENT_SAVING', label: '상품 저장 과정이 불편해요' },
  { value: 'OTHER', label: '기타 (직접 입력)' },
];

// 백엔드 규칙: 기타 사유는 앞뒤 공백을 뺀 1~100자.
const DETAIL_MAX = 100;

export function WithdrawScreen() {
  const leave = useLeave();
  const navigate = useNavigate();
  const { logout } = useLogout();
  const withdraw = useWithdrawUser();
  const [reason, setReason] = useState<Reason | null>(null);
  const [detail, setDetail] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const other = reason === 'OTHER';
  const busy = withdraw.isPending || leaving;
  // Figma 버튼 활성화 규칙: 사유 1개 + 영구 삭제 동의 + (기타면 공백을 뺀 입력).
  const canSubmit = reason !== null && agreed && (!other || detail.trim().length > 0);

  // 계정이 지워져 세션이 이미 무효다. 이 기기에 남은 로그인 흔적(쿠키·앱 SDK 세션)을 지우고 시작 화면으로 간다.
  async function finish() {
    setLeaving(true);
    await logout();
    void navigate({ to: '/login', replace: true });
  }

  function submit() {
    if (!reason || !canSubmit || busy) return;
    withdraw.mutate(
      { data: { reason, reasonDetail: other ? detail.trim() : null } },
      {
        onSuccess: () => void finish(),
        onError: (failure) => {
          if (isRejected(failure)) {
            showToast(errorMessage(failure, '탈퇴하지 못했어요. 다시 시도해 주세요.'));
            return;
          }
          // 5xx·응답 유실은 이미 탈퇴됐을 수 있다. 다시 보내지 않고 로그아웃해, 다시 로그인해 보며 확인하게 한다.
          showToast('탈퇴 결과를 확인하지 못했어요. 다시 로그인해 확인해 주세요.');
          void finish();
        },
      },
    );
  }

  return (
    <div className={styles.page}>
      <HeaderSub title="회원 탈퇴" onBack={busy ? undefined : leave} />
      <main className={styles.main}>
        <div className={styles.intro}>
          <h2 className={styles.title}>탈퇴 전에 확인해 주세요</h2>
          <p className={styles.notice}>
            {
              '탈퇴 시 저장된 모든 보드, 상품 카드, 메모/태그\n데이터가 즉시 삭제되며 복구 할 수 없습니다.'
            }
          </p>
        </div>

        <fieldset className={styles.reasons} disabled={busy}>
          <legend className={styles.legend}>
            탈퇴 사유 <span className={styles.required}>*</span>
          </legend>
          <div className={styles.options}>
            {REASONS.map((item) => (
              <Radio
                key={item.value}
                name="withdraw-reason"
                value={item.value}
                checked={reason === item.value}
                onChange={() => setReason(item.value)}
                required
              >
                {item.label}
              </Radio>
            ))}
          </div>
        </fieldset>

        {other && (
          <TextField
            variant="box"
            className={styles.detail}
            label="탈퇴 사유"
            placeholder="탈퇴 사유를 입력해 주세요"
            value={detail}
            onChange={(event) => setDetail(event.target.value)}
            onClear={() => setDetail('')}
            maxLength={DETAIL_MAX}
            disabled={busy}
            autoFocus
          />
        )}

        <Checkbox
          className={styles.agreement}
          checked={agreed}
          disabled={busy}
          onChange={(event) => setAgreed(event.target.checked)}
        >
          {'[필수] 위 내용을 모두 확인했으며,\n모든 데이터 영구 삭제에 동의합니다.'}
        </Checkbox>
      </main>
      <div className={styles.bottom}>
        <Footer>
          <Button disabled={!canSubmit} loading={busy} onClick={submit}>
            탈퇴하기
          </Button>
        </Footer>
      </div>
    </div>
  );
}
