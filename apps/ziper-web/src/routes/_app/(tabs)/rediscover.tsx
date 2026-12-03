import { createFileRoute } from '@tanstack/react-router';
import { RediscoveryScreen } from '../../../features/rediscovery';

export const Route = createFileRoute('/_app/(tabs)/rediscover')({
  head: () => ({ meta: [{ title: '재발견 | Ziper' }] }),
  component: RediscoveryScreen,
});
