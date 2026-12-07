import { MotionGlobalConfig } from 'motion/react';

// 테스트는 결과만 본다. 열림·닫힘 모션을 기다리지 않고 바로 끝내야 다이얼로그가 곧장 사라진다.
MotionGlobalConfig.skipAnimations = true;
