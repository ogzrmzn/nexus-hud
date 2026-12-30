import { memo, useEffect, useRef } from 'react';
import { Platform, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { LoopKeyframe } from '@/features/nexus/loopMath';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { headingLabel, signalBars, unwrapAngle } from '@/features/nexus/format';
import { alpha, type GlyphStyle, type NexusPalette } from '@/features/nexus/themes';
import type { GpsStatus } from '@/features/nexus/useNexusGps';
import { LoopLayer, useLoopClock } from './Loop';
import { LABEL_FONT, NxLabel } from './primitives';
import { NxNumber } from './NxNumber';
import { t } from '@/features/nexus/i18n';

/** Yön değerini en kısa yoldan, UI thread'de akıcı döndürür */
function useHeadingValue(heading: number | null, reduced?: boolean) {
  const v = useSharedValue(heading ?? 0);
  const acc = useRef(heading ?? 0);
  useEffect(() => {
    if (heading == null) return;
    acc.current = unwrapAngle(acc.current, heading);
    // Web'de geçişsiz (tarayıcıda her geçiş karesi ek iş; ısınmayı azaltır)
    v.value = withTiming(acc.current, { duration: reduced || Platform.OS === 'web' ? 0 : 450, easing: Easing.out(Easing.quad) });
  }, [heading, reduced, v]);
  return v;
}

const PULSE_FRAMES: LoopKeyframe[] = [
  { s: 0.3, o: 1 },
  { s: 1, o: 0 },
];
const SWEEP_FRAMES: LoopKeyframe[] = [{ r: 0 }, { r: 360 }];
const BLINK_FRAMES: LoopKeyframe[] = [{ o: 1 }, { o: 0.35 }, { o: 1 }];

/** Dairesel pusula: gül döner, imleç sabit */
export const CompassDial = memo(function CompassDial({ heading, size, pal, glyph, reduced }: { heading: number | null; size: number; pal: NexusPalette; glyph: GlyphStyle; reduced?: boolean }) {
  const v = useHeadingValue(heading, reduced);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${-v.value}deg` }] }));
  const ticks = [];
  for (let d = 0; d < 360; d += 15) {
    const major = d % 90 === 0;
    ticks.push(<Line key={d} x1={50} y1={4} x2={50} y2={major ? 13 : 9} stroke={major ? pal.primary : alpha(pal.primary, 0.45)} strokeWidth={major ? 1.6 : 0.8} transform={`rotate(${d} 50 50)`} />);
  }
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', opacity: heading == null ? 0.45 : 1 }}>
      <Animated.View style={[{ position: 'absolute', width: size, height: size }, style]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={50} cy={50} r={46} stroke={alpha(pal.primary, 0.3)} strokeWidth={0.8} fill={alpha(pal.primary, 0.03)} />
          {ticks}
          {['N', 'E', 'S', 'W'].map((l, i) => (
            <SvgText key={l} x={50} y={25} fill={l === 'N' ? pal.holo : pal.text} fontSize={10} fontWeight="700" fontFamily={LABEL_FONT} textAnchor="middle" transform={`rotate(${i * 90} 50 50)`}>
              {l}
            </SvgText>
          ))}
        </Svg>
      </Animated.View>
      <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
        <Path d="M50 0 L45 8 L55 8 Z" fill={pal.secondary} />
      </Svg>
      <NxNumber text={heading == null ? '---' : String(Math.round(((heading % 360) + 360) % 360)).padStart(3, '0')} height={size * 0.15} color={pal.text} style={glyph} />
      <NxLabel color={pal.primary} size={Math.max(8, size * 0.1)} style={{ marginTop: 3 }}>
        {headingLabel(heading)}
      </NxLabel>
    </View>
  );
});

/** GPS sinyal çubukları + doğruluk */
export function SignalIndicator({ status, accuracy, pal }: { status: GpsStatus; accuracy: number | null; pal: NexusPalette }) {
  const ok = status === 'bagli' || status === 'demo';
  const bars = status === 'demo' ? 4 : ok || status === 'zayif' ? signalBars(accuracy) : 0;
  const col = status === 'demo' ? pal.warn : ok ? pal.secondary : status === 'zayif' ? pal.warn : pal.danger;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 2 }}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={{ width: 3, height: 5 + i * 3, backgroundColor: i < bars ? col : alpha(pal.dim, 0.6) }} />
        ))}
      </View>
      <View>
        <NxLabel color={col} size={9}>
          {status === 'demo' ? 'DEMO' : ok ? 'GPS' : status === 'zayif' ? t('GPS ZAYIF', 'GPS WEAK') : status === 'kayip' ? t('GPS YOK', 'NO GPS') : 'GPS --'}
        </NxLabel>
        <NxLabel color={pal.dim} size={8.5} spacing={1}>
          {accuracy != null && status !== 'demo' && status !== 'kayip' ? `±${Math.round(accuracy)} M` : '±-- M'}
        </NxLabel>
      </View>
    </View>
  );
}

/**
 * GPS bağlantı animasyonu: dönen tarama dilimi, dışa yayılan halkalar, uydu kilit noktaları.
 * Tek bir dönen katman + iki ölçek animasyonu (UI thread); bağlanınca söner.
 */
export const GpsScan = memo(function GpsScan({ size, pal, title, detail, reduced }: { size: number; pal: NexusPalette; title: string; detail?: string; reduced?: boolean }) {
  // Tarama dilimi ve yayılan halka: grafik işlemcide oynar (JavaScript'i meşgul etmez)
  const clock = useLoopClock(1, !!reduced);
  const r = size * 0.42;
  return (
    <View style={{ alignItems: 'center' }}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <LoopLayer clock={clock} period={1600} frames={PULSE_FRAMES} style={{ left: 0, top: 0, width: size, height: size }}>
          <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: pal.primary }} />
        </LoopLayer>
        <Svg width={size} height={size} viewBox="0 0 100 100" style={{ position: 'absolute' }}>
          <Circle cx={50} cy={50} r={46} stroke={alpha(pal.primary, 0.3)} strokeWidth={0.6} fill="none" />
          <Circle cx={50} cy={50} r={30} stroke={alpha(pal.primary, 0.2)} strokeWidth={0.5} fill="none" strokeDasharray="2 3" />
          <Line x1={4} y1={50} x2={96} y2={50} stroke={alpha(pal.primary, 0.15)} strokeWidth={0.5} />
          <Line x1={50} y1={4} x2={50} y2={96} stroke={alpha(pal.primary, 0.15)} strokeWidth={0.5} />
          <Circle cx={72} cy={32} r={1.6} fill={pal.holo} />
          <Circle cx={30} cy={66} r={1.3} fill={pal.secondary} />
          <Circle cx={60} cy={78} r={1.1} fill={alpha(pal.primary, 0.8)} />
        </Svg>
        <LoopLayer clock={clock} period={1800} frames={SWEEP_FRAMES} style={{ left: 0, top: 0, width: size, height: size }}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Path d="M50 50 L50 4 A46 46 0 0 1 82.5 17.5 Z" fill={alpha(pal.primary, 0.22)} />
            <Line x1={50} y1={50} x2={50} y2={4} stroke={pal.primary} strokeWidth={1} />
          </Svg>
        </LoopLayer>
        <View style={{ width: r * 0.18, height: r * 0.18, backgroundColor: pal.secondary, transform: [{ rotate: '45deg' }] }} />
      </View>
      <NxLabel color={pal.text} size={Math.max(11, size * 0.075)} spacing={3} style={{ marginTop: 12 }}>
        {title}
      </NxLabel>
      {detail ? (
        <NxLabel color={pal.dim} size={9.5} spacing={1} style={{ marginTop: 4 }} numberOfLines={0}>
          {detail}
        </NxLabel>
      ) : null}
    </View>
  );
});

/** Sinyal kaybı / zayıf sinyal uyarı şeridi (yanıp sönen kenar) */
export function SignalAlert({ pal, title, detail, reduced }: { pal: NexusPalette; title: string; detail: string; reduced?: boolean }) {
  const clock = useLoopClock(1, !!reduced);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingHorizontal: 14, borderWidth: 1, borderColor: pal.warn, backgroundColor: alpha(pal.warn, 0.1) }}>
      <LoopLayer clock={clock} period={1300} frames={BLINK_FRAMES} style={{ position: 'relative' }}>
        <View style={{ width: 9, height: 9, backgroundColor: pal.warn, transform: [{ rotate: '45deg' }] }} />
      </LoopLayer>
      <View>
        <NxLabel color={pal.warn} size={11} spacing={2.5}>
          {title}
        </NxLabel>
        <NxLabel color={alpha(pal.warn, 0.8)} size={9} spacing={1}>
          {detail}
        </NxLabel>
      </View>
    </View>
  );
}
