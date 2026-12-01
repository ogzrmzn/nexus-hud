/**
 * Sürekli illüzyon animasyonları için saf hesaplar (test edilebilir, Reanimated worklet'lerinde de çalışır).
 *
 * Her illüzyon bir "anahtar kare" listesi olarak tanımlanır: konum, dönüş, ölçek ve opaklık.
 * Web'de bu liste doğrudan tarayıcının animasyon motoruna (Web Animations API) verilir ve grafik
 * işlemcide oynar; JavaScript her karede hiç çalışmaz. Telefon uygulamasında aynı liste UI iş
 * parçacığında (Reanimated) yorumlanır.
 */

export interface LoopKeyframe {
  /** yatay kayma (px) */
  tx?: number;
  /** dikey kayma (px) */
  ty?: number;
  /** dönüş (derece) */
  r?: number;
  /** eşit ölçek */
  s?: number;
  /** yatay ölçek */
  sx?: number;
  /** dikey ölçek */
  sy?: number;
  /** opaklık 0..1 */
  o?: number;
}

export type LoopEasing = 'linear' | 'in';

export interface ResolvedFrame {
  tx: number;
  ty: number;
  r: number;
  sx: number;
  sy: number;
  o: number;
}

/** Eksik alanları varsayılanlarla doldurur */
export function resolveFrame(k: LoopKeyframe): ResolvedFrame {
  'worklet';
  const s = k.s ?? 1;
  return { tx: k.tx ?? 0, ty: k.ty ?? 0, r: k.r ?? 0, sx: (k.sx ?? 1) * s, sy: (k.sy ?? 1) * s, o: k.o ?? 1 };
}

/** İlerleme (0..1) → anahtar kareler arasında doğrusal ara değer. Kareler eşit aralıklıdır. */
export function frameAt(frames: ResolvedFrame[], progress: number, easing: LoopEasing): ResolvedFrame {
  'worklet';
  let p = progress - Math.floor(progress);
  if (easing === 'in') p = p * p;
  const n = frames.length - 1;
  if (n <= 0) return frames[0];
  const x = p * n;
  const i = Math.min(n - 1, Math.floor(x));
  const t = x - i;
  const a = frames[i];
  const b = frames[i + 1];
  return {
    tx: a.tx + (b.tx - a.tx) * t,
    ty: a.ty + (b.ty - a.ty) * t,
    r: a.r + (b.r - a.r) * t,
    sx: a.sx + (b.sx - a.sx) * t,
    sy: a.sy + (b.sy - a.sy) * t,
    o: a.o + (b.o - a.o) * t,
  };
}

/** Web Animations API için CSS dönüşümü (her karede aynı fonksiyon sırası: yumuşak ara değer) */
export function cssTransform(f: ResolvedFrame): string {
  return `translate(${f.tx}px, ${f.ty}px) rotate(${f.r}deg) scale(${f.sx}, ${f.sy})`;
}

/** Hızın ölçek hızı: dururken 1, FLOW_FULL_SPEED ve üstünde slowMs/fastMs kat (doğrusal) */
export const FLOW_FULL_SPEED = 120;
export function flowRate(speed: number | null, slowMs: number, fastMs: number): number {
  const k = Math.min(1, Math.max(0, (speed ?? 0) / FLOW_FULL_SPEED));
  return 1 + (slowMs / fastMs - 1) * k;
}

/** Hız oranını kaba basamaklara yuvarlar: her GPS güncellemesinde animasyon hızı boşuna değişmesin */
export function quantizeRate(rate: number): number {
  return Math.round(rate * 10) / 10;
}

/** Dönen bir boylamın görünür genişliği: cos eğrisinden eşit aralıklı örnekler (ölçek X) */
export function cosineFrames(samples = 16): LoopKeyframe[] {
  return Array.from({ length: samples + 1 }, (_, i) => ({ sx: Math.cos((i / samples) * Math.PI * 2) }));
}
