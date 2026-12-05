import { AnimatePresence, motion, type Variants } from 'motion/react';
import logo from '../assets/brand/splash-logo.png';
import * as styles from './Splash.css';

// 바깥 틀은 제자리에서 흐려지고, 안쪽(바탕+로고)만 커진다. 커진 부분은 틀이 잘라서 화면 열 밖으로 나가지 않는다.
const frame: Variants = { exit: { opacity: 0, pointerEvents: 'none' } };
const zoom: Variants = { exit: { scale: 1.12 } };

/** 첫 화면을 불러오는 동안 덮는 스플래시. 다 불러오면 살짝 커지며 사라진다. 서버가 HTML 에 바로 그린다. */
export function Splash({ visible }: { visible: boolean }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="splash"
          className={styles.splash}
          data-splash=""
          role="status"
          aria-label="불러오는 중"
          variants={frame}
          exit="exit"
          transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
        >
          <motion.div className={styles.zoom} variants={zoom}>
            <img className={styles.logo} src={logo} alt="Ziper" width={200} height={64} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
