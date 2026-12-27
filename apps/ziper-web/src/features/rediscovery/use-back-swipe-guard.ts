import { useEffect, type RefObject } from 'react';
import { usePlatform } from '../../bridge/provider';

/** 카드를 밀 때 앱의 뒤로 가기 제스처가 함께 켜지지 않게 한다. */
export function useBackSwipeGuard(deck: RefObject<HTMLElement | null>) {
  const { platform } = usePlatform();
  useEffect(() => {
    const listeners = new AbortController();
    const { signal } = listeners;
    // iOS 는 웹이 터치를 막으면 화면을 닫지 않는다.
    const claim = (event: Event) => event.preventDefault();
    deck.current?.addEventListener('touchstart', claim, { passive: false, signal });
    if (!/Android/.test(navigator.userAgent)) return () => listeners.abort();

    // Android 는 가장자리 터치를 가져가고(pointercancel) 손을 뗄 때 뒤로 간다. 그때까지 막아 둔다.
    const hold = (event: Event) =>
      platform.holdBack(!!deck.current?.contains(event.target as Node));
    const release = () => platform.holdBack(false);
    document.addEventListener('pointerdown', hold, { signal });
    document.addEventListener('pointerup', release, { signal });
    return () => {
      listeners.abort();
      release();
    };
  }, [deck, platform]);
}
