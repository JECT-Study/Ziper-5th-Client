import { createFileRoute } from '@tanstack/react-router';
import { NicknameScreen } from '../../../features/my';

export const Route = createFileRoute('/_app/my/nickname')({
  head: () => ({ meta: [{ title: '프로필 수정 | Ziper' }] }),
  component: NicknameScreen,
});
