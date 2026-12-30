import { canShowAdNow, isHomeVisible, isNewEntry, MIN_AWAY_MS, onHomeVisible, setHomeVisible } from '@/features/nexus/ads';

describe('açılış reklamı', () => {
  it('yalnızca ana sayfadayken gösterilir; sürüş ekranında asla', () => {
    expect(canShowAdNow(true, false)).toBe(true);
    expect(canShowAdNow(false, false)).toBe(false);
  });
  it('bir reklam açıkken ikincisi gösterilmez', () => {
    expect(canShowAdNow(true, true)).toBe(false);
  });
  it('arka plandan her dönüş yeni giriştir; çok kısa kesintiler sayılmaz', () => {
    expect(isNewEntry(MIN_AWAY_MS)).toBe(true);
    expect(isNewEntry(60000)).toBe(true);
    expect(isNewEntry(500)).toBe(false);
  });
  it('ana sayfa görünürlüğü bildirilir', () => {
    const seen: boolean[] = [];
    const off = onHomeVisible((v) => seen.push(v));
    setHomeVisible(true);
    setHomeVisible(true);
    setHomeVisible(false);
    off();
    expect(seen).toEqual([true, false]);
    expect(isHomeVisible()).toBe(false);
  });
});
