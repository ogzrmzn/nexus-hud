/**
 * HUD (cama yansıyan gösterge) hesapları: GPS noktalarından hız, mesafe, yön ve yolculuk istatistikleri.
 * Saf fonksiyonlar; ekran bileşeni yalnızca bunları çağırır.
 */

export interface GpsPoint {
  lat: number;
  lon: number;
  /** ms (epoch) */
  time: number;
  /** m/s; cihaz vermezse null */
  speed: number | null;
  /** derece (0 = kuzey); hareket yokken cihaz vermeyebilir */
  heading: number | null;
  /** metre */
  accuracy: number | null;
}

/** Hız penceresi için saklanan konum */
export interface HistPoint {
  lat: number;
  lon: number;
  time: number;
  acc: number;
}

export interface Trip {
  distanceM: number;
  movingMs: number;
  maxKmh: number;
  startedAt: number;
  /** Son doğruluğu yeterli konum (konumdan mesafe ve yön için) */
  last: GpsPoint | null;
  /** Son işlenen ölçümün zamanı (sıra dışı/tekrar ölçümleri elemek ve hız entegrasyonu için) */
  lastTime: number | null;
  /** Son ölçümde cihazın bildirdiği hız (m/s) */
  lastDev: number | null;
  /** Mesafenin en son hangi ana kadar sayıldığı (iki yöntem aynı yolu iki kez saymasın) */
  distTime: number | null;
  /** Son birkaç saniyenin iyi konumları (cihaz hız vermezse hız bunlardan hesaplanır) */
  hist: HistPoint[];
  /** Ekranda gösterilen anlık hız (km/sa) ve yön */
  speedKmh: number;
  heading: number | null;
  /** Hızın düşük (durma) ölçülmeye başladığı an; kısa düşüşler göstergeyi sıfırlamasın diye */
  lowSince: number | null;
}

export const newTrip = (now: number): Trip => ({
  distanceM: 0,
  movingMs: 0,
  maxKmh: 0,
  startedAt: now,
  last: null,
  lastTime: null,
  lastDev: null,
  distTime: null,
  hist: [],
  speedKmh: 0,
  heading: null,
  lowSince: null,
});

/** Hız ancak bu süre boyunca düşük kalırsa 0 gösterilir (tek hatalı ölçüm göstergeyi düşürmez) */
const ZERO_HOLD_MS = 2500;

/** İki koordinat arası mesafe (metre, haversine) */
export function distanceM(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** İki nokta arası yön (derece, 0 = kuzey) */
export function bearing(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const rad = Math.PI / 180;
  const y = Math.sin((b.lon - a.lon) * rad) * Math.cos(b.lat * rad);
  const x = Math.cos(a.lat * rad) * Math.sin(b.lat * rad) - Math.sin(a.lat * rad) * Math.cos(b.lat * rad) * Math.cos((b.lon - a.lon) * rad);
  return ((Math.atan2(y, x) / rad) + 360) % 360;
}


/** Bu hızın altı "duruyor" sayılır (GPS titremesi) */
const STOP_KMH = 3;
/** Konumdan hesaplanan bundan yüksek hız GPS sıçramasıdır */
const MAX_PLAUSIBLE_KMH = 300;
/** Doğruluğu bundan kötü ölçüm tamamen yok sayılır */
const MAX_ANY_ACC_M = 150;
/** Konumdan mesafe/hız/yön için gereken doğruluk */
const MAX_POS_ACC_M = 50;
/** Hız penceresi: en az / hedef / en çok (ms) */
const MIN_WIN_MS = 800;
const HIST_MS = 8000;

/**
 * Yeni GPS ölçümüyle yolculuğu günceller.
 *
 * Hız:
 * - Cihaz hızı (Doppler) varsa doğrudan kullanılır: en doğru ve gecikmesiz kaynak.
 * - Yoksa son birkaç saniyelik konum penceresinden hesaplanır (doğruluk kötüyse pencere uzar);
 *   konum gürültüsü içinde kalan hareket "duruyor" sayılır, gerçek dışı sıçramalar yok sayılır.
 * - Hız ancak ZERO_HOLD_MS boyunca düşük kalırsa 0 olur (tek hatalı 0 göstergeyi düşürmez).
 *
 * Mesafe:
 * - Cihaz hızı varsa hız × süre ile toplanır (odometre gibi): konum doğruluğu kötüleşse de donmaz.
 * - Yoksa iyi konumlar arasındaki gerçek mesafe eklenir.
 *
 * Aynı ya da daha eski zaman damgalı ölçüm (tekrar/sıra dışı) yok sayılır.
 */
export function addPoint(trip: Trip, p: GpsPoint): Trip {
  if (p.accuracy != null && p.accuracy > MAX_ANY_ACC_M) return trip;
  if (trip.lastTime != null && p.time <= trip.lastTime) return trip;

  const dev = p.speed != null && Number.isFinite(p.speed) && p.speed >= 0 ? p.speed : null;
  const acc = p.accuracy ?? 10;
  const posOk = acc <= MAX_POS_ACC_M;
  const prev = trip.last;
  const d = prev && posOk ? distanceM(prev, p) : 0;
  const dtPrev = prev ? (p.time - prev.time) / 1000 : 0;
  const duplicate = !!prev && posOk && d < 0.5 && dtPrev < 4;

  // --- Ölçülen hız (km/sa); ölçüm yoksa null ---
  let measured: number | null = null;
  if (dev != null) measured = dev * 3.6;
  else if (posOk && !duplicate) {
    // Doğruluk kötüleştikçe pencere uzar (3–6 sn): gürültü uzun yolda küçük kalır
    const target = Math.min(6000, Math.max(3000, acc * 200));
    let base: HistPoint | null = null;
    for (const h of trip.hist) {
      const age = p.time - h.time;
      if (age < MIN_WIN_MS || age > HIST_MS) continue;
      if (!base || age >= target) base = h;
    }
    if (base) {
      const dist = distanceM(base, p);
      const dtw = (p.time - base.time) / 1000;
      let v = (dist / dtw) * 3.6;
      if (dist < 0.4 * (base.acc + acc)) v = 0;
      if (v <= MAX_PLAUSIBLE_KMH) measured = trip.speedKmh >= STOP_KMH && v >= STOP_KMH ? trip.speedKmh * 0.4 + v * 0.6 : v;
    }
  }

  // --- Gösterilen hız: düşük ölçüm hemen değil, belli süre sürerse 0 olur ---
  let shown = trip.speedKmh;
  let lowSince = trip.lowSince;
  if (measured != null) {
    if (measured < STOP_KMH) {
      lowSince = lowSince ?? p.time;
      if (trip.speedKmh < STOP_KMH || p.time - lowSince >= ZERO_HOLD_MS) shown = 0;
    } else {
      lowSince = null;
      shown = measured;
    }
  }

  // --- Mesafe, hareket süresi ve yön (yalnızca hareket halindeyken) ---
  let distance = trip.distanceM;
  let moving = trip.movingMs;
  let heading = trip.heading;
  let distTime = trip.distTime;
  const dtLast = trip.lastTime != null ? (p.time - trip.lastTime) / 1000 : 0;
  if (shown >= STOP_KMH) {
    if (dev != null && trip.lastDev != null && dtLast > 0 && dtLast <= 30) {
      distance += ((trip.lastDev + dev) / 2) * dtLast;
      moving += dtLast * 1000;
      distTime = p.time;
    } else if (prev && posOk && !duplicate && dtPrev > 0 && dtPrev <= 30 && (distTime == null || prev.time >= distTime)) {
      distance += d;
      moving += dtPrev * 1000;
      distTime = p.time;
    }
    if (dev != null && dev > 0.5 && p.heading != null && p.heading >= 0) heading = p.heading;
    else if (prev && posOk && !duplicate && d > Math.max(5, 0.5 * (acc + (prev.accuracy ?? 10)))) heading = bearing(prev, p);
  }

  const hist = posOk && !duplicate ? [...trip.hist.filter((h) => p.time - h.time <= HIST_MS), { lat: p.lat, lon: p.lon, time: p.time, acc }] : trip.hist;

  return {
    ...trip,
    distanceM: distance,
    movingMs: moving,
    maxKmh: Math.max(trip.maxKmh, shown),
    // Tekrarlanan ya da doğruluğu yetersiz konum "son konum" yapılmaz (sonraki hesap doğru aralıkla yapılsın)
    last: posOk && !duplicate ? p : prev,
    lastTime: p.time,
    lastDev: dev,
    distTime,
    hist,
    speedKmh: shown,
    heading,
    lowSince,
  };
}

/** Hareket halindeki ortalama hız (km/sa) */
export function avgKmh(trip: Trip): number {
  return trip.movingMs > 0 ? (trip.distanceM / 1000) / (trip.movingMs / 3600000) : 0;
}

