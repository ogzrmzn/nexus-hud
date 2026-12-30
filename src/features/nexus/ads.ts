/**
 * Açılış reklamı (AdMob "Uygulama açılışı").
 *
 * Kural: uygulamaya her girişte reklam gösterilir — soğuk açılışta ve arka plandan her dönüşte.
 * Güvenlik istisnası: yalnızca ana sayfadayken gösterilir; sürüş ekranları (Windshield, kokpit)
 * açıkken asla reklam çıkmaz (sürüş sırasında dikkat dağıtmasın; Google'ın reklam kuralları da bunu ister).
 *
 * Reklam birimi kimliği AdMob'da NEXUS HUD için açılan uygulamadan gelir. Boş kaldıkça yayındaki
 * uygulamada reklam gösterilmez; geliştirme ve deneme APK'sında (EXPO_PUBLIC_TEST_ADS=1) her zaman
 * Google'ın deneme reklamı çıkar (kendi reklamına tıklamak AdMob hesabını kapattırabilir).
 * app.json'daki react-native-google-mobile-ads eklentisinde androidAppId de gerçek kimlikle değiştirilmelidir.
 */
export const ADMOB_APP_OPEN_UNIT = {
  android: '',
  ios: '',
};

/** Reklam bu sürede yüklenmezse o girişte gösterilmez (kullanıcıyı bekletmez) */
export const AD_LOAD_TIMEOUT_MS = 7000;
/** Bundan kısa arka plan (ör. izin penceresi, bildirim perdesi) "giriş" sayılmaz */
export const MIN_AWAY_MS = 2000;
/** Yüklenmiş açılış reklamı bu süreden sonra bayatlar (Google: 4 saat) */
export const AD_MAX_AGE_MS = 4 * 60 * 60 * 1000;

let homeVisible = false;
const listeners = new Set<(v: boolean) => void>();

/** Ana sayfa göründü / gizlendi (başlatma animasyonu bittikten sonra görünür sayılır) */
export function setHomeVisible(v: boolean) {
  if (homeVisible === v) return;
  homeVisible = v;
  listeners.forEach((l) => l(v));
}
export function isHomeVisible() {
  return homeVisible;
}
export function onHomeVisible(l: (v: boolean) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Arka plandan dönüş bir "giriş" mi? */
export function isNewEntry(awayMs: number): boolean {
  return awayMs >= MIN_AWAY_MS;
}

/** Şu an reklam gösterilebilir mi? (yalnızca ana sayfada, başka reklam açıkken değil) */
export function canShowAdNow(onHome: boolean, adShowing: boolean): boolean {
  return onHome && !adShowing;
}
