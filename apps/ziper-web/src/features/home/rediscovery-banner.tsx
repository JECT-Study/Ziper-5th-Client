import { Icon } from '../../components';
import art from '../../assets/home/rediscovery-banner.png';
import * as styles from './home.css';

type RediscoveryBannerProps = {
  count?: number;
  completed?: number | null;
  onOpen: () => void;
};

/**
 * 14일 넘게 안 본 상품 개수 배너. 개수가 0이어도 항상 보여준다.
 * 개수를 불러오는 동안(count 가 없을 때)은 제목 자리만 비워 두어 불러온 뒤 화면이 밀리지 않게 한다.
 * 오늘 모두 처리했으면 처리한 개수(completed)를 보여준다.
 */
export function RediscoveryBanner({ count, completed, onOpen }: RediscoveryBannerProps) {
  const done = count === 0 && completed;
  const content = (
    <>
      <img className={styles.bannerArt} src={art} alt="" />
      <span className={styles.bannerText}>
        <span className={styles.bannerCaption}>
          {done ? '오늘의 재발견 완료' : '14일 넘게 안 본 상품'}
        </span>
        {count === undefined ? (
          <span className={styles.bannerTitlePending} aria-hidden>
            불러오는 중
          </span>
        ) : (
          <strong className={styles.bannerTitle}>
            {done ? `${completed}개 모두 다시 봤어요` : `${count}개가 기다리고 있어요`}
          </strong>
        )}
      </span>
      <Icon className={styles.bannerChevron} name="chevron-right-line" size={20} />
    </>
  );
  return (
    <section className={styles.bannerSection} aria-label="재발견">
      <button type="button" className={styles.banner} onClick={onOpen}>
        {content}
      </button>
    </section>
  );
}
