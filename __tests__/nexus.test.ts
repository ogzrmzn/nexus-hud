import { clockDuration, distanceText, headingLabel, signalBars, toUnit, unwrapAngle } from '@/features/nexus/format';
import { DEFAULT_NEXUS, resolveNexus, THEME_IDS } from '@/features/nexus/settings';
import { alpha, paletteFor, THEMES, windshieldPalette } from '@/features/nexus/themes';
import { confirmMax, deriveStatus, demoSpeed, LOST_AFTER_MS, statusText } from '@/features/nexus/useNexusGps';
import { resolveLang, setLang, t } from '@/features/nexus/i18n';

// Mevcut beklentiler Türkçe metinlerle yazıldı; dil testleri aşağıda kendi dilini seçer
beforeEach(() => setLang('tr'));

describe('NEXUS birimler ve biçim', () => {
  it('km/h ↔ mph', () => {
    expect(Math.round(toUnit(100, 'mph'))).toBe(62);
    expect(toUnit(100, 'kmh')).toBe(100);
  });
  it('mesafe metni', () => {
    expect(distanceText(12345, 'kmh')).toBe('12.3');
    expect(distanceText(1609.344, 'mph')).toBe('1.0');
    expect(distanceText(250000, 'kmh')).toBe('250');
  });
  it('süre', () => {
    expect(clockDuration(42_000)).toBe('0:42');
    expect(clockDuration(3_909_000)).toBe('1:05:09');
  });
  it('yön ve en kısa dönüş', () => {
    expect(headingLabel(0)).toBe('N');
    expect(headingLabel(100)).toBe('E');
    expect(headingLabel(null)).toBe('--');
    expect(unwrapAngle(350, 10)).toBe(370);
    expect(unwrapAngle(10, 350)).toBe(-10);
  });
  it('sinyal çubukları', () => {
    expect(signalBars(5)).toBe(4);
    expect(signalBars(40)).toBe(1);
    expect(signalBars(80)).toBe(0);
    expect(signalBars(null)).toBe(0);
  });
});

describe('NEXUS ayarlar', () => {
  it('eksik/bozuk kayıt varsayılanlarla tamamlanır', () => {
    expect(resolveNexus(null)).toEqual(DEFAULT_NEXUS);
    const r = resolveNexus({ theme: 'yok', gaugeScale: 9, widgets: { clock: false }, unit: 'x' });
    expect(r.theme).toBe('nexus');
    expect(r.gaugeScale).toBe(1.15);
    expect(r.unit).toBe('kmh');
    expect(r.widgets.clock).toBe(false);
    expect(r.widgets.distance).toBe(true);
  });
  it('kaldırılan tema ve bozuk yeni alanlar güvenli değere döner', () => {
    const r = resolveNexus({ theme: 'cyber', speedAlert: 999, mirrorAxis: 'x', camOrientation: 'x', cockpitOrientation: 'x' });
    expect(r.theme).toBe('nexus');
    expect(r.speedAlert).toBe(250);
    expect(r.mirrorAxis).toBe('ust');
    expect(r.camOrientation).toBe('yatay');
    expect(r.cockpitOrientation).toBe('yatay');
  });
});

describe('NEXUS temalar', () => {
  it('sekiz kokpit teması; her birinin gösterge geometrisi farklı', () => {
    expect(THEME_IDS).toHaveLength(8);
    expect(new Set(THEME_IDS.map((t) => THEMES[t].gauge)).size).toBe(8);
    expect(THEME_IDS).not.toContain('cyber');
    expect(THEME_IDS).not.toContain('darkmatter');
  });
  it('cam paleti her temada saf siyah', () => {
    for (const t of THEME_IDS) expect(windshieldPalette(THEMES[t], true, null).bg).toBe('#000000');
  });
  it('gece: zemin koyu, renkler canlı (en fazla hafif kısık)', () => {
    const lum = (h: string) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5, 7), 16);
    for (const t of THEME_IDS) {
      const d = paletteFor(THEMES[t], true, null);
      const n = paletteFor(THEMES[t], false, null);
      expect(lum(n.bg)).toBeLessThan(lum(d.bg));
      expect(lum(n.primary)).toBeGreaterThan(lum(THEMES[t].night.primary) * 0.85);
    }
    // Windshield hız rakamı gündüz de gece de beyaz
    expect(windshieldPalette(THEMES.nexus, false, null).text).toBe('#FFFFFF');
    expect(windshieldPalette(THEMES.nexus, true, null).text).toBe('#FFFFFF');
    expect(windshieldPalette(THEMES.nexus, false, null).primary).not.toBe(windshieldPalette(THEMES.nexus, true, null).primary);
  });
  it('alpha', () => {
    expect(alpha('#FFFFFF', 0.5)).toBe('#FFFFFF80');
  });
});

describe('NEXUS GPS dürüstlüğü', () => {
  it('tek sıçrama maksimum hızı bozmaz', () => {
    let s = { prev: 0, max: 0 };
    for (const v of [50, 52, 180, 53, 55]) s = confirmMax(s, v);
    expect(s.max).toBe(53);
  });
  it('sinyal kaybı ve zayıf doğruluk', () => {
    expect(deriveStatus('bagli', null, null, 0)).toBe('araniyor');
    expect(deriveStatus('bagli', 0, 5, LOST_AFTER_MS + 1)).toBe('kayip');
    expect(deriveStatus('bagli', 0, 80, 1000)).toBe('zayif');
    // cihaz hızı kendisi ölçüyorsa 150 m'ye kadar hız gösterilir
    expect(deriveStatus('bagli', 0, 80, 1000, true)).toBe('bagli');
    expect(deriveStatus('bagli', 0, 200, 1000, true)).toBe('zayif');
    expect(deriveStatus('bagli', 0, 5, 1000)).toBe('bagli');
    expect(deriveStatus('reddedildi', 0, 5, 1000)).toBe('reddedildi');
  });
  it('demo hızı sıfırdan başlar ve negatif olmaz', () => {
    expect(demoSpeed(0)).toBe(0);
    for (let t = 0; t < 300; t += 7) expect(demoSpeed(t)).toBeGreaterThanOrEqual(0);
  });
});

describe('Ekran yönü kilidi', () => {
  it('yatay kilit, telefonun o anki yatay yönüne sabitlenir (virajda 180° dönmez)', () => {
    const { exactWebOrientation } = jest.requireActual('@/features/nexus/useHudSystem');
    expect(exactWebOrientation('yatay', 'landscape-secondary')).toBe('landscape-secondary');
    expect(exactWebOrientation('yatay', 'landscape-primary')).toBe('landscape-primary');
    expect(exactWebOrientation('yatay', 'portrait-primary')).toBe('landscape-primary');
    expect(exactWebOrientation('dikey', 'landscape-primary')).toBe('portrait-primary');
    expect(exactWebOrientation('dikey', undefined)).toBe('portrait-primary');
  });
});

describe('Işık: güneş saatleri', () => {
  const { sunTimes, daylightLevel, effectiveBrightness } = jest.requireActual('@/features/nexus/sun');
  const utc = (ms: number) => new Date(ms).toISOString().slice(11, 16);
  it('İstanbul, 26 Kasım: doğuş ~05:05 UTC (08:05), batış ~14:39 UTC (17:39)', () => {
    const s = sunTimes(new Date(2026, 10, 26, 12), 41.01, 28.98);
    const rise = new Date(s.sunrise).getUTCHours() * 60 + new Date(s.sunrise).getUTCMinutes();
    const set = new Date(s.sunset).getUTCHours() * 60 + new Date(s.sunset).getUTCMinutes();
    expect(Math.abs(rise - (5 * 60 + 5))).toBeLessThanOrEqual(5);
    expect(Math.abs(set - (14 * 60 + 39))).toBeLessThanOrEqual(5);
    expect(utc(s.sunrise) < utc(s.sunset)).toBe(true);
  });
  it('kutup gecesi/günü', () => {
    expect(sunTimes(new Date(2026, 11, 21, 12), 78, 15).polar).toBe('night');
    expect(sunTimes(new Date(2026, 5, 21, 12), 78, 15).polar).toBe('day');
  });
  it('ışık seviyesi: gündüz 1, gece 0, geçişte arada', () => {
    const pos = { lat: 41.01, lon: 28.98 };
    const s = sunTimes(new Date(2026, 10, 26, 12), pos.lat, pos.lon);
    expect(daylightLevel(new Date(s.sunrise + 3600000), pos)).toBe(1);
    expect(daylightLevel(new Date(s.sunset + 3600000), pos)).toBe(0);
    const mid = daylightLevel(new Date(s.sunset), pos);
    expect(mid).toBeGreaterThan(0.3);
    expect(mid).toBeLessThan(0.7);
  });
  it('gece parlaklığı kısılır, gündüz ayar aynen', () => {
    expect(effectiveBrightness(null, 1)).toBeNull();
    expect(effectiveBrightness(0.8, 1)).toBe(0.8);
    expect(effectiveBrightness(null, 0)).toBe(0.8);
  });
});

describe('Ortak ana renk', () => {
  it('ilk açılışta tüm temalar aynı ana renkle gelir', () => {
    const { APP_PRIMARY } = jest.requireActual('@/features/nexus/themes');
    for (const t of THEME_IDS) {
      expect(THEMES[t].night.primary).toBe(APP_PRIMARY.night);
      expect(THEMES[t].day.primary).toBe(APP_PRIMARY.day);
    }
  });
});

describe('Hız kararlılığı', () => {
  const { addPoint, newTrip } = jest.requireActual('@/features/nexus/trip');
  it('konumdan hesaplanan hızdaki tek sıçrama yumuşatılır, gerçek dışı sıçrama yok sayılır', () => {
    let t = newTrip(0);
    // ~100 km/sa sabit gidiş (cihaz hız göndermiyor)
    for (let i = 0; i <= 6; i++) t = addPoint(t, { lat: 41 + i * 0.00025, lon: 29, time: i * 1000, speed: null, heading: null, accuracy: 5 });
    expect(Math.round(t.speedKmh)).toBe(100);
    // tek seferlik 1 km'lik konum sıçraması (3600 km/sa) → yok sayılır
    const jump = addPoint(t, { lat: 41 + 6 * 0.00025 + 0.009, lon: 29, time: 7000, speed: null, heading: null, accuracy: 5 });
    expect(Math.round(jump.speedKmh)).toBe(100);
    // 100 → 140 ölçümü tek adımda tam atlamaz (pencere + yumuşatma)
    const fast = addPoint(t, { lat: 41 + 6 * 0.00025 + 0.00035, lon: 29, time: 7000, speed: null, heading: null, accuracy: 5 });
    expect(fast.speedKmh).toBeGreaterThan(103);
    expect(fast.speedKmh).toBeLessThan(135);
  });
  it('cihazın kendi ölçtüğü hız olduğu gibi kullanılır', () => {
    let t = newTrip(0);
    t = addPoint(t, { lat: 41, lon: 29, time: 0, speed: 20, heading: null, accuracy: 5 });
    expect(Math.round(t.speedKmh)).toBe(72);
  });
});

describe('Hız ve mesafe: donmama', () => {
  const { addPoint, newTrip } = jest.requireActual('@/features/nexus/trip');
  it('cihaz hızı varken doğruluk kötüleşse de (80 m) mesafe artmaya devam eder', () => {
    let t = newTrip(0);
    for (let i = 0; i <= 5; i++) t = addPoint(t, { lat: 41 + i * 0.0002, lon: 29, time: i * 1000, speed: 20, heading: 0, accuracy: 80 });
    expect(Math.round(t.speedKmh)).toBe(72);
    expect(Math.round(t.distanceM)).toBe(100); // 5 sn × 20 m/sn
    expect(t.movingMs).toBe(5000);
  });
  it('aynı ya da daha eski zaman damgalı ölçüm yok sayılır', () => {
    let t = newTrip(0);
    t = addPoint(t, { lat: 41, lon: 29, time: 1000, speed: 10, heading: 0, accuracy: 5 });
    t = addPoint(t, { lat: 41.0001, lon: 29, time: 2000, speed: 10, heading: 0, accuracy: 5 });
    const before = t;
    expect(addPoint(t, { lat: 41.0005, lon: 29, time: 2000, speed: 40, heading: 0, accuracy: 5 })).toBe(before);
    expect(addPoint(t, { lat: 41.0005, lon: 29, time: 1500, speed: 40, heading: 0, accuracy: 5 })).toBe(before);
  });
  it('dururken konum titremesi (±6 m, cihaz hızı yok) sahte hız üretmez', () => {
    let t = newTrip(0);
    const j = [0, 5, -4, 6, -6, 3, -2, 4, -5, 1, 6, -3];
    for (let i = 0; i < j.length; i++) t = addPoint(t, { lat: 41 + j[i] / 111320, lon: 29 + j[(i + 3) % j.length] / 84000, time: i * 1000, speed: null, heading: null, accuracy: 25 });
    expect(t.speedKmh).toBe(0);
    expect(t.distanceM).toBe(0);
  });
  it('cihaz hızı yokken düşük hız (20 km/sa) orta doğrulukta (25 m) ölçülür', () => {
    let t = newTrip(0);
    for (let i = 0; i <= 10; i++) t = addPoint(t, { lat: 41 + (i * 5.56) / 111320, lon: 29, time: i * 1000, speed: null, heading: null, accuracy: 25 });
    expect(Math.round(t.speedKmh)).toBeGreaterThanOrEqual(18);
    expect(Math.round(t.speedKmh)).toBeLessThanOrEqual(22);
  });
});

describe('Yolculuk özeti', () => {
  const { summarize } = jest.requireActual('@/features/nexus/lastTrip');
  const { durationShort, dayTimeLabel } = jest.requireActual('@/features/nexus/format');
  const { addPoint, newTrip } = jest.requireActual('@/features/nexus/trip');
  it('200 m altı yolculuk özete yazılmaz; üstü yazılır', () => {
    let t = newTrip(0);
    for (let i = 0; i <= 3; i++) t = addPoint(t, { lat: 41 + i * 0.00025, lon: 29, time: i * 1000, speed: null, heading: null, accuracy: 5 });
    expect(summarize(t, 100, 3000, 'kokpit', 'nexus')).toBeNull();
    for (let i = 4; i <= 12; i++) t = addPoint(t, { lat: 41 + i * 0.00025, lon: 29, time: i * 1000, speed: null, heading: null, accuracy: 5 });
    const s = summarize(t, 100, 12000, 'kokpit', 'nexus');
    expect(s.distanceM).toBe(334);
    expect(s.durationMs).toBe(12000);
    expect(Math.round(s.avgKmh)).toBe(100);
  });
  it('kısa süre ve gün etiketi', () => {
    expect(durationShort(14000)).toBe('14 sn');
    expect(durationShort(18 * 60000)).toBe('18 dk');
    expect(durationShort(65 * 60000)).toBe('1 sa 05 dk');
    const now = new Date(2026, 11, 1, 18, 0).getTime();
    expect(dayTimeLabel(new Date(2026, 11, 1, 14, 32).getTime(), now)).toBe('Bugün 14:32');
    expect(dayTimeLabel(new Date(2026, 10, 30, 9, 10).getTime(), now)).toBe('Dün 09:10');
    expect(dayTimeLabel(new Date(2026, 10, 26, 18, 40).getTime(), now)).toBe('26.11 18:40');
  });
});

describe('İllüzyon anahtar kareleri', () => {
  const { frameAt, resolveFrame, flowRate, quantizeRate, cosineFrames, cssTransform } = jest.requireActual('@/features/nexus/loopMath');
  it('kareler arasında doğrusal ara değer, tur sonunda başa döner', () => {
    const f = [resolveFrame({ r: 0, o: 0 }), resolveFrame({ r: 360, o: 1 })];
    expect(frameAt(f, 0.25, 'linear').r).toBe(90);
    expect(frameAt(f, 1.25, 'linear').r).toBe(90);
    expect(frameAt(f, 0.5, 'in').r).toBe(90); // hızlanan geçiş: 0.5² = 0.25
  });
  it('hız akış hızını kesintisiz artırır: dururken 1, 120 km/sa ve üstünde en hızlı', () => {
    expect(flowRate(0, 6000, 1000)).toBe(1);
    expect(flowRate(60, 6000, 1000)).toBe(3.5);
    expect(flowRate(200, 6000, 1000)).toBe(6);
    expect(quantizeRate(3.46)).toBe(3.5);
  });
  it('dönen boylam genişliği cos eğrisiyle; CSS dönüşümü her karede aynı sırada', () => {
    const c = cosineFrames(4);
    expect(c.map((k: { sx: number }) => Math.round(k.sx))).toEqual([1, 0, -1, -0, 1]);
    expect(cssTransform(resolveFrame({ tx: 5, s: 2 }))).toBe('translate(5px, 0px) rotate(0deg) scale(2, 2)');
  });
});

describe('hava durumu (MET Norway sembolleri)', () => {
  const { weatherInfo } = jest.requireActual('@/features/nexus/useNexusWeather');
  it('gün/gece ekleri yok sayılır', () => {
    expect(weatherInfo('clearsky_day').text).toBe('Açık');
    expect(weatherInfo('partlycloudy_night').text).toBe('Parçalı bulutlu');
  });
  it('yağış türleri ayrılır', () => {
    expect(weatherInfo('lightrain').text).toBe('Çisenti');
    expect(weatherInfo('heavyrainshowers_day').text).toBe('Sağanak');
    expect(weatherInfo('heavysnow').text).toBe('Karlı');
    expect(weatherInfo('rainandthunder').text).toBe('Gök gürültülü');
  });
  it('bilinmeyen sembol', () => {
    expect(weatherInfo(null).text).toBe('Bilinmiyor');
  });
});

describe('NEXUS dil', () => {
  const { durationShort, dayTimeLabel } = jest.requireActual('@/features/nexus/format');
  const { weatherInfo } = jest.requireActual('@/features/nexus/useNexusWeather');
  it('ayar: oto telefon dilini, tr/en sabit dili seçer', () => {
    expect(resolveLang('tr')).toBe('tr');
    expect(resolveLang('en')).toBe('en');
    expect(['tr', 'en']).toContain(resolveLang('oto'));
    expect(resolveNexus({ lang: 'xx' }).lang).toBe('oto');
    expect(DEFAULT_NEXUS.lang).toBe('oto');
  });
  it('İngilizce metinler', () => {
    setLang('en');
    expect(t('SÜRE', 'TIME')).toBe('TIME');
    expect(statusText('kayip').title).toBe('SIGNAL LOST');
    expect(durationShort(18 * 60000)).toBe('18 min');
    expect(durationShort(65 * 60000)).toBe('1 h 05 min');
    const now = new Date(2026, 11, 1, 20, 0).getTime();
    expect(dayTimeLabel(new Date(2026, 11, 1, 14, 32).getTime(), now)).toBe('Today 14:32');
    expect(dayTimeLabel(new Date(2026, 10, 26, 18, 40).getTime(), now)).toBe('11/26 18:40');
    expect(weatherInfo('clearsky_day').text).toBe('Clear');
  });
  it('Türkçe metinler', () => {
    expect(statusText('kayip').title).toBe('SİNYAL KAYBOLDU');
    expect(t('SÜRE', 'TIME')).toBe('SÜRE');
  });
});
