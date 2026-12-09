import { createFileRoute } from '@tanstack/react-router';
import { MyScreen } from '../../../features/my';

export const Route = createFileRoute('/_app/(tabs)/my')({
  head: () => ({ meta: [{ title: '마이 | Ziper' }] }),
  component: MyScreen,
});
