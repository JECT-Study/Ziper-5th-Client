import { reportLinkStatus } from '@ziper/api';
import type { ProductCardDetailResponse, ProductLinkStatusResponse } from '@ziper/api/schemas';
import type { Input, Output } from '@ziper/bridge/contract';
import { canonicalProductExtractionURL } from '@ziper/product-extraction/link';
import { useEffect, useRef } from 'react';
import { extractionRules } from '../../shared/extraction-rules';

// 쇼핑몰 페이지를 너무 자주 열지 않는다.
const recheckAfterMs = 60 * 60 * 1_000;

export type CheckProductStatus = (
  input: Input<'checkProductStatusV1'>,
  signal: AbortSignal,
) => Promise<Output<'checkProductStatusV1'>>;

/** 앱이 쇼핑몰 페이지에서 읽은 판매 상태를 서버에 알린다. 못 읽으면 저장된 상태를 그대로 둔다. */
export function useLinkStatusCheck(
  product: ProductCardDetailResponse | null,
  check: CheckProductStatus | null,
  onReported: (link: ProductLinkStatusResponse) => void,
) {
  const report = useRef(onReported);
  report.current = onReported;
  const cardId = product?.status === 'PLANNED' ? product.cardId : null;
  const url = product && canonicalProductExtractionURL(product.productUrl);
  const checkedAt = product?.link.checkedAt?.getTime() ?? 0;
  // 확인을 마치면 checkedAt 이 바뀌므로, 들어올 때의 값으로 한 번만 판단한다.
  const entered = useRef({ cardId, checkedAt });
  if (entered.current.cardId !== cardId) entered.current = { cardId, checkedAt };
  useEffect(() => {
    if (!check || cardId === null || !url) return;
    if (Date.now() - entered.current.checkedAt < recheckAfterMs) return;
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      const shops = await extractionRules(signal);
      if (!shops.length) return;
      const status = await check({ url, shops }, signal);
      if (!status || signal.aborted) return;
      const { data } = await reportLinkStatus(
        cardId,
        { status, observedAt: new Date() },
        { signal },
      );
      if (!signal.aborted) report.current(data);
    })().catch(() => {});
    return () => controller.abort();
  }, [check, cardId, url]);
}
