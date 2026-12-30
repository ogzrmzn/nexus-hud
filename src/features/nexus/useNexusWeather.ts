import { useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { t } from './i18n';

export interface NexusWeather {
  temp: number;
  text: string;
  icon: string;
}

/** MET Norway sembol kodu (ör. "rain", "lightsnowshowers_day") → kısa açıklama ve simge (MaterialCommunityIcons) */
export function weatherInfo(symbol: string | null): { text: string; icon: string } {
  if (!symbol) return { text: t('Bilinmiyor', 'Unknown'), icon: 'weather-cloudy-alert' };
  const s = symbol.replace(/_(day|night|polartwilight)$/, '');
  if (s.includes('thunder')) return { text: t('Gök gürültülü', 'Thunder'), icon: 'weather-lightning-rainy' };
  if (s.includes('sleet')) return { text: t('Karla karışık yağmur', 'Sleet'), icon: 'weather-snowy-rainy' };
  if (s.includes('snowshowers')) return { text: t('Kar sağanağı', 'Snow showers'), icon: 'weather-snowy-heavy' };
  if (s.includes('snow')) return { text: t('Karlı', 'Snow'), icon: 'weather-snowy' };
  if (s.includes('rainshowers')) return { text: t('Sağanak', 'Showers'), icon: 'weather-pouring' };
  if (s === 'lightrain') return { text: t('Çisenti', 'Drizzle'), icon: 'weather-rainy' };
  if (s.includes('rain')) return { text: t('Yağmurlu', 'Rain'), icon: 'weather-pouring' };
  if (s === 'fog') return { text: t('Sisli', 'Fog'), icon: 'weather-fog' };
  if (s === 'cloudy') return { text: t('Bulutlu', 'Cloudy'), icon: 'weather-cloudy' };
  if (s === 'partlycloudy' || s === 'fair') return { text: t('Parçalı bulutlu', 'Partly cloudy'), icon: 'weather-partly-cloudy' };
  if (s === 'clearsky') return { text: t('Açık', 'Clear'), icon: 'weather-sunny' };
  return { text: t('Bulutlu', 'Cloudy'), icon: 'weather-cloudy' };
}

/**
 * Hava verisi: MET Norway (Norveç Meteoroloji Enstitüsü), CC BY 4.0 — reklamlı uygulamada da ücretsiz.
 * Koşullar: https://docs.api.met.no/doc/TermsOfService
 *  - Telefonda uygulamayı tanıtan bir User-Agent zorunlu (web'de tarayıcı kendisi Origin gönderir; özel başlık eklenmez).
 *  - Koordinatlar en fazla 4 ondalık; burada 2 ondalık (≈1 km) gönderilir.
 */
const FORECAST = 'https://api.met.no/weatherapi/locationforecast/2.0/compact';
const USER_AGENT = 'NexusHUD/1.0 github.com/ogzrmzn/nexus-hud';

const REFRESH_MS = 30 * 60 * 1000;

/**
 * İsteğe bağlı hava durumu (MET Norway, anahtarsız). Yalnızca açıkken ve GPS konumu varken,
 * 30 dakikada bir istenir; hata olursa gösterge sessizce gizlenir.
 */
export function useNexusWeather(enabled: boolean, lat: number | null, lon: number | null): NexusWeather | null {
  const [w, setW] = useState<NexusWeather | null>(null);
  const lastAt = useRef(0);
  const hasPos = lat != null && lon != null;

  useEffect(() => {
    if (!enabled || !hasPos) return;
    if (Date.now() - lastAt.current < REFRESH_MS) return;
    lastAt.current = Date.now();
    const ctrl = new AbortController();
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (Platform.OS !== 'web') headers['User-Agent'] = USER_AGENT;
    fetch(`${FORECAST}?lat=${lat!.toFixed(2)}&lon=${lon!.toFixed(2)}`, { signal: ctrl.signal, headers })
      .then((r) => r.json())
      .then((d) => {
        const now = d?.properties?.timeseries?.[0]?.data;
        const temp = now?.instant?.details?.air_temperature;
        if (typeof temp !== 'number') return;
        const symbol = now?.next_1_hours?.summary?.symbol_code ?? now?.next_6_hours?.summary?.symbol_code ?? null;
        const info = weatherInfo(symbol);
        setW({ temp: Math.round(temp), text: info.text, icon: info.icon });
      })
      .catch(() => {
        lastAt.current = 0;
      });
    return () => ctrl.abort();
    // Konum her saniye değişir; yalnızca yenileme aralığı dolunca istek atılır
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, hasPos, Math.round((lat ?? 0) * 10), Math.round((lon ?? 0) * 10)]);

  return enabled ? w : null;
}
