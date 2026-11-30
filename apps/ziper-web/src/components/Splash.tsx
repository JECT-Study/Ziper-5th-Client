import logo from '../assets/brand/splash-logo.png';
import * as styles from './Splash.css';

/** 로그인 확인과 화면 코드를 받는 동안 흰 화면 대신 보여주는 첫 화면. 서버가 HTML 에 바로 그린다. */
export function Splash() {
  return (
    <div className={styles.splash} role="status" aria-label="불러오는 중">
      <img className={styles.logo} src={logo} alt="Ziper" width={200} height={64} />
    </div>
  );
}
