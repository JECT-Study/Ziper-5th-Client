import { Icon } from '../../components';
import art from '../../assets/home/rediscovery-banner.png';
import * as styles from './home.css';

/**
 * 14일 넘게 안 본 상품 개수 배너. 개수가 0이어도 항상 보여준다.
 * 개수를 불러오는 동안(count 가 없을 때)은 제목 자리만 비워 두어 불러온 뒤 화면이 밀리지 않게 한다.
 * 재발견 화면이 생기면 onOpen 을 넘겨 버튼으로 만든다.
 */
export function RediscoveryBanner({ count, onOpen }: { count?: number; onOpen?: () => void }) {
  const content = (
    <>
      <img className={styles.bannerArt} src={art} alt="" />
      <span className={styles.bannerText}>
        <span className={styles.bannerCaption}>14일 넘게 안 본 상품</span>
        {count === undefined ? (
          <span className={styles.bannerTitlePending} aria-hidden>
            불러오는 중
          </span>
        ) : (
          <strong className={styles.bannerTitle}>{count}개가 기다리고 있어요</strong>
        )}
      </span>
      <Icon className={styles.bannerChevron} name="chevron-right-line" size={20} />
    </>
  );
  return (
    <section className={styles.bannerSection} aria-label="재발견">
      {onOpen ? (
        <button type="button" className={styles.banner} onClick={onOpen}>
          {content}
        </button>
      ) : (
        <div className={styles.banner}>{content}</div>
      )}
    </section>
  );
}
