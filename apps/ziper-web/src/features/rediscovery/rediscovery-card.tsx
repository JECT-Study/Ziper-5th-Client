import type { RediscoveryCardResponse } from '@ziper/api/schemas';
import { cx } from '../../components/cx';
import { fallbackImages } from '../board/fallback-images';
import { useProductPhoto } from '../board/use-product-photo';
import * as styles from './rediscovery.css';

const won = new Intl.NumberFormat('ko-KR');

// 카드가 더 많으면 칸이 너무 가늘어져 비율로 나눈다.
const MAX_SEGMENTS = 20;

export type CardProgress = { position: number; total: number };

type RediscoveryCardProps = CardProgress & { card: RediscoveryCardResponse };

function Progress({ position, total }: CardProgress) {
  const count = Math.min(total, MAX_SEGMENTS);
  const active = Math.ceil((position / total) * count);
  return (
    <>
      <span className={styles.shade.base} />
      <span className={styles.shade.DELETE} />
      <span className={styles.shade.KEEP} />
      <div className={styles.segments} role="img" aria-label={`${total}개 중 ${position}번째`}>
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={cx(styles.segment, i < active && styles.segmentActive)} />
        ))}
      </div>
    </>
  );
}

/** 재발견 카드 (Figma "RQ-RED-E2" 1220:13018) */
export function RediscoveryCard({ card, ...progress }: RediscoveryCardProps) {
  const { photo, onPhotoError } = useProductPhoto(card);
  const fallback = card.fallbackIcon ? fallbackImages[card.fallbackIcon] : null;

  return (
    <article className={styles.card} aria-label={card.productTitle}>
      <div className={styles.media}>
        <Progress {...progress} />
        {photo ? (
          <img
            key={photo}
            className={styles.photo}
            src={photo}
            alt=""
            draggable={false}
            onError={onPhotoError}
          />
        ) : (
          fallback && <img className={styles.artwork} src={fallback} alt="" draggable={false} />
        )}
      </div>
      <div className={styles.info}>
        {card.shop && <p className={styles.shop}>{card.shop}</p>}
        <h2 className={styles.title}>{card.productTitle}</h2>
        <p className={styles.price}>{won.format(card.price)}원</p>
      </div>
      {card.memo && (
        <div className={styles.memo}>
          <p className={styles.memoLabel}>한 줄 메모</p>
          <p className={styles.memoText}>{card.memo}</p>
        </div>
      )}
    </article>
  );
}

export function RediscoveryCardSkeleton() {
  return (
    <div className={styles.card} aria-hidden>
      <div className={styles.skeletonMedia}>
        <Progress position={0} total={5} />
      </div>
      <div className={styles.info}>
        <div className={styles.skeletonLine.shop} />
        <div className={styles.skeletonLine.title} />
        <div className={styles.skeletonLine.price} />
      </div>
      <div className={styles.memo}>
        <div className={styles.skeletonLine.memoLabel} />
        <div className={styles.skeletonLine.memoText} />
      </div>
    </div>
  );
}
