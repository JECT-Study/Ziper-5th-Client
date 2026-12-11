import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { BridgeError } from '@ziper/bridge/contract';
import { usePlatform } from '../../../bridge/provider';
import { LoadingScreen } from '../../../components';
import { useIncomingShare } from '../../../features/product-save/incoming-share';
import { ConnectedProductSave } from '../../../features/product-save/connected-product-save';
import { ScreenShell } from '../../../features/product-save/product-save-screen';

export const Route = createFileRoute('/_app/products/shared')({
  component: Incoming,
});

function Incoming() {
  const { platform, status } = usePlatform();
  const share = useIncomingShare({ keepFirst: true });
  const navigate = useNavigate();

  async function dismiss() {
    if (!share) return true;
    try {
      await platform.incomingShare.dismiss(share.id);
      return true;
    } catch (error) {
      // If the screen is already gone the native Back handler owns the same dismissal.
      if (error instanceof BridgeError && error.code === 'PERMISSION_DENIED') return false;
      throw error;
    }
  }

  async function close() {
    if (status !== 'native') await navigate({ to: '/' });
    else if (await dismiss()) await platform.navigation.back();
  }

  if (share)
    return (
      <ConnectedProductSave
        key={share.id}
        url={share.url}
        onClose={close}
        onOpenBoard={async (boardId) => {
          if (!(await dismiss())) throw new BridgeError('PERMISSION_DENIED');
          await platform.navigation.replace(`/boards/${boardId}?saved=1`);
        }}
      />
    );
  const loading = status === 'initializing' || (status === 'native' && share === undefined);
  return (
    <ScreenShell onClose={close}>
      {loading ? (
        <LoadingScreen message="공유 링크를 확인하는 중이에요" />
      ) : (
        <p role="status">공유로 받은 상품 링크가 없어요.</p>
      )}
    </ScreenShell>
  );
}
