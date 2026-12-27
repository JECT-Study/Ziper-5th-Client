import { Icon } from '../../components';
import art from '../../assets/home/rediscovery-banner.png';
import * as styles from './home.css';

type RediscoveryBannerProps = {
  /** 아직 모르거나 불러오지 못하면 없다. */
  count?: number;
  onOpen: () => void;
  onRegister: () => void;
};

export function RediscoveryBanner({ count, onOpen, onRegister }: RediscoveryBannerProps) {
  const empty = count === 0;
  return (
    <section className={styles.bannerSection} aria-label={empty ? '상품 저장' : '재발견'}>
      <button type="button" className={styles.banner} onClick={empty ? onRegister : onOpen}>
        <img className={styles.bannerArt} src={art} alt="" />
        <span className={styles.bannerText}>
          <span className={styles.bannerCaption}>
            {empty
              ? '다시 볼 상품이 없어요'
              : `14일 넘게 안 본 상품${count === undefined ? '' : ` ${count}개`}`}
          </span>
          <strong className={styles.bannerTitle}>
            {empty ? '상품 저장 바로가기' : '재발견 바로가기'}
          </strong>
        </span>
        <Icon className={styles.bannerChevron} name="chevron-right-line" size={20} />
      </button>
    </section>
  );
}
