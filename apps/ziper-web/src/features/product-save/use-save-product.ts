import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  createProductCard,
  getGetBoardsQueryKey,
  getGetBoardProductsInfiniteQueryKey,
  getGetHomeSummaryQueryKey,
  getListTagsQueryKey,
  uploadImage,
} from '@ziper/api';
import { ApiError } from '@ziper/api/http';
import type { FallbackIcon } from '@ziper/api/product-fields';
import { useState } from 'react';
import { saveProductKey } from '../../shared/track-mutations';

export type CardImage =
  | { kind: 'linked-product'; url: string }
  | { kind: 'template'; id: FallbackIcon }
  | { kind: 'upload'; file: File };

export type ProductSaveInput = {
  url: string;
  sharedUrl: string | null;
  shop: string;
  name: string;
  price: number;
  image: CardImage;
  tags: readonly string[];
  memo: string;
  boardIds: readonly number[];
  metadataSource: 'CLIENT' | 'MANUAL';
};

/**
 * - rejected: 서버가 거절해 아무것도 저장되지 않았다.
 * - unknown: 응답 유실·5xx 등으로 이미 저장됐을 수 있어 같은 화면에서 다시 보내지 않는다.
 */
export type ProductSaveResult =
  | { status: 'done'; boardId: number }
  | { status: 'duplicate' }
  | { status: 'rejected'; reason: 'auth-required' | 'failed' }
  | { status: 'unknown' };

async function save(
  { image, ...input }: ProductSaveInput,
  uploaded: WeakMap<File, number>,
): Promise<ProductSaveResult> {
  let imageFileId: number | null = null;
  if (image.kind === 'upload') {
    try {
      imageFileId =
        uploaded.get(image.file) ?? (await uploadImage({ file: image.file })).data.fileId;
      uploaded.set(image.file, imageFileId);
    } catch (error) {
      // 상품 등록은 아직 보내지 않았다.
      return {
        status: 'rejected',
        reason: error instanceof ApiError && error.status === 401 ? 'auth-required' : 'failed',
      };
    }
  }
  try {
    await createProductCard({
      productUrl: input.url,
      sharedUrl: input.sharedUrl,
      shop: input.shop || null,
      productTitle: input.name,
      price: input.price,
      memo: input.memo || null,
      tags: [...input.tags],
      boardIds: [...input.boardIds],
      metadataSource: input.metadataSource,
      imageUrl: image.kind === 'linked-product' ? image.url : null,
      imageFileId,
      fallbackIcon: image.kind === 'template' ? image.id : null,
    });
    return { status: 'done', boardId: input.boardIds[0] };
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 401) return { status: 'rejected', reason: 'auth-required' };
      if (error.status === 409 && error.code === 'DUPLICATE_PRODUCT_URL')
        return { status: 'duplicate' };
      if (image.kind === 'upload' && error.status === 404) uploaded.delete(image.file);
      if ([400, 403, 404].includes(error.status)) return { status: 'rejected', reason: 'failed' };
    }
    return { status: 'unknown' };
  }
}

export function useSaveProduct() {
  const queryClient = useQueryClient();
  // 저장이 거절돼 다시 보낼 때 같은 사진을 또 올리지 않는다.
  const [uploaded] = useState(() => new WeakMap<File, number>());
  return useMutation({
    mutationKey: saveProductKey,
    mutationFn: (input: ProductSaveInput) => save(input, uploaded),
    onSuccess: (result, { boardIds }) => {
      if (result.status === 'done') {
        void queryClient.invalidateQueries({ queryKey: getListTagsQueryKey() });
        for (const boardId of boardIds) {
          void queryClient.invalidateQueries({
            queryKey: getGetBoardProductsInfiniteQueryKey(boardId),
          });
        }
        void queryClient.invalidateQueries({ queryKey: getGetBoardsQueryKey() });
        void queryClient.invalidateQueries({ queryKey: getGetHomeSummaryQueryKey() });
      }
    },
  });
}
