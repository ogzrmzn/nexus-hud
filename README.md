# NEXUS HUD

Yeni nesil dijital kokpit: telefonu ön cama yansıtan **Windshield HUD** ve telefon ekranında çalışan
**8 dijital kokpit teması**. Hız telefonun GPS'inden gerçek zamanlı ölçülür.

- **Web:** https://nexus-hud.expo.app (ana ekrana eklenebilir, internetsiz de açılır)
- **Android:** EAS ile derlenen APK (aşağıda)

## Özellikler

- Tek sayfa ana ekran: **Devam et** (son tema), **son yolculuk özeti**, canlı önizlemeli 9 tema
- Temalar: Windshield HUD, NEXUS Original, Hyperdrive, Lightspeed, Nova Drive, Neon Highway, Quantum, Holosphere, Redline
- Hıza göre akan illüzyonlar (grafik işlemcide; JavaScript'i meşgul etmez)
- Kontrol paneli (Sürüş / Görünüm / Sistem): cama yansıt, ekran yönü kilidi, hız uyarısı + ses,
  parlaklık, ışık (gündüz / gece / güneşe göre), hız ve tema rengi, gösterge boyutu, bilgiler, birim
- Windshield ↔ kokpit geçişinde yolculuk sürer; hız sınırı rozeti; yolculuk özeti cihazda saklanır
- Dürüst hız: GPS yoksa ya da doğruluk yetersizse `--`; demo verisi açıkça etiketlenir

Tasarım ve mimari: [`docs/NEXUS_TASARIM.md`](docs/NEXUS_TASARIM.md)

![Temalar](docs/ekranlar/temalar-yatay.png)

![Ana sayfa ve kontrol paneli](docs/ekranlar/ana-sayfa-ve-panel.png)

## Geliştirme

```bash
npm install
npx expo start                     # geliştirme sunucusu
npm test && npx tsc --noEmit && npx expo lint
```

## Yayınlama

Sürüm etiketi `src/features/nexus/version.ts` içindedir; her yayında artırın ve `public/sw.js`
içindeki `CACHE` adını da değiştirin (eski önbellek temizlensin).

```bash
# Web (EAS Hosting)
npx expo export --platform web && npx eas-cli@latest deploy --prod

# Android APK (preview profili)
npx eas-cli@latest build -p android --profile preview

# Kurulu uygulamaya kablosuz güncelleme (yalnızca JavaScript değişikliklerinde; yeni yerel modül
# eklendiyse yeni APK gerekir)
npx eas-cli@latest update --channel preview --message "açıklama"
```
