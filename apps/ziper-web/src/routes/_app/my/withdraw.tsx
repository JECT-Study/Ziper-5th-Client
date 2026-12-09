import { createFileRoute } from '@tanstack/react-router';
import { WithdrawScreen } from '../../../features/my';

export const Route = createFileRoute('/_app/my/withdraw')({
  head: () => ({ meta: [{ title: '회원 탈퇴 | Ziper' }] }),
  component: WithdrawScreen,
});
