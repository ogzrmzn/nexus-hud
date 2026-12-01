import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/** Güncelleme açılıştan sonra bu süre içinde inerse hemen uygulanır; daha geç inerse sonraki açılışta */
const APPLY_NOW_MS = 8000;

/**
 * Telefon uygulamasında kablosuz güncelleme (EAS Update): açılışta yeni sürüm var mı bakılır ve indirilir.
 * Kullanıcı henüz sürüşe başlamamışken (ilk saniyeler) hemen uygulanır; sürüşü bölmemek için daha geç
 * inen güncelleme bir sonraki açılışta devreye girer. Web'de gerekmez (her açılış zaten günceldir).
 */
export function useAppUpdates() {
  useEffect(() => {
    if (Platform.OS === 'web' || __DEV__ || !Updates.isEnabled) return;
    const t0 = Date.now();
    let alive = true;
    (async () => {
      try {
        const check = await Updates.checkForUpdateAsync();
        if (!check.isAvailable || !alive) return;
        const res = await Updates.fetchUpdateAsync();
        if (res.isNew && alive && Date.now() - t0 < APPLY_NOW_MS) await Updates.reloadAsync();
      } catch {
        // ağ yoksa ya da sunucuya ulaşılamazsa mevcut sürümle devam
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
}
