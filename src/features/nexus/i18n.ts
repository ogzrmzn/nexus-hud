/**
 * İki dil: Türkçe ve İngilizce. Metinler kullanıldığı yerde çift olarak yazılır: t('Türkçe', 'English').
 * Dil ayarı 'oto' ise telefonun dili Türkçeyse Türkçe, değilse İngilizce kullanılır.
 * Etkin dil NexusProvider tarafından ayar değişince (çizimden önce) güncellenir.
 */
export type Lang = 'tr' | 'en';
export type LangSetting = 'oto' | Lang;

/** Telefonun / tarayıcının dili */
export function deviceLang(): Lang {
  let loc = '';
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.language === 'string') loc = navigator.language;
  } catch {}
  if (!loc) {
    try {
      loc = Intl.DateTimeFormat().resolvedOptions().locale ?? '';
    } catch {}
  }
  return loc.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export function resolveLang(s: LangSetting | undefined): Lang {
  return s === 'tr' || s === 'en' ? s : deviceLang();
}

let current: Lang = deviceLang();

export function setLang(l: Lang) {
  current = l;
}

export function getLang(): Lang {
  return current;
}

/** Etkin dildeki metin */
export function t(tr: string, en: string): string {
  return current === 'en' ? en : tr;
}
