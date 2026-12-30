# NEXUS HUD – Google Play mağaza bilgileri

Bu klasördeki dosyalar Google Play Console → **Ana mağaza girişi** ve **Uygulama içeriği** bölümlerine girilir.

## Görseller

| Play Console alanı | Dosya | Ölçü |
|---|---|---|
| Uygulama simgesi | `uygulama-ikonu-512.png` | 512 × 512 PNG |
| Öne çıkan grafik | `tanitim-gorseli-1024x500.png` | 1024 × 500 PNG |
| Telefon ekran görüntüleri (en az 2, en fazla 8) | `ekran-1.png` … `ekran-8.png` | 1920 × 1080 (yatay) ve 1080 × 1920 (dikey) PNG |

Ekran sırası: 1 Hyperdrive · 2 Windshield HUD · 3 NEXUS Original · 4 Neon Highway · 5 Redline · 6 Nova Drive · 7 Kontrol paneli · 8 Ana sayfa.
Tablet ekran görüntüleri zorunlu değil.

## Uygulama adı (en fazla 30 karakter)

```
NEXUS HUD – Hız Göstergesi
```

## Kısa açıklama (en fazla 80 karakter)

```
Hızınızı ön cama yansıtın: GPS hız göstergesi, HUD ve 8 dijital kokpit teması.
```

## Tam açıklama (en fazla 4000 karakter)

```
NEXUS HUD, telefonunuzu aracınız için fütüristik bir hız göstergesine dönüştürür. Hızınız telefonun GPS'inden gerçek zamanlı ölçülür; isterseniz ön cama yansıtın, isterseniz telefon ekranında dijital kokpit olarak kullanın. Üyelik gerekmez, verileriniz telefonunuzda kalır.

🚘 WINDSHIELD HUD – ÖN CAMA YANSITMA
• Telefonu ekranı yukarı bakacak şekilde torpidoya yatırın; hızınız ön cama yansısın
• Ayna görüntü: camda düz okunur, ters okunuyorsa tek dokunuşla diğer kenarı seçin
• Büyük, kalın rakamlar ve sade gösterge: yolu bırakmadan bir bakışta okunur
• Gece göz almayan kısık renkler

🌌 8 DİJİTAL KOKPİT TEMASI
• NEXUS Original, Hyperdrive, Lightspeed, Nova Drive, Neon Highway, Quantum, Holosphere ve Redline
• Hızınıza göre akan ışık ve yol illüzyonları: yavaşta sakin, hızlandıkça canlanır
• Araç durunca animasyonlar da durur; pil ve ısınma için tasarlandı
• Tema rengi ve hız rakamı rengi seçimi, gösterge boyutu, km/sa veya mph

📊 YOLCULUK BİLGİLERİ
• Süre, mesafe, ortalama ve en yüksek hız
• Pusula ve yön
• Son yolculuğunuzun özeti ana sayfada (isterseniz silin ya da kapatın)
• Windshield ile kokpit temaları arasında geçince yolculuk kesintisiz sürer

🔔 HIZ SINIRI UYARISI
• Belirlediğiniz hızı aşınca gösterge kırmızıya döner
• Kısa, yumuşak bir uyarı sesi ve titreşim (ses kapatılabilir)

☀️ GÜNDÜZ / GECE
• Gündüz, gece ya da güneşin doğuş ve batışına göre otomatik ışık
• Ekran parlaklığı ayarı, ekranın sürüşte açık kalması
• Yatay ve dikey kullanım; seçilen yönde ekran kilitlenir

🎯 DÜRÜST HIZ
• GPS sinyali yoksa ya da yetersizse sahte değer yerine "--" gösterilir
• Hız, navigasyon uygulamalarında olduğu gibi yeni ölçümle anında değişir

🔒 GİZLİLİK
• Üyelik yok; hız, konum ve yolculuk bilgileriniz yalnızca telefonunuzda işlenir
• Konum yalnızca uygulama açıkken kullanılır, arka planda alınmaz

💚 ÜCRETSİZ
• NEXUS HUD ücretsizdir ve reklamla desteklenir
• Reklam yalnızca uygulamayı açarken ana sayfada gösterilir; sürüş ekranlarında asla reklam yoktur
• Uygulama içi satın alma ya da abonelik yok

⚠️ NEXUS HUD yardımcı bir göstergedir; aracınızın resmî hız göstergesinin yerini tutmaz. Uygulamayı yalnızca araç dururken ayarlayın ve trafik kurallarına uyun.

Hava verisi (isteğe bağlı): MET Norway (CC BY 4.0)
```

## Diğer alanlar

- **Kategori:** Otomobil ve Araçlar (Auto & Vehicles)
- **Etiketler (öneri):** Hız göstergesi, HUD, GPS
- **Gizlilik politikası adresi:** `https://nexus-hud.expo.app/gizlilik.html`
- **İletişim e-postası:** Play Console'da geliştirici e-postanızı girin (zorunlu).
- **Reklam içeriyor mu:** Evet (Google AdMob, yalnızca açılışta)
- **Uygulama içi satın alma:** Yok
- **Paket adı:** `com.nexushud.app`

## Veri güvenliği formu (Data safety) – önerilen cevaplar

Uygulama kodu incelenerek hazırlandı.

- **Uygulama veri topluyor ya da paylaşıyor mu?** Evet (reklam SDK'sı ve isteğe bağlı hava durumu nedeniyle).
- **Kesin konum:** Hız ölçümü için GPS kullanılır ama cihazdan çıkmaz. Google'ın tanımında "toplama" sayılmaz; işaretlemeyin.
- **Yaklaşık konum:** Hava durumu açılırsa yaklaşık koordinat (~1 km) **MET Norway**'e gönderilir. "Yaklaşık konum – toplanıyor **ve paylaşılıyor** – uygulama işlevi – isteğe bağlı (kullanıcı seçebilir) – geçici olarak işlenir" olarak işaretleyin. AdMob da IP adresinden yaklaşık konum çıkarabilir: aynı maddeye "Reklam veya pazarlama" amacını ekleyin.
- **Cihaz veya diğer kimlikler (reklam kimliği) – Google AdMob:** "Toplanıyor ve paylaşılıyor – reklam veya pazarlama, analiz, dolandırıcılık önleme, güvenlik ve uygunluk" olarak işaretleyin.
- **Uygulama etkinliği (uygulama etkileşimleri) ve Uygulama bilgileri ve performans (kilitlenme günlükleri, teşhis):** AdMob toplar; "Toplanıyor ve paylaşılıyor – reklam veya pazarlama, analiz" olarak işaretleyin. Google'ın AdMob için yayımladığı "Data safety" rehberindeki maddelerle karşılaştırın.
- **Veriler aktarım sırasında şifreleniyor mu:** Evet (HTTPS).
- **Kullanıcı verilerin silinmesini isteyebilir mi:** Evet; son yolculuk özeti uygulama içinden silinir, uygulama kaldırılınca hepsi silinir.

## Diğer "Uygulama içeriği" formları

- **Uygulama erişimi:** "Tüm işlevler özel erişim olmadan kullanılabilir" (giriş, şifre yok).
- **Reklamlar:** Evet, uygulamam reklam içeriyor.
- **İçerik derecelendirmesi:** Kategori "Yardımcı Program, Verimlilik, İletişim veya Diğer". Şiddet, kumar, kullanıcılar arası iletişim, kullanıcı içeriği yok. Konum başkalarıyla paylaşılmıyor. Beklenen sonuç: **3+ / Herkes**.
- **Hedef kitle ve içerik:** **18 ve üzeri** (sürücüler için bir uygulama; çocuklara yönelik değil, aile politikası kapsamına girmez).
- **Haber uygulaması:** Hayır. **COVID-19 izleme:** Hayır. **Devlet uygulaması:** Hayır. **Finansal özellikler:** Yok. **Sağlık:** Yok.
- **Reklam kimliği (Advertising ID) beyanı:** Evet, reklam kimliği kullanılıyor → amaç: **Reklam veya pazarlama**.
- **Konum izni:** Yalnızca uygulama açıkken (ön plan). Arka plan konum izni istenmez, bu yüzden ayrı bir konum beyanı formu gerekmez.

## Uygulama izinleri (incelemede sorulursa)

- **Konum (kesin ve yaklaşık):** GPS ile hız, mesafe ve yön ölçümü; isteğe bağlı hava durumu
- **İnternet:** Reklam ve isteğe bağlı hava durumu
- **Titreşim:** Hız sınırı uyarısı
- Kamera, mikrofon, rehber, dosya erişimi istenmez (gereksiz izinler derlemede engellendi).

## Yayından önce bilinmesi gerekenler

1. **Google Play APK değil AAB ister.** Mağaza için `production` profilinde AAB derlemesi yapılır (`eas build -p android --profile production`).
2. **Kapalı test:** Yeni kişisel geliştirici hesaplarında üretime çıkmadan önce **en az 12 test kullanıcısıyla 14 gün kapalı test** gerekir. Aracım ile aynı test grubu kullanılabilir.
3. **AdMob:** AdMob'da NEXUS HUD için ayrı uygulama ve "Uygulama açılışı" reklam birimi açılmalı. Kimlikler `app.json` (`androidAppId`) ve `src/features/nexus/ads.ts` (`ADMOB_APP_OPEN_UNIT.android`) içine yazılır. Android gerçek kimlikleri yazıldı (uygulama `~1873069309`, açılış birimi `/7302178313`). iOS için henüz yok.
4. **Test kullanıcılarına:** Reklamlara tıklamamalarını söyleyin (sahte tıklama AdMob hesabını kapattırabilir).
