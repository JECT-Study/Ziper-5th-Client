import type { FallbackIcon } from '@ziper/api/product-fields';
import { useEffect, useRef, useState } from 'react';
import * as v from 'valibot';
import accessory from '../../assets/product-save/accessory.png';
import beauty from '../../assets/product-save/beauty.png';
import pants from '../../assets/product-save/pants.png';
import skirt from '../../assets/product-save/skirt.png';
import tops from '../../assets/product-save/tops.png';
import { Icon } from '../../components';
import { productFields } from './product-schema';
import type { useLinkedImage } from './use-linked-image';
import type { CardImage } from './use-save-product';
import * as styles from './product-save.css';

const templates: readonly { id: FallbackIcon; label: string; src: string }[] = [
  { id: 'TOP', label: '상의', src: tops },
  { id: 'PANTS', label: '하의', src: pants },
  { id: 'SKIRT', label: '스커트', src: skirt },
  { id: 'ACCESSORY', label: '패션잡화', src: accessory },
  { id: 'BEAUTY', label: '뷰티', src: beauty },
];

export function CardImagePicker({
  image,
  setImage,
  linkedURL,
  linkedImage,
  shop,
  name,
  price,
  hint = '상품 사진을 불러오지 못했어요',
}: {
  image: CardImage | null;
  setImage: (value: CardImage) => void;
  linkedURL: string | null | undefined;
  linkedImage: ReturnType<typeof useLinkedImage>;
  shop: string;
  name: string;
  price: string;
  hint?: string;
}) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [previewURL, setPreviewURL] = useState<string | null>(null);
  const [invalidImage, setInvalidImage] = useState(false);
  const file = image?.kind === 'upload' ? image.file : null;
  useEffect(() => {
    if (!file) return;
    const objectURL = URL.createObjectURL(file);
    setPreviewURL(objectURL);
    return () => URL.revokeObjectURL(objectURL);
  }, [file]);
  const preview = file && previewURL;
  const amount = v.safeParse(productFields.price, price);
  const { attempt, status, settle } = linkedImage;

  function select(next: CardImage) {
    setInvalidImage(false);
    setImage(next);
  }

  return (
    <section className={styles.cardImage} aria-label="카드 이미지">
      <input
        type="file"
        ref={fileInput}
        hidden
        aria-label="카드 이미지 파일"
        accept="image/jpeg,image/png,image/webp"
        onChange={(event) => {
          const next = event.currentTarget.files?.[0];
          if (!next) return;
          event.currentTarget.value = '';
          const valid =
            /^image\/(jpeg|png|webp)$/.test(next.type) &&
            next.size > 0 &&
            next.size <= 5 * 1024 * 1024;
          if (valid) select({ kind: 'upload', file: next });
          else setInvalidImage(true);
        }}
      />
      {linkedURL && status !== 'failed' ? (
        <div className={styles.productCard}>
          <div className={styles.productImage}>
            {/* 되돌릴 때 다시 받지 않도록 숨기기만 한다. */}
            <img
              key={attempt}
              className={styles.productPhoto}
              src={linkedURL}
              alt={status === 'ready' ? '상품 사진' : ''}
              hidden={Boolean(preview)}
              referrerPolicy="no-referrer"
              onLoad={() => settle(attempt, true)}
              onError={() => settle(attempt, false)}
            />
            {preview && (
              <img className={styles.productPhoto} src={preview} alt="카드 이미지 미리보기" />
            )}
          </div>
          <div className={styles.productInfo}>
            <span>{shop}</span>
            <span className={styles.productName}>{name}</span>
            {amount.success && (
              <strong className={styles.productPrice}>
                {amount.output.toLocaleString('ko-KR')}원
              </strong>
            )}
          </div>
          <div className={styles.imageActions}>
            <button
              type="button"
              className={styles.imageAction}
              onClick={() => fileInput.current?.click()}
            >
              이미지 변경
            </button>
            {file && status === 'ready' && (
              <button
                type="button"
                className={styles.imageAction}
                onClick={() => select({ kind: 'linked-product', url: linkedURL })}
              >
                상품 이미지 사용
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          <div className={styles.imageHint} role="status">
            <Icon name="exclamation-circle-fill" size={20} className={styles.imageHintIcon} />
            <p className={styles.imageHintTitle}>
              {hint}
              <span className={styles.imageHintText}>대신 사용할 도안을 선택해 주세요.</span>
            </p>
          </div>
          <div className={styles.cardOptions}>
            {templates.map((template) => (
              <button
                key={template.id}
                type="button"
                className={styles.cardOption}
                aria-pressed={image?.kind === 'template' && image.id === template.id}
                onClick={() => select({ kind: 'template', id: template.id })}
              >
                <img className={styles.template} src={template.src} alt="" />
                {template.label}
              </button>
            ))}
            <button
              type="button"
              className={styles.cardOption}
              aria-pressed={file !== null}
              onClick={() => fileInput.current?.click()}
            >
              {preview ? (
                <img className={styles.upload} src={preview} alt="" />
              ) : (
                <span className={styles.upload}>
                  <Icon name="plus-small-line" />
                </span>
              )}
              직접 올리기
            </button>
          </div>
        </>
      )}
      {invalidImage && (
        <p className={styles.error} role="alert">
          5MB 이하의 JPG, PNG, WebP 이미지를 선택해 주세요.
        </p>
      )}
    </section>
  );
}
