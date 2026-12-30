import { useEffect } from 'react';
import { Platform } from 'react-native';
import mobileAds, { AdEventType, AdsConsent, AppOpenAd, TestIds } from 'react-native-google-mobile-ads';
import { AD_LOAD_TIMEOUT_MS, AD_MAX_AGE_MS, ADMOB_APP_OPEN_UNIT, canShowAdNow, isHomeVisible, onHomeVisible } from '@/features/nexus/ads';

/**
 * Uygulama her açıldığında bir kez tam ekran açılış reklamı (arka plandan dönüşte gösterilmez).
 * Yalnızca ana sayfadayken gösterilir; sürüş ekranında asla. Önce Google'ın onay penceresi (KVKK/GDPR).
 */
export function AcilisReklami() {
  useEffect(() => {
    const real = Platform.OS === 'ios' ? ADMOB_APP_OPEN_UNIT.ios : ADMOB_APP_OPEN_UNIT.android;
    const testAds = __DEV__ || process.env.EXPO_PUBLIC_TEST_ADS === '1';
    if (!testAds && !real) return;
    const unitId = testAds ? TestIds.APP_OPEN : real;

    let cancelled = false;
    let ready = false; // SDK + onay hazır
    let ad: AppOpenAd | null = null;
    let loadedAt = 0;
    let loading = false;
    let showing = false;
    /** Gösterilmeyi bekleyen giriş (reklam yüklenince ve ana sayfa görününce gösterilir) */
    let pendingSince = 0;
    let unsubs: (() => void)[] = [];

    const tryShow = () => {
      if (cancelled || !pendingSince || !ad || !loadedAt) return;
      if (Date.now() - pendingSince > AD_LOAD_TIMEOUT_MS) {
        pendingSince = 0; // geç kaldı: bu girişte gösterme
        return;
      }
      if (!canShowAdNow(isHomeVisible(), showing)) return;
      pendingSince = 0;
      showing = true;
      ad.show().catch(() => {
        showing = false;
      });
    };

    const load = () => {
      if (cancelled || !ready || loading) return;
      if (ad && loadedAt && Date.now() - loadedAt < AD_MAX_AGE_MS) return; // hazır reklam var
      unsubs.forEach((u) => u());
      loading = true;
      loadedAt = 0;
      const a = AppOpenAd.createForAdRequest(unitId);
      ad = a;
      unsubs = [
        a.addAdEventListener(AdEventType.LOADED, () => {
          loading = false;
          loadedAt = Date.now();
          tryShow();
        }),
        a.addAdEventListener(AdEventType.ERROR, () => {
          loading = false;
          loadedAt = 0;
        }),
        a.addAdEventListener(AdEventType.CLOSED, () => {
          ad = null;
          loadedAt = 0;
          showing = false;
        }),
      ];
      a.load();
    };

    const entry = () => {
      pendingSince = Date.now();
      load();
      tryShow();
    };

    // Soğuk açılış: onay → SDK → ilk giriş
    (async () => {
      const consent = await AdsConsent.gatherConsent().catch(() => AdsConsent.getConsentInfo().catch(() => null));
      if (cancelled || !consent?.canRequestAds) return;
      await mobileAds().initialize();
      if (cancelled) return;
      ready = true;
      entry();
    })().catch(() => {});

    // Başlatma animasyonu bitip ana sayfa görününce bekleyen reklam gösterilir
    const offHome = onHomeVisible((v) => {
      if (v) tryShow();
    });

    return () => {
      cancelled = true;
      offHome();
      unsubs.forEach((u) => u());
    };
  }, []);

  return null;
}
