import { canShowAdNow, isHomeVisible, onHomeVisible, setHomeVisible } from '@/features/nexus/ads';

describe('açılış reklamı', () => {
  it('yalnızca ana sayfadayken gösterilir; sürüş ekranında asla', () => {
    expect(canShowAdNow(true, false)).toBe(true);
    expect(canShowAdNow(false, false)).toBe(false);
  });
  it('bir reklam açıkken ikincisi gösterilmez', () => {
    expect(canShowAdNow(true, true)).toBe(false);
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
