import { usePlatform } from '../../bridge/provider';
import { showToast } from '../../components';
import { webClipboard } from '../../platform/clipboard';
import * as styles from './register-product.css';

export function PasteLinkButton({ onPaste }: { onPaste: (url: string) => void }) {
  const { status } = usePlatform();
  // 서버 렌더링 결과와 맞춘다.
  if (status === 'initializing' || !webClipboard.available()) return null;

  async function paste() {
    try {
      const url = await webClipboard.readURL();
      if (url) onPaste(url);
      else showToast('복사한 상품 링크가 없어요');
    } catch {
      showToast('입력창을 길게 눌러 붙여넣어 주세요');
    }
  }

  return (
    <button type="button" className={styles.paste} onClick={() => void paste()}>
      붙여넣기
    </button>
  );
}
