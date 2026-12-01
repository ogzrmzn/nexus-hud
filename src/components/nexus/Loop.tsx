import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useFrameCallback, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import { cssTransform, frameAt, resolveFrame, type LoopEasing, type LoopKeyframe } from '@/features/nexus/loopMath';

/**
 * Sürekli illüzyonlar için ortak katman.
 *
 * - Web (telefon tarayıcısı): Web Animations API. Yalnızca dönüşüm (transform) ve opaklık oynatılır;
 *   tarayıcı bunları grafik işlemcide (compositor) çizer. JavaScript her karede HİÇ çalışmaz, bu yüzden
 *   GPS, hız ve dokunmatik ile yarışmaz. Hız değişince animasyon hızı kesintisiz değişir (updatePlaybackRate).
 * - Telefon uygulaması: aynı anahtar kareler Reanimated ile UI iş parçacığında yorumlanır.
 */

export type LoopClock =
  | { kind: 'web'; rate: number; paused: boolean }
  | { kind: 'native'; t: SharedValue<number>; paused: boolean };

/**
 * Bir göstergenin tüm katmanlarının paylaştığı saat. rate: 1 = sakin hız; büyüdükçe hızlanır.
 * paused: "az animasyon" ya da ekran görünmüyorken.
 */
export function useLoopClock(rate: number, paused: boolean): LoopClock {
  const native = Platform.OS !== 'web';
  const t = useSharedValue(0);
  const rateSV = useSharedValue(rate);
  useEffect(() => {
    if (native) rateSV.value = withTiming(rate, { duration: 800 });
  }, [rate, native, rateSV]);
  const cb = useFrameCallback((f) => {
    t.value += Math.min(64, f.timeSincePreviousFrame ?? 16) * rateSV.value;
  }, false);
  useEffect(() => {
    if (!native) return;
    cb.setActive(!paused);
    return () => cb.setActive(false);
  }, [paused, cb, native]);
  return useMemo<LoopClock>(() => (native ? { kind: 'native', t, paused } : { kind: 'web', rate, paused }), [native, t, paused, rate]);
}

interface LayerProps {
  clock: LoopClock;
  /** Bir turun süresi (ms, rate = 1 iken) */
  period: number;
  /** Başlangıç evresi 0..1 (aynı saatteki katmanları kaydırmak için) */
  offset?: number;
  frames: LoopKeyframe[];
  easing?: LoopEasing;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

type WebAnim = { pause(): void; play(): void; cancel(): void; updatePlaybackRate?: (r: number) => void; playbackRate: number };
type AnimatableNode = { animate?: (k: Keyframe[], o: KeyframeAnimationOptions) => WebAnim };

const WEB_EASING: Record<LoopEasing, string> = { linear: 'linear', in: 'cubic-bezier(0.55, 0.085, 0.68, 0.53)' };

function LoopLayerWeb({ clock, period, offset = 0, frames, easing = 'linear', style, children }: LayerProps) {
  const ref = useRef<unknown>(null);
  const anim = useRef<WebAnim | null>(null);
  const key = JSON.stringify(frames);
  const rate = clock.kind === 'web' ? clock.rate : 1;

  // Animasyonu kur (anahtar kareler / süre değişirse yeniden)
  useLayoutEffect(() => {
    const node = ref.current as unknown as AnimatableNode | null;
    if (!node?.animate) return;
    const kf = (JSON.parse(key) as LoopKeyframe[]).map((k) => {
      const f = resolveFrame(k);
      return { transform: cssTransform(f), opacity: f.o };
    });
    const a = node.animate(kf, { duration: period, iterations: Infinity, delay: -offset * period, easing: WEB_EASING[easing], fill: 'both' });
    anim.current = a;
    return () => {
      a.cancel();
      anim.current = null;
    };
  }, [key, period, offset, easing]);

  // Hız ve duraklatma: animasyonu baştan kurmadan, evresi bozulmadan değiştir
  useEffect(() => {
    const a = anim.current;
    if (!a) return;
    if (a.updatePlaybackRate) a.updatePlaybackRate(rate);
    else a.playbackRate = rate;
  }, [rate, key, period, offset, easing]);
  const paused = clock.paused;
  useEffect(() => {
    const a = anim.current;
    if (!a) return;
    if (paused) a.pause();
    else a.play();
  }, [paused, key, period, offset, easing]);

  return (
    <View ref={ref as never} pointerEvents="none" style={[{ position: 'absolute' }, style]}>
      {children}
    </View>
  );
}

function LoopLayerNative({ clock, period, offset = 0, frames, easing = 'linear', style, children }: LayerProps) {
  const key = JSON.stringify(frames);
  const resolved = useMemo(() => (JSON.parse(key) as LoopKeyframe[]).map(resolveFrame), [key]);
  const t = clock.kind === 'native' ? clock.t : null;
  const animated = useAnimatedStyle(() => {
    const p = t ? t.value / period + offset : offset;
    const f = frameAt(resolved, p, easing);
    return {
      opacity: f.o,
      transform: [{ translateX: f.tx }, { translateY: f.ty }, { rotate: `${f.r}deg` }, { scaleX: f.sx }, { scaleY: f.sy }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute' }, style, animated]}>
      {children}
    </Animated.View>
  );
}

export const LoopLayer = Platform.OS === 'web' ? LoopLayerWeb : LoopLayerNative;
