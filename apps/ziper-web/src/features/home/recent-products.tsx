import type { HomeRecentProductResponse } from '@ziper/api/schemas';
import { Fragment } from 'react';
import { Button } from '../../components';
import { cx } from '../../components/cx';
import { fallbackImages } from '../board/fallback-images';
import { useProductPhoto } from '../board/use-product-photo';
import * as boardStyles from '../board/board.css';
import * as styles from './home.css';

const won = new Intl.NumberFormat('ko-KR');

type RecentProductsProps = {
  products: readonly HomeRecentProductResponse[] | undefined;
  isError: boolean;
  onRetry: () => void;
  onOpen: (cardId: number) => void;
};

export function RecentProducts({ products, isError, onRetry, onOpen }: RecentProductsProps) {
  return (
    <section aria-labelledby="home-recent-title">
      <div className={boardStyles.sectionHeader}>
        <h2 id="home-recent-title" className={boardStyles.sectionTitle}>
          최근 저장
        </h2>
      </div>
      <ul className={styles.recentList} aria-busy={!products && !isError}>
        {isError && !products ? (
          <li>
            <p className={styles.status} role="alert">
              최근 저장한 상품을 불러오지 못했어요.
            </p>
            <div className={styles.statusAction}>
              <Button variant="secondary" size="small" onClick={onRetry}>
                다시 시도
              </Button>
            </div>
          </li>
        ) : !products ? (
          <>
            <RecentItemSkeleton />
            <li className={styles.divider} aria-hidden />
            <RecentItemSkeleton />
          </>
        ) : products.length === 0 ? (
          <li className={styles.status}>아직 저장한 상품이 없어요.</li>
        ) : (
          products.map((product, index) => (
            <Fragment key={product.cardId}>
              {index > 0 && <li className={styles.divider} aria-hidden />}
              <li>
                <RecentItem product={product} onOpen={() => onOpen(product.cardId)} />
              </li>
            </Fragment>
          ))
        )}
      </ul>
    </section>
  );
}

function RecentItem({
  product,
  onOpen,
}: {
  product: HomeRecentProductResponse;
  onOpen: () => void;
}) {
  const { photo, onPhotoError } = useProductPhoto(product);
  const fallback = product.fallbackIcon ? fallbackImages[product.fallbackIcon] : null;
  return (
    <button type="button" className={styles.item} onClick={onOpen}>
      <span className={styles.thumb}>
        {photo ? (
          <img key={photo} className={styles.photo} src={photo} alt="" onError={onPhotoError} />
        ) : (
          fallback && <img className={styles.fallback} src={fallback} alt="" />
        )}
      </span>
      <span className={styles.details}>
        <span className={styles.info}>
          {product.shop && <span className={styles.shop}>{product.shop}</span>}
          <span className={styles.title}>{product.productTitle}</span>
        </span>
        <span className={styles.price}>{won.format(product.price)}원</span>
      </span>
    </button>
  );
}

function RecentItemSkeleton() {
  return (
    <li className={styles.item} aria-hidden>
      <span className={cx(styles.thumb, boardStyles.skeleton)} />
      <span className={cx(boardStyles.skeleton, boardStyles.skeletonName)} />
    </li>
  );
}
