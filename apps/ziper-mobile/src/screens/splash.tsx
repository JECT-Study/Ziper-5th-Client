import { palette } from '@ziper/design-tokens';
import * as SplashScreen from 'expo-splash-screen';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { ActivityIndicator, Animated, Image, StyleSheet, View } from 'react-native';

// 네이티브 스플래시: iOS 는 그라데이션+로고 전체 화면 이미지(assets/splash.png), Android 는 OS 가
// 단색 배경+가운데 아이콘만 허용해서 lime300 단색 + 로고다(app.json).
// 바로 그 위에 Figma 스플래시(그라데이션)를 같은 자리에 덮고, 웹이 첫 화면을 다 그렸다고 알리면(appReadyV1) 걷어 낸다.
// 웹은 앱 안에서 자기 스플래시를 그리지 않으므로, 기다리는 동안 이 화면의 스피너가 로딩을 보여 준다.
SplashScreen.preventAutoHideAsync().catch(() => {});

// 웹이 끝내 응답하지 않아도 스플래시에 갇히지 않게 한다. 그 뒤로는 WebView 의 오류 화면이 보인다.
const FALLBACK_MS = 10_000;

const SplashDone = createContext<() => void>(() => {});

/** 첫 웹 화면이 다 떴을 때 부른다. 두 번째부터는 아무 일도 하지 않는다. */
export const useSplashDone = () => useContext(SplashDone);

export function SplashGate({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  const opacity = useRef(new Animated.Value(1)).current;
  const done = useCallback(() => setReady(true), []);

  useEffect(() => {
    const timer = setTimeout(done, FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [done]);

  useEffect(() => {
    if (!ready) return;
    Animated.timing(opacity, { toValue: 0, duration: 250, useNativeDriver: true }).start(() =>
      setGone(true),
    );
  }, [ready, opacity]);

  return (
    <SplashDone value={done}>
      {children}
      {!gone && (
        <Animated.View
          style={[styles.root, { opacity }]}
          onLayout={() => void SplashScreen.hideAsync().catch(() => {})}
        >
          <Image source={require('../../assets/splash-logo.png')} style={styles.logo} />
          {/* 로고는 네이티브 스플래시와 같은 자리(가운데)에 두고, 스피너만 그 아래에 띄운다. */}
          <View style={styles.spinner}>
            <ActivityIndicator color={palette.gray900} />
          </View>
        </Animated.View>
      )}
    </SplashDone>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundImage: `linear-gradient(to bottom, ${palette.lime300}, ${palette.lime100})`,
  },
  logo: { width: 200, height: 64 },
  spinner: { position: 'absolute', top: '50%', marginTop: 64 },
});
