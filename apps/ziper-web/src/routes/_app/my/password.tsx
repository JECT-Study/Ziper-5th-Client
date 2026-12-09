import { createFileRoute } from '@tanstack/react-router';
import { PasswordScreen } from '../../../features/my';

export const Route = createFileRoute('/_app/my/password')({
  head: () => ({ meta: [{ title: '비밀번호 변경 | Ziper' }] }),
  component: PasswordScreen,
});
