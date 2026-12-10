import { memo, useEffect, useId, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, Defs, Ellipse, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { cosineFrames, flowRate, quantizeRate, type LoopKeyframe } from '@/features/nexus/loopMath';
import { alpha, type GaugeKind, type GlyphStyle, type NexusPalette } from '@/features/nexus/themes';
import { LoopLayer, useLoopClock } from './Loop';
import { NxLabel } from './primitives';
import { NxNumber } from './NxNumber';

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

export interface GaugeProps {
  /** Seçili birimde hız; güvenilir veri yoksa null ("--") */
  speed: number | null;
  /** Tam ölçek */
  max: number;
  /** Göstergenin genişliği (yükseklik geometriye göre) */
  width: number;
  pal: NexusPalette;
  glyph: GlyphStyle;
  unit: string;
  /** Hız uyarısı aşıldı */
  over?: boolean;
  /** Sürekli akan/dönen katmanlar durur ("az animasyon" ya da ekran görünmüyor) */
  reduced?: boolean;
  /** Sayının yerine gösterilecek içerik (ör. GPS arama animasyonu) */
  center?: ReactNode;
}

/** Göstergenin yükseklik/genişlik oranı */
export const GAUGE_ASPECT: Record<GaugeKind, number> = { blade: 0.78, orbit: 0.92, warp: 0.66, streak: 0.8, nova: 0.8, sphere: 0.9, road: 0.66, redline: 0.7 };

const D2R = Math.PI / 180;
const pt = (cx: number, cy: number, r: number, deg: number) => [cx + r * Math.cos(deg * D2R), cy + r * Math.sin(deg * D2R)] as const;
/** Tekrarlanabilir sözde rastgele (her açılışta aynı desen) */
const rnd = (i: number) => {
  const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Gösterilen hız: navigasyon uygulamalarındaki gibi yeni ölçüm gelince doğrudan değişir (saymaz) */
export function shownSpeed(target: number | null): number | null {
  return target == null ? null : Math.round(target);
}

/** 0..1 hız oranı: halka/bıçak dolumu kısa ve yumuşak geçer */
function useFraction(speed: number | null, max: number, reduced?: boolean): SharedValue<number> {
  const f = useSharedValue(0);
  useEffect(() => {
    const v = speed == null ? 0 : Math.min(1, Math.max(0, speed / max));
    // Web'de geçiş yok: tarayıcıda her geçiş karesi yeniden yerleşim hesabı demek (ısınma, pil).
    // Navigasyon uygulamaları gibi yeni ölçümle doğrudan değişir.
    const duration = reduced || Platform.OS === 'web' ? 0 : 600;
    f.value = withTiming(v, { duration, easing: Easing.out(Easing.cubic) });
  }, [speed, max, reduced, f]);
  return f;
}

/**
 * Hıza bağlı illüzyon saati: yavaşken sakin, hızlandıkça kesintisiz hızlanır.
 * Araç dururken (ışıkta, trafikte) ya da hız bilinmiyorken akış durur: boşuna ekran çizilmez, telefon ısınmaz.
 */
export const FLOW_STOP_KMH = 3;
function useFlow(speed: number | null, slowMs: number, fastMs: number, reduced?: boolean) {
  const stopped = speed == null || speed < FLOW_STOP_KMH;
  return useLoopClock(quantizeRate(flowRate(speed, slowMs, fastMs)), !!reduced || stopped);
}

/** Ortadaki hız + birim */
function Readout({ value, height, pal, glyph, unit, over, glow = true, unitGap = 0.1 }: { value: number | null; height: number; pal: NexusPalette; glyph: GlyphStyle; unit: string; over?: boolean; glow?: boolean; unitGap?: number }) {
  const text = value == null ? '--' : String(value);
  const color = value == null ? pal.dim : over ? pal.danger : pal.text;
  return (
    <View style={{ alignItems: 'center' }}>
      <NxNumber text={text} height={height} color={color} style={glyph} glow={glow && value != null ? (over ? pal.danger : pal.primary) : undefined} />
      <NxLabel color={over ? pal.danger : pal.primary} size={Math.max(9, height * 0.13)} spacing={height * 0.04} style={{ marginTop: height * unitGap }}>
        {unit}
      </NxLabel>
    </View>
  );
}

function CenterBox({ children, top, height }: { children: ReactNode; top: number; height: number }) {
  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top, height, alignItems: 'center', justifyContent: 'center' }}>
      {children}
    </View>
  );
}

/** Kaybolma noktasından büyüyerek gelen katman (yıldız / warp akışı) */
const ZOOM_FRAMES: LoopKeyframe[] = [
  { s: 0.4, o: 0 },
  { s: 0.75, o: 1 },
  { s: 1.15, o: 0.9 },
  { s: 1.6, o: 0 },
];
const ZOOM_OFFSETS = [0, 1 / 3, 2 / 3];

// ---------------------------------------------------------------------------
// 1) NEXUS Original — Prizma Bıçak (sürekli animasyon yok; yalnızca hızla dolar)
// ---------------------------------------------------------------------------
const BLADE_N = 24;
const BLADE_A0 = 160;
const BLADE_SPAN = 140;
const BLADE_SEGS = Array.from({ length: BLADE_N }, (_, i) => {
  const step = BLADE_SPAN / BLADE_N;
  const a0 = BLADE_A0 - i * step;
  const a1 = a0 - step + 1.4;
  const r1 = 40;
  const r2 = r1 + 3 + i * 0.16;
  const p = [pt(50, 30, r1, a0), pt(50, 30, r2, a0), pt(50, 30, r2, a1), pt(50, 30, r1, a1)];
  return `M${p.map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join('L')}Z`;
});
const SWEEP_R = 37;
const SWEEP_LEN = SWEEP_R * BLADE_SPAN * D2R;
const SWEEP_D = (() => {
  const a = pt(50, 30, SWEEP_R, BLADE_A0);
  const b = pt(50, 30, SWEEP_R, BLADE_A0 - BLADE_SPAN);
  return `M${a[0]} ${a[1]} A${SWEEP_R} ${SWEEP_R} 0 0 0 ${b[0]} ${b[1]}`;
})();
const TOP_ARC = (() => {
  const a = pt(50, 30, 42, 205);
  const b = pt(50, 30, 42, 335);
  return `M${a[0]} ${a[1]} A42 42 0 0 1 ${b[0]} ${b[1]}`;
})();
const TOP_TICKS = [215, 240, 270, 300, 325]
  .map((d) => {
    const a = pt(50, 30, 42, d);
    const b = pt(50, 30, d === 270 ? 37.5 : 39.5, d);
    return `M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
  })
  .join('');

const BladeGauge = memo(function BladeGauge({ speed, max, width, pal, glyph, unit, over, reduced, center }: GaugeProps) {
  const h = width * GAUGE_ASPECT.blade;
  const shown = shownSpeed(speed);
  const f = useFraction(speed, max, reduced);
  const lit = shown == null ? 0 : Math.round(Math.min(1, shown / max) * BLADE_N);
  const sweepProps = useAnimatedProps(() => ({ strokeDashoffset: SWEEP_LEN * (1 - f.value) }));
  return (
    <View style={{ width, height: h }}>
      <Svg width={width} height={h} viewBox="0 0 100 78">
        {/* holografik üst köprü: mor, hafif kaydırılmış ikiz çizgi */}
        <Path d={TOP_ARC} stroke={alpha(pal.holo, 0.35)} strokeWidth={0.5} fill="none" transform="translate(0.6 0.5)" />
        <Path d={TOP_ARC} stroke={alpha(pal.primary, 0.45)} strokeWidth={0.45} fill="none" strokeDasharray="0.8 1.6" />
        <Path d={TOP_TICKS} stroke={alpha(pal.primary, 0.6)} strokeWidth={0.6} />
        {BLADE_SEGS.map((d, i) => {
          const on = i < lit;
          const hot = i / BLADE_N > 0.68;
          const col = over ? pal.danger : hot ? pal.holo : i / BLADE_N > 0.45 ? pal.secondary : pal.primary;
          return <Path key={i} d={d} fill={on ? col : alpha(pal.primary, 0.08)} stroke={on ? 'none' : alpha(pal.primary, 0.22)} strokeWidth={0.25} />;
        })}
        <Path d={SWEEP_D} stroke={alpha(pal.primary, 0.14)} strokeWidth={0.5} fill="none" />
        <APath d={SWEEP_D} stroke={over ? pal.danger : pal.secondary} strokeWidth={0.7} fill="none" strokeDasharray={`${SWEEP_LEN} ${SWEEP_LEN}`} animatedProps={sweepProps} />
        <Path d="M6 47 L10.5 44 L10.5 50 Z M94 47 L89.5 44 L89.5 50 Z" fill={alpha(pal.holo, 0.8)} />
      </Svg>
      <CenterBox top={h * 0.1} height={h * 0.62}>
        {center ?? <Readout value={shown} height={h * 0.4} pal={pal} glyph={glyph} unit={unit} over={over} />}
      </CenterBox>
    </View>
  );
});

// ---------------------------------------------------------------------------
// 2) Quantum — Yörünge (dönen holografik yörünge)
// ---------------------------------------------------------------------------
const ORB_R = 43;
const ORB_A0 = 135;
const ORB_SPAN = 270;
const ORB_LEN = ORB_R * ORB_SPAN * D2R;
const ORB_D = (() => {
  const a = pt(50, 50, ORB_R, ORB_A0);
  const b = pt(50, 50, ORB_R, ORB_A0 + ORB_SPAN);
  return `M${a[0]} ${a[1]} A${ORB_R} ${ORB_R} 0 1 1 ${b[0]} ${b[1]}`;
})();
const ORB_TICKS = Array.from({ length: 10 }, (_, i) => {
  const d = ORB_A0 + (ORB_SPAN * i) / 9;
  const a = pt(50, 50, 47, d);
  const b = pt(50, 50, 48.6, d);
  return `M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
}).join('');
const SPIN_FRAMES: LoopKeyframe[] = [{ r: 0 }, { r: 360 }];

const OrbitGauge = memo(function OrbitGauge({ speed, max, width, pal, glyph, unit, over, reduced, center }: GaugeProps) {
  const h = width * GAUGE_ASPECT.orbit;
  const shown = shownSpeed(speed);
  const f = useFraction(speed, max, reduced);
  const clock = useFlow(speed, 30000, 9000, reduced);
  const arcProps = useAnimatedProps(() => ({ strokeDashoffset: ORB_LEN * (1 - f.value) }));
  const dotProps = useAnimatedProps(() => {
    const a = (ORB_A0 + ORB_SPAN * f.value) * (Math.PI / 180);
    return { cx: 50 + ORB_R * Math.cos(a), cy: 50 + ORB_R * Math.sin(a) };
  });
  const col = over ? pal.danger : pal.primary;
  return (
    <View style={{ width, height: h }}>
      <LoopLayer clock={clock} period={30000} frames={SPIN_FRAMES} style={{ left: (width - h) / 2, top: 0, width: h, height: h }}>
        <Svg width={h} height={h} viewBox="0 0 100 100">
          <Ellipse cx={50} cy={50} rx={36} ry={14} stroke={alpha(pal.holo, 0.35)} strokeWidth={0.35} fill="none" transform="rotate(-28 50 50)" />
          <Circle cx={50 + 36 * Math.cos(-28 * D2R)} cy={50 + 36 * Math.sin(-28 * D2R)} r={0.9} fill={pal.holo} />
        </Svg>
      </LoopLayer>
      <Svg width={h} height={h} viewBox="0 0 100 100" style={{ position: 'absolute', left: (width - h) / 2, top: 0 }}>
        <Ellipse cx={50} cy={50} rx={36} ry={14} stroke={alpha(pal.secondary, 0.2)} strokeWidth={0.3} fill="none" transform="rotate(32 50 50)" />
        <Circle cx={50} cy={50} r={47.8} stroke={alpha(pal.primary, 0.12)} strokeWidth={0.3} fill="none" />
        <Path d={ORB_TICKS} stroke={alpha(pal.primary, 0.5)} strokeWidth={0.5} />
        <Path d={ORB_D} stroke={alpha(pal.primary, 0.16)} strokeWidth={0.6} fill="none" strokeLinecap="round" />
        <APath d={ORB_D} stroke={col} strokeWidth={1.1} fill="none" strokeLinecap="round" strokeDasharray={`${ORB_LEN} ${ORB_LEN}`} animatedProps={arcProps} />
        <ACircle r={3.2} fill={alpha(col, 0.25)} animatedProps={dotProps} />
        <ACircle r={1.5} fill={pal.text} animatedProps={dotProps} />
      </Svg>
      <CenterBox top={0} height={h}>
        {center ?? <Readout value={shown} height={h * 0.34} pal={pal} glyph={glyph} unit={unit} over={over} />}
      </CenterBox>
    </View>
  );
});

// ---------------------------------------------------------------------------
// 3) Hyperdrive — Warp (ufka daralan şeritlerde size doğru akan ışıklar)
// ---------------------------------------------------------------------------
const WARP_VP = [50, 18] as const;
const WARP_X = [-60, -36, -18, -6, 6, 18, 36, 60];
const WARP_D = WARP_X.map((x) => {
  const bx = 50 + x * 1.2;
  return `M${bx} 66 L${(WARP_VP[0] + (bx - 50) * 0.08).toFixed(2)} ${WARP_VP[1] + 2}`;
}).join('');
/** Şeritler üzerinde kısa ışık parçaları (her katmanda farklı yerlerde) */
const warpStreaks = (layer: number) =>
  WARP_X.map((x, j) => {
    const bx = 50 + x * 1.2;
    return [0.22, 0.52, 0.82]
      .map((u0, k) => {
        const u = u0 + (rnd(layer * 31 + j * 7 + k) - 0.5) * 0.18;
        const a = [WARP_VP[0] + (bx - WARP_VP[0]) * u, WARP_VP[1] + (66 - WARP_VP[1]) * u];
        const b = [WARP_VP[0] + (bx - WARP_VP[0]) * (u + 0.07), WARP_VP[1] + (66 - WARP_VP[1]) * (u + 0.07)];
        return `M${a[0].toFixed(2)} ${a[1].toFixed(2)}L${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
      })
      .join('');
  }).join('');
const WARP_LAYERS = ZOOM_OFFSETS.map((_, i) => warpStreaks(i));

const WarpGauge = memo(function WarpGauge({ speed, max, width, pal, glyph, unit, over, reduced, center }: GaugeProps) {
  const h = width * GAUGE_ASPECT.warp;
  const shown = shownSpeed(speed);
  const f = useFraction(speed, max, reduced);
  const clock = useFlow(speed, 6000, 1100, reduced);
  const barProps = useAnimatedProps(() => {
    const w = 70 * f.value;
    return { d: `M15 61 L${15 + w} 61 L${12.5 + w} 64.5 L12.5 64.5 Z` };
  });
  const col = over ? pal.danger : pal.primary;
  const origin = `50% ${((WARP_VP[1] / 66) * 100).toFixed(2)}%`;
  return (
    <View style={{ width, height: h, overflow: 'hidden' }}>
      {WARP_LAYERS.map((d, i) => (
        <LoopLayer key={i} clock={clock} period={6000} offset={ZOOM_OFFSETS[i]} frames={ZOOM_FRAMES} easing="in" style={{ left: 0, top: 0, width, height: h, transformOrigin: origin }}>
          <Svg width={width} height={h} viewBox="0 0 100 66">
            <Path d={d} stroke={alpha(pal.primary, 0.7)} strokeWidth={0.5} strokeLinecap="round" />
          </Svg>
        </LoopLayer>
      ))}
      <Svg width={width} height={h} viewBox="0 0 100 66" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d={WARP_D} stroke={alpha(pal.holo, 0.18)} strokeWidth={0.35} />
        <Path d="M2 18 L98 18" stroke={alpha(pal.holo, 0.4)} strokeWidth={0.3} />
        {/* eğik hız bandı */}
        <Path d="M15 61 L85 61 L82.5 64.5 L12.5 64.5 Z" fill={alpha(pal.primary, 0.08)} stroke={alpha(pal.primary, 0.3)} strokeWidth={0.25} />
        <APath fill={col} animatedProps={barProps} />
        <Path d="M10 57 L5 57 L2 62 M90 57 L95 57 L98 62" stroke={pal.holo} strokeWidth={0.6} fill="none" />
      </Svg>
      <CenterBox top={h * 0.24} height={h * 0.6}>
        {center ?? <Readout value={shown} height={h * 0.44} pal={pal} glyph={glyph} unit={unit} over={over} unitGap={0.04} />}
      </CenterBox>
    </View>
  );
});

// ---------------------------------------------------------------------------
// 4) Lightspeed — Yıldız akışı (merkezden dışa akan yıldızlar)
// ---------------------------------------------------------------------------
const STREAK_D = Array.from({ length: 30 }, (_, i) => {
  const a = (i * 360) / 30 + (i % 2 ? 4 : 0);
  const r0 = 15 + (i % 3) * 3;
  const p0 = pt(50, 40, r0, a);
  const p1 = pt(50, 40, 64, a);
  return `M${p0[0].toFixed(2)} ${p0[1].toFixed(2)}L${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
}).join('');
const starLayer = (layer: number) =>
  Array.from({ length: 26 }, (_, i) => {
    const a = (i * 360) / 26 + rnd(layer * 53 + i) * 12;
    const r0 = 18 + rnd(layer * 97 + i * 3) * 34;
    const len = 3 + rnd(layer * 11 + i * 5) * 4;
    const p0 = pt(50, 40, r0, a);
    const p1 = pt(50, 40, r0 + len, a);
    return `M${p0[0].toFixed(2)} ${p0[1].toFixed(2)}L${p1[0].toFixed(2)} ${p1[1].toFixed(2)}`;
  }).join('');
const STAR_LAYERS = ZOOM_OFFSETS.map((_, i) => starLayer(i));
const LS_R = 33;
const LS_A0 = 120;
const LS_SPAN = 300;
const LS_LEN = LS_R * LS_SPAN * D2R;
const LS_D = (() => {
  const a = pt(50, 40, LS_R, LS_A0);
  const b = pt(50, 40, LS_R, LS_A0 + LS_SPAN);
  return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} A${LS_R} ${LS_R} 0 1 1 ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
})();

const StreakGauge = memo(function StreakGauge({ speed, max, width, pal, glyph, unit, over, reduced, center }: GaugeProps) {
  const h = width * GAUGE_ASPECT.streak;
  const shown = shownSpeed(speed);
  const f = useFraction(speed, max, reduced);
  const clock = useFlow(speed, 7000, 1300, reduced);
  const arcProps = useAnimatedProps(() => ({ strokeDashoffset: LS_LEN * (1 - f.value) }));
  const glowProps = useAnimatedProps(() => ({ strokeDashoffset: LS_LEN * (1 - f.value) }));
  const col = over ? pal.danger : pal.primary;
  return (
    <View style={{ width, height: h, overflow: 'hidden' }}>
      <Svg width={width} height={h} viewBox="0 0 100 80" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d={STREAK_D} stroke={alpha(pal.holo, 0.16)} strokeWidth={0.3} />
      </Svg>
      {STAR_LAYERS.map((d, i) => (
        <LoopLayer key={i} clock={clock} period={7000} offset={ZOOM_OFFSETS[i]} frames={ZOOM_FRAMES} easing="in" style={{ left: 0, top: 0, width, height: h }}>
          <Svg width={width} height={h} viewBox="0 0 100 80">
            <Path d={d} stroke={alpha(pal.secondary, 0.8)} strokeWidth={0.45} strokeLinecap="round" />
          </Svg>
        </LoopLayer>
      ))}
      <Svg width={width} height={h} viewBox="0 0 100 80" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Circle cx={50} cy={40} r={28} fill={alpha(pal.bg, 0.88)} />
        <Path d={LS_D} stroke={alpha(pal.primary, 0.14)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        <APath d={LS_D} stroke={alpha(col, 0.25)} strokeWidth={4} fill="none" strokeLinecap="round" strokeDasharray={`${LS_LEN} ${LS_LEN}`} animatedProps={glowProps} />
        <APath d={LS_D} stroke={col} strokeWidth={1.4} fill="none" strokeLinecap="round" strokeDasharray={`${LS_LEN} ${LS_LEN}`} animatedProps={arcProps} />
        <Circle cx={50} cy={40} r={37.5} stroke={alpha(pal.holo, 0.35)} strokeWidth={0.3} fill="none" strokeDasharray="0.6 2.2" />
      </Svg>
      <CenterBox top={h * 0.1} height={h * 0.8}>
        {center ?? <Readout value={shown} height={h * 0.32} pal={pal} glyph={glyph} unit={unit} over={over} />}
      </CenterBox>
    </View>
  );
});

// ---------------------------------------------------------------------------
// 5) Nova Drive — Aurora dalgaları (sabit, çok yavaş akış; genlik hızla kabarır)
// ---------------------------------------------------------------------------
const BR_R = 36;
const BR_SPAN = 76;
const BR_LEN = BR_R * BR_SPAN * D2R;
const BR_L = (() => {
  const a = pt(50, 40, BR_R, 180 - BR_SPAN / 2);
  const b = pt(50, 40, BR_R, 180 + BR_SPAN / 2);
  return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} A${BR_R} ${BR_R} 0 0 1 ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
})();
const BR_R2 = (() => {
  const a = pt(50, 40, BR_R, BR_SPAN / 2);
  const b = pt(50, 40, BR_R, -BR_SPAN / 2);
  return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} A${BR_R} ${BR_R} 0 0 0 ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
})();

/** İki genişlik boyunca tekrar eden sinüs: yarısı kadar kaydırınca dikişsiz döner */
function wavePath(cycles: number, amp: number, y0: number, phase: number) {
  let d = '';
  for (let i = 0; i <= 50; i++) {
    const x = i * 4;
    const y = y0 + Math.sin((x / 100) * Math.PI * 2 * cycles + phase) * amp;
    d += `${i === 0 ? 'M' : 'L'}${x} ${y.toFixed(2)}`;
  }
  return d;
}
type WaveColor = 'primary' | 'secondary' | 'holo';
const AURORA: { c: WaveColor; glow: number; ga: number; core: number; ca: number; d: string; period: number; dir: 1 | -1 }[] = [
  { c: 'secondary', glow: 14, ga: 0.1, core: 0.4, ca: 0.55, d: wavePath(1, 13, 42, 4.1), period: 26000, dir: -1 },
  { c: 'holo', glow: 10, ga: 0.12, core: 0.4, ca: 0.6, d: wavePath(2, 6, 38, 5.2), period: 15000, dir: 1 },
  { c: 'holo', glow: 7, ga: 0.18, core: 0.5, ca: 0.8, d: wavePath(1, 11, 36, 2.6), period: 19000, dir: 1 },
  { c: 'secondary', glow: 5, ga: 0.22, core: 0.5, ca: 0.85, d: wavePath(2, 7, 44, 1.3), period: 17000, dir: -1 },
  { c: 'primary', glow: 6, ga: 0.28, core: 0.7, ca: 1, d: wavePath(1, 9, 40, 0), period: 21000, dir: -1 },
];

const NovaGauge = memo(function NovaGauge({ speed, max, width, pal, glyph, unit, over, reduced, center }: GaugeProps) {
  const h = width * GAUGE_ASPECT.nova;
  const shown = shownSpeed(speed);
  const f = useFraction(speed, max, reduced);
  // Nova: akış hıza bağlı değil (sabit, sakin); hız yalnızca dalgaların genliğini büyütür
  const clock = useLoopClock(1, !!reduced || speed == null || speed < FLOW_STOP_KMH);
  const ampStyle = useAnimatedStyle(() => ({ transform: [{ scaleY: 0.55 + f.value * 0.9 }] }));
  const lProps = useAnimatedProps(() => ({ strokeDashoffset: BR_LEN * (1 - f.value) }));
  const rProps = useAnimatedProps(() => ({ strokeDashoffset: BR_LEN * (1 - f.value) }));
  const col = over ? pal.danger : pal.primary;
  // Aynı sayfada birden çok Nova olabilir (önizleme + sürüş): gradyan kimlikleri çakışmasın
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View style={{ width, height: h, overflow: 'hidden' }}>
      {/* Dalgalar kenarlardan 2 px içeride kırpılır: en kenar her zaman tam opak sönümleme altında kalsın */}
      <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 2, top: 0, width: width - 4, height: h, overflow: 'hidden' }, ampStyle]}>
        {AURORA.map((w, i) => (
          <LoopLayer
            key={i}
            clock={clock}
            period={w.period}
            frames={w.dir === -1 ? [{ tx: 0 }, { tx: -width }] : [{ tx: -width }, { tx: 0 }]}
            style={{ left: 0, top: 0, width: width * 2, height: h }}
          >
            <Svg width={width * 2} height={h} viewBox="0 0 200 80">
              <Path d={w.d} stroke={alpha(pal[w.c], w.ga)} strokeWidth={w.glow} fill="none" strokeLinecap="round" />
              <Path d={w.d} stroke={alpha(pal[w.c], w.ca)} strokeWidth={w.core} fill="none" />
            </Svg>
          </LoopLayer>
        ))}
      </Animated.View>
      <Svg width={width} height={h} viewBox="0 0 100 80" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id={`nfl${uid}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={pal.bg} stopOpacity={1} />
            <Stop offset="0.2" stopColor={pal.bg} stopOpacity={1} />
            <Stop offset="1" stopColor={pal.bg} stopOpacity={0} />
          </LinearGradient>
          <LinearGradient id={`nfr${uid}`} x1="1" y1="0" x2="0" y2="0">
            <Stop offset="0" stopColor={pal.bg} stopOpacity={1} />
            <Stop offset="0.2" stopColor={pal.bg} stopOpacity={1} />
            <Stop offset="1" stopColor={pal.bg} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        {/* kenarlarda söner */}
        <Rect x={-2} y={0} width={30} height={80} fill={`url(#nfl${uid})`} />
        <Rect x={72} y={0} width={30} height={80} fill={`url(#nfr${uid})`} />
        <Ellipse cx={50} cy={40} rx={27} ry={21} fill={alpha(pal.bg, 0.82)} />
        <Path d={`${BR_L}${BR_R2}`} stroke={alpha(pal.primary, 0.16)} strokeWidth={2.2} fill="none" strokeLinecap="round" />
        <APath d={BR_L} stroke={col} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeDasharray={`${BR_LEN} ${BR_LEN}`} animatedProps={lProps} />
        <APath d={BR_R2} stroke={col} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeDasharray={`${BR_LEN} ${BR_LEN}`} animatedProps={rProps} />
      </Svg>
      <CenterBox top={0} height={h}>
        {center ?? <Readout value={shown} height={h * 0.34} pal={pal} glyph={glyph} unit={unit} over={over} />}
      </CenterBox>
    </View>
  );
});

// ---------------------------------------------------------------------------
// 6) Holosphere — Sade, yavaş dönen hologram küre
// ---------------------------------------------------------------------------
const SP_C = 45;
const SP_R = 34;
const SP_PARALLELS = [-30, 30]
  .map((lat) => {
    const y = SP_C + SP_R * Math.sin(lat * D2R);
    const rx = SP_R * Math.cos(lat * D2R);
    const ry = rx * 0.16;
    return `M${(50 - rx).toFixed(2)} ${y.toFixed(2)} A${rx.toFixed(2)} ${ry.toFixed(2)} 0 1 0 ${(50 + rx).toFixed(2)} ${y.toFixed(2)} A${rx.toFixed(2)} ${ry.toFixed(2)} 0 1 0 ${(50 - rx).toFixed(2)} ${y.toFixed(2)}`;
  })
  .join('');
const RING_RX = 47;
const RING_RY = 9;
const RING_D = `M${50 - RING_RX} ${SP_C} A${RING_RX} ${RING_RY} 0 1 0 ${50 + RING_RX} ${SP_C} A${RING_RX} ${RING_RY} 0 1 0 ${50 - RING_RX} ${SP_C}`;
const RING_LEN = Math.PI * (3 * (RING_RX + RING_RY) - Math.sqrt((3 * RING_RX + RING_RY) * (RING_RX + 3 * RING_RY)));
/** Dönen boylam: genişliği cos eğrisiyle daralıp genişler (dönme yanılsaması) */
const MERIDIAN_FRAMES = cosineFrames(16);
const MERIDIAN_OFFSETS = [0, 1 / 8, 2 / 8, 3 / 8];

const SphereGauge = memo(function SphereGauge({ speed, max, width, pal, glyph, unit, over, reduced, center }: GaugeProps) {
  const h = width * GAUGE_ASPECT.sphere;
  const shown = shownSpeed(speed);
  const f = useFraction(speed, max, reduced);
  // Sakin dönüş: dururken ~60 sn'de, hızlıyken ~25 sn'de bir tur
  const clock = useFlow(speed, 60000, 25000, reduced);
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: RING_LEN * (1 - f.value) }));
  const dotProps = useAnimatedProps(() => {
    const a = Math.PI + f.value * Math.PI * 2;
    return { cx: 50 + RING_RX * Math.cos(a), cy: SP_C - RING_RY * Math.sin(a) };
  });
  const col = over ? pal.danger : pal.primary;
  const u = width / 100; // viewBox birimi → px
  const rPx = SP_R * u;
  return (
    <View style={{ width, height: h, overflow: 'hidden' }}>
      <Svg width={width} height={h} viewBox="0 0 100 90" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Circle cx={50} cy={SP_C} r={SP_R} stroke={alpha(pal.primary, 0.4)} strokeWidth={0.6} fill="none" />
        <Path d={SP_PARALLELS} stroke={alpha(pal.primary, 0.18)} strokeWidth={0.4} fill="none" />
      </Svg>
      {MERIDIAN_OFFSETS.map((o, i) => (
        <LoopLayer key={i} clock={clock} period={60000} offset={o} frames={MERIDIAN_FRAMES} style={{ left: 50 * u - rPx, top: SP_C * u - rPx, width: rPx * 2, height: rPx * 2 }}>
          <Svg width={rPx * 2} height={rPx * 2} viewBox="0 0 100 100">
            <Ellipse cx={50} cy={50} rx={49.4} ry={49.4} stroke={alpha(pal.primary, 0.26)} strokeWidth={0.9} fill="none" />
          </Svg>
        </LoopLayer>
      ))}
      <Svg width={width} height={h} viewBox="0 0 100 90" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d={RING_D} stroke={alpha(pal.primary, 0.16)} strokeWidth={1.6} fill="none" />
        <APath d={RING_D} stroke={col} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeDasharray={`${RING_LEN} ${RING_LEN}`} animatedProps={ringProps} />
        <ACircle r={1.6} fill={col} animatedProps={dotProps} />
        <Circle cx={50} cy={SP_C} r={21} fill={alpha(pal.bg, 0.78)} />
      </Svg>
      <CenterBox top={0} height={h}>
        {center ?? <Readout value={shown} height={h * 0.26} pal={pal} glyph={glyph} unit={unit} over={over} />}
      </CenterBox>
    </View>
  );
});

// ---------------------------------------------------------------------------
// 7) Neon Highway — Yol ızgarası (çizgiler ufuktan size doğru akar)
// ---------------------------------------------------------------------------
const ROAD_VP = [50, 24] as const;
const ROAD_FAN = [-160, -100, -60, -30, 30, 60, 100, 160].map((x) => `M${50 + x} 66 L${(50 + x * 0.04).toFixed(2)} ${ROAD_VP[1]}`).join('');
const EDGE_L = 'M16 66 L47.5 24';
const EDGE_R = 'M84 66 L52.5 24';
const EDGE_LEN = Math.hypot(31.5, 42);
const GRID_N = 7;
const GRID_OFFSETS = Array.from({ length: GRID_N }, (_, k) => k / GRID_N);

const RoadGauge = memo(function RoadGauge({ speed, max, width, pal, glyph, unit, over, reduced, center }: GaugeProps) {
  const h = width * GAUGE_ASPECT.road;
  const shown = shownSpeed(speed);
  const f = useFraction(speed, max, reduced);
  const clock = useFlow(speed, 6500, 1200, reduced);
  const edgeProps = useAnimatedProps(() => ({ strokeDashoffset: EDGE_LEN * (1 - f.value) }));
  const edgeProps2 = useAnimatedProps(() => ({ strokeDashoffset: EDGE_LEN * (1 - f.value) }));
  const col = over ? pal.danger : pal.primary;
  const hy = (ROAD_VP[1] / 66) * h; // ufuk (px)
  const depth = h - hy;
  // Orta şerit: kesik çizgiler bir desen boyu kayınca dikişsiz döner
  const dashP = (8 / 66) * h;
  const dashCount = Math.ceil(depth / dashP) + 2;
  const lanePeriod = Math.max(400, (6500 * dashP) / depth);
  return (
    <View style={{ width, height: h, overflow: 'hidden' }}>
      <Svg width={width} height={h} viewBox="0 0 100 66" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d={ROAD_FAN} stroke={alpha(pal.holo, 0.35)} strokeWidth={0.3} />
      </Svg>
      {GRID_OFFSETS.map((o, i) => (
        <LoopLayer
          key={i}
          clock={clock}
          period={6500}
          offset={o}
          easing="in"
          frames={[
            { ty: 0, sy: 0.5, o: 0 },
            { ty: depth, sy: 2.2, o: 1 },
          ]}
          style={{ left: 0, top: hy, width, height: 1.2, backgroundColor: alpha(pal.secondary, 0.5) }}
        />
      ))}
      <View pointerEvents="none" style={{ position: 'absolute', left: width / 2 - 1, top: hy, width: 2, height: depth, overflow: 'hidden' }}>
        <LoopLayer clock={clock} period={lanePeriod} frames={[{ ty: -dashP }, { ty: 0 }]} style={{ left: 0, top: 0, width: 2, height: dashCount * dashP }}>
          {Array.from({ length: dashCount }, (_, i) => (
            <View key={i} style={{ position: 'absolute', left: 0, top: i * dashP, width: 2, height: dashP * 0.375, backgroundColor: alpha(pal.text, 0.5) }} />
          ))}
        </LoopLayer>
      </View>
      <Svg width={width} height={h} viewBox="0 0 100 66" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Path d="M0 24 L100 24" stroke={alpha(pal.holo, 0.8)} strokeWidth={0.5} />
        <Path d={`${EDGE_L}${EDGE_R}`} stroke={alpha(col, 0.18)} strokeWidth={1.6} />
        <APath d={EDGE_L} stroke={col} strokeWidth={1.6} strokeDasharray={`${EDGE_LEN} ${EDGE_LEN}`} animatedProps={edgeProps} />
        <APath d={EDGE_R} stroke={col} strokeWidth={1.6} strokeDasharray={`${EDGE_LEN} ${EDGE_LEN}`} animatedProps={edgeProps2} />
      </Svg>
      <CenterBox top={0} height={h * 0.8}>
        {center ?? <Readout value={shown} height={h * 0.5} pal={pal} glyph={glyph} unit={unit} over={over} unitGap={0.04} />}
      </CenterBox>
    </View>
  );
});

// ---------------------------------------------------------------------------
// 8) Redline — LED kemer + kırmızı ufuk zemini
// ---------------------------------------------------------------------------
const RL_C = [50, 44] as const;
const RL_N = 28;
const RL_A0 = 190;
const RL_SPAN = 160;
/** Her dilim 3 hücre: içten dışa; dış hücre kırmızı bölgede uzar (devir saati hissi) */
const RL_ROWS = [
  [25.5, 28.4],
  [29.1, 32],
  [32.7, 35.6],
] as const;
const rlCell = (i: number, r1: number, r2: number) => {
  const step = RL_SPAN / RL_N;
  const a0 = RL_A0 + i * step + 0.5;
  const a1 = a0 + step - 1.3;
  const p = [pt(RL_C[0], RL_C[1], r1, a0), pt(RL_C[0], RL_C[1], r2, a0), pt(RL_C[0], RL_C[1], r2, a1), pt(RL_C[0], RL_C[1], r1, a1)];
  return `M${p.map((q) => `${q[0].toFixed(2)} ${q[1].toFixed(2)}`).join('L')}Z`;
};
const RL_RED_FROM = Math.round(RL_N * 0.72);
const RL_CELLS = Array.from({ length: RL_N }, (_, i) =>
  RL_ROWS.map(([r1, r2], row) => rlCell(i, r1, row === 2 && i >= RL_RED_FROM ? r2 + 1.6 : r2)),
);
const RL_SW_R = 39.2;
const RL_SW_LEN = RL_SW_R * RL_SPAN * D2R;
const RL_SW_D = (() => {
  const a = pt(RL_C[0], RL_C[1], RL_SW_R, RL_A0);
  const b = pt(RL_C[0], RL_C[1], RL_SW_R, RL_A0 + RL_SPAN);
  return `M${a[0].toFixed(2)} ${a[1].toFixed(2)} A${RL_SW_R} ${RL_SW_R} 0 0 1 ${b[0].toFixed(2)} ${b[1].toFixed(2)}`;
})();
const RL_HZ = 46;
const RL_FAN = [-130, -85, -52, -28, -10, 10, 28, 52, 85, 130].map((x) => `M${50 + x} 70 L${(50 + x * 0.12).toFixed(2)} ${RL_HZ}`).join('');
/** Kokpit kabuğu: üstte yuvarlak omuzlar, altta pahlı köşeler */
const RL_POD = 'M22 6 Q50 1 78 6 Q86 8 87 16 L87 52 L80 61 L20 61 L13 52 L13 16 Q14 8 22 6 Z';
const RL_GRID_OFFSETS = Array.from({ length: 6 }, (_, k) => k / 6);

const RedlineGauge = memo(function RedlineGauge({ speed, max, width, pal, glyph, unit, over, reduced, center }: GaugeProps) {
  const h = width * GAUGE_ASPECT.redline;
  const uid = useId().replace(/:/g, '');
  const shown = shownSpeed(speed);
  const f = useFraction(speed, max, reduced);
  const clock = useFlow(speed, 7000, 1300, reduced);
  const lit = shown == null ? 0 : Math.round(Math.min(1, shown / max) * RL_N);
  const sweepProps = useAnimatedProps(() => ({ strokeDashoffset: RL_SW_LEN * (1 - f.value) }));
  const hot = over ? pal.danger : pal.primary;
  const hy = (RL_HZ / 70) * h;
  const depth = h - hy;
  return (
    <View style={{ width, height: h, overflow: 'hidden' }}>
      {/* ufuk zemini: kaybolma noktasına koşan çizgiler + size doğru akan yatay çizgiler */}
      <Svg width={width} height={h} viewBox="0 0 100 70" style={{ position: 'absolute', left: 0, top: 0 }}>
        <Defs>
          <LinearGradient id={`rlh${uid}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={pal.primary} stopOpacity={0} />
            <Stop offset="1" stopColor={pal.primary} stopOpacity={0.35} />
          </LinearGradient>
          <LinearGradient id={`rlf${uid}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={pal.primary} stopOpacity={0.22} />
            <Stop offset="1" stopColor={pal.primary} stopOpacity={0.02} />
          </LinearGradient>
        </Defs>
        <Rect x={0} y={RL_HZ - 14} width={100} height={14} fill={`url(#rlh${uid})`} />
        <Rect x={0} y={RL_HZ} width={100} height={70 - RL_HZ} fill={`url(#rlf${uid})`} />
        <Path d={RL_FAN} stroke={alpha(pal.primary, 0.4)} strokeWidth={0.3} />
        <Path d={`M0 ${RL_HZ} L100 ${RL_HZ}`} stroke={alpha(pal.primary, 0.9)} strokeWidth={0.45} />
      </Svg>
      {RL_GRID_OFFSETS.map((o, i) => (
        <LoopLayer
          key={i}
          clock={clock}
          period={7000}
          offset={o}
          easing="in"
          frames={[
            { ty: 0, sy: 0.5, o: 0 },
            { ty: depth, sy: 2, o: 0.9 },
          ]}
          style={{ left: 0, top: hy, width, height: 1, backgroundColor: alpha(pal.primary, 0.55) }}
        />
      ))}
      {/* zemin iki yanda karanlığa karışır (sert kenar yok) */}
      <Svg width={width} height={h} viewBox="0 0 100 70" preserveAspectRatio="none" style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Defs>
          <LinearGradient id={`rle${uid}`} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0" stopColor={pal.bg} stopOpacity={1} />
            <Stop offset="0.16" stopColor={pal.bg} stopOpacity={0} />
            <Stop offset="0.84" stopColor={pal.bg} stopOpacity={0} />
            <Stop offset="1" stopColor={pal.bg} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x={-1} y={0} width={102} height={70} fill={`url(#rle${uid})`} />
      </Svg>
      <Svg width={width} height={h} viewBox="0 0 100 70" style={{ position: 'absolute', left: 0, top: 0 }}>
        {/* kokpit kabuğu */}
        <Path d={RL_POD} fill={alpha(pal.bg, 0.86)} stroke={alpha(pal.primary, 0.35)} strokeWidth={0.45} />
        <Path d="M20 61 L80 61" stroke={alpha(pal.primary, 0.8)} strokeWidth={0.6} />
        {/* LED kemer */}
        {RL_CELLS.map((row, i) => {
          const on = i < lit;
          const tip = on && i === lit - 1;
          const red = i >= RL_RED_FROM;
          return row.map((d, r) => {
            const fill = tip ? pal.text : on ? (red ? hot : over ? pal.danger : pal.primary) : alpha(pal.primary, red ? 0.14 : 0.08);
            return <Path key={`${i}-${r}`} d={d} fill={fill} opacity={on && !tip ? 0.6 + r * 0.2 : 1} />;
          });
        })}
        <Path d={RL_SW_D} stroke={alpha(pal.primary, 0.12)} strokeWidth={0.5} fill="none" />
        <APath d={RL_SW_D} stroke={hot} strokeWidth={0.7} fill="none" strokeDasharray={`${RL_SW_LEN} ${RL_SW_LEN}`} animatedProps={sweepProps} />
      </Svg>
      <CenterBox top={h * 0.32} height={h * 0.52}>
        {center ?? <Readout value={shown} height={h * 0.34} pal={pal} glyph={glyph} unit={unit} over={over} unitGap={0.06} />}
      </CenterBox>
    </View>
  );
});

export function Gauge({ kind, ...p }: GaugeProps & { kind: GaugeKind }) {
  switch (kind) {
    case 'orbit':
      return <OrbitGauge {...p} />;
    case 'warp':
      return <WarpGauge {...p} />;
    case 'streak':
      return <StreakGauge {...p} />;
    case 'nova':
      return <NovaGauge {...p} />;
    case 'sphere':
      return <SphereGauge {...p} />;
    case 'road':
      return <RoadGauge {...p} />;
    case 'redline':
      return <RedlineGauge {...p} />;
    default:
      return <BladeGauge {...p} />;
  }
}
