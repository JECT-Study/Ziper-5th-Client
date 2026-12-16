import { useState } from 'react';
import { isProductExtractionURL } from '@ziper/product-extraction/link';
import { LoadingScreen } from '../../components';
import { usePlatform } from '../../bridge/provider';
import { ProductSaveScreen } from './product-save-screen';

type Props = Pick<Parameters<typeof ProductSaveScreen>[0], 'url' | 'onClose' | 'onOpenBoard'>;

export function ConnectedProductSave(props: Props) {
  const { platform, status } = usePlatform();
  const settled = status === 'closed' || status === 'initializing' ? null : status;
  // 숨겨진 문서는 브릿지를 놓을 뿐, 직접 입력으로 바뀐 게 아니다.
  const [mode, setMode] = useState(settled);
  if (settled && mode !== settled) setMode(settled);
  const auto = mode === 'native' && props.url && isProductExtractionURL(props.url, true);
  if (!mode) return <LoadingScreen message="상품 정보를 불러오는 중이에요" cover />;
  return (
    <ProductSaveScreen
      key={mode}
      {...props}
      paused={!settled}
      extract={auto ? platform.extractProduct : null}
      entryMode={auto ? 'auto' : mode === 'web' ? 'web' : 'manual'}
    />
  );
}
