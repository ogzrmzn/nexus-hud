/** Ekranda görünen sürüm etiketi: hangi sürümün açık olduğunu doğrulamak için (ana sayfa altı, Sistem sekmesi) */
export const APP_BUILD = 'SÜRÜM 32 · 31.12';

/** Sürüm etiketi etkin dilde */
export const appBuildLabel = (en: boolean) => (en ? APP_BUILD.replace('SÜRÜM', 'BUILD') : APP_BUILD);
