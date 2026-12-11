import { Icon } from '../../components';
import art from '../../assets/home/rediscovery-banner.png';
import * as styles from './home.css';

type RediscoveryBannerProps = {
  count?: number;
  completed?: number | null;
  /** 저장한 상품이 하나도 없다. 재발견 대신 상품 등록을 권한다. */
  empty?: boolean;
  onOpen: () => void;
  /** 재발견할 상품이 없을 때(저장한 상품이 없거나 0개) 누르면 부른다. */
  onRegister: () => void;
};

/**
 * 14일 넘게 안 본 상품 개수 배너. 개수가 0이어도 항상 보여준다.
 * 개수를 불러오는 동안(count 가 없을 때)은 제목 자리만 비워 두어 불러온 뒤 화면이 밀리지 않게 한다.
 * 오늘 모두 처리했으면 처리한 개수(completed)를 보여준다.
 * 저장한 상품이 없으면(empty) "0개가 기다리고 있어요" 대신 상품 등록을 권한다.
 */
export function RediscoveryBanner({
  count,
  completed,
  empty = false,
  onOpen,
  onRegister,
}: RediscoveryBannerProps) {
  const nothingToRediscover = empty || count === 0;
  const done = !empty && count === 0 && completed;
  const content = (
    <>
      <img className={styles.bannerArt} src={art} alt="" />
      <span className={styles.bannerText}>
        <span className={styles.bannerCaption}>
          {empty
            ? '아직 저장한 상품이 없어요'
            : done
              ? '오늘의 재발견 완료'
              : '14일 넘게 안 본 상품'}
        </span>
        {empty ? (
          <strong className={styles.bannerTitle}>첫 상품을 등록해 보세요</strong>
        ) : count === undefined ? (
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
    <section className={styles.bannerSection} aria-label={empty ? '상품 등록' : '재발견'}>
      <button
        type="button"
        className={styles.banner}
        onClick={nothingToRediscover ? onRegister : onOpen}
      >
        {content}
      </button>
    </section>
  );
}
