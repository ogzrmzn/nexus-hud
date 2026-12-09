# NEXUS HUD — Tasarım ve Mimari

Bu belge ürünün bugünkü hâlini (SÜRÜM 23) ve bu hâle getiren kararları özetler. İlk bölüm, prototipten
önce yapılan konsept tartışmasıdır; sonraki bölümler kullanıcı geri bildirimleriyle şekillenen güncel ürünü anlatır.

## 1. Başlangıçtaki konsept tartışması (özet)

Üç konsept 7 ölçütle puanlandı; tartışmaya bağımsız bir yapay zekâ ajanı da eleştirmen olarak katıldı.

| | A — Orbital Lattice | B — Vector Blade | C — Monolith Prism |
|---|---|---|---|
| Fikir | Eş merkezli segmentli halkalar | Yatay hız bıçağı, yan veri rayı | Altıgen prizma, ışık parçaları, yön şeridi |
| Sonuç | Elendi: bilindik, pahalı, camda kaybolur | Okunaklı ve ucuz | Karakterli ama ağır |

Seçilen yön **"Prism Blade" (B + C)** oldu: sayı ortada ve sabit, hız bir bıçak/halka ile dolar, cam modu
ayrı ve sade bir dil kullanır. Bu yön bugün **NEXUS Original** temasıdır.

## 2. Ürün: tek sayfada 9 tema

Ana sayfa karmaşık bir menü değil; en üstte **Devam et** (son kullanılan tema, tek dokunuş), altında
**son yolculuk özeti**, ardından tüm temalar canlı önizlemeyle. Karta dokununca o tema açılır.

| Tema | Kategori | Gösterge | İllüzyon |
|---|---|---|---|
| Windshield HUD | Cam yansıması | Kalın, tek renk rakam + ortadan iki yana dolan çubuk | Yok (camda çift görüntü ve göz yorgunluğu yapmasın) |
| NEXUS Original | Dijital kokpit | 24 segmentli prizma bıçak, holografik köprü | Yok (yalnızca hızla dolar) |
| Hyperdrive | Dijital kokpit | Warp şeritleri, eğik hız bandı, eğik rakam | Kaybolma noktasından size doğru akan ışıklar (hızla hızlanır) |
| Lightspeed | Dijital kokpit | 300° ışık yayı | Merkezden dışa akan yıldızlar (hızla hızlanır) |
| Nova Drive | Dijital kokpit | İki yanda ışık parantezi | Aurora dalgaları (sabit, çok yavaş; hız yalnızca genliği büyütür) |
| Neon Highway | Dijital kokpit | Perspektifli yol, dolan yol kenarları, büyük eğik rakam | Size doğru akan yol çizgileri ve şerit |
| Quantum | Dijital kokpit | 270° yörünge yayı ve parçacık | Yavaşça dönen holografik yörünge |
| Holosphere | Dijital kokpit | Sade hologram küre, dolan ekvator halkası | Yavaşça dönen boylamlar |
| Redline | Dijital kokpit | Kokpit kabuğu içinde üç sıralı LED kemer (uçta beyaz LED, kırmızı bölgede uzayan dış sıra), eğik rakam | Kırmızı ufuk zemininde size doğru akan çizgiler |

- **Tek ana renk:** İlk açılışta tüm temalar (kimliği kırmızı olan Redline dışında) uygulamanın elektrik mavisiyle gelir; temalar şekil, akış ve
  ikincil ışıklarla ayrışır. Panelden *Tema rengi* ve ayrıca yalnızca rakam için *Hız rengi* seçilebilir.
- **Ortak yerleşim (kokpit):** Hız ortada ve olabildiğince büyük; süre + mesafe solda, ortalama + maksimum
  hız ve pusula sağda. Sütunlar eşit genişlikte (gösterge hep tam ortada); bilgi kapatılınca sütun kalkar.
- **Hız sınırı rozeti:** Hız uyarısı açıksa göstergenin köşesinde sınır levhası; aşılınca kırmızıya döner.

## 3. Kontrol paneli

Sürüş ekranlarında sağ üstteki **PANEL** düğmesi yarı saydam bir panel açar (arkadaki değişiklik anında
görünür). Ana sayfadaki ⚙ aynı içeriği tam sayfa açar. İçerik üç sekmede:

- **Sürüş:** Tema · Animasyon · Cama yansıt · Ekran yönü (seçilen yönde kilitli) · Hız uyarısı + sesli
  uyarı · Parlaklık
- **Görünüm:** Işık (Gündüz / Gece / Güneşe göre) · Hız rengi · Tema rengi · Gösterge boyutu ·
  Gösterilecek bilgiler · Birim
- **Sistem:** Ekran açık kalsın · Demo verisi · Yardım · Hakkında (sürüm, gizlilik) · Varsayılanlar

Her sekme kaydırma yerini hatırlar.

## 4. Hız ve mesafe: dürüst ve donmayan

- **Cihaz hızı** (GPS Doppler) varsa doğrudan gösterilir; navigasyon uygulamaları gibi yeni ölçümle
  anında değişir (sayarak yükselmez).
- Cihaz hız vermezse hız **son 3–6 saniyelik konum penceresinden** hesaplanır (doğruluk kötüleştikçe
  pencere uzar). Konum gürültüsü içindeki hareket "duruyor" sayılır; 300 km/sa üstü sıçramalar yok sayılır.
- **Mesafe**, cihaz hızı varsa hız × süre ile toplanır (odometre gibi); bu yüzden konum doğruluğu
  kötüleşince donmaz. Aynı ya da eski zaman damgalı ölçümler yok sayılır.
- Hız yerine `--`: konum yoksa, 10 sn veri gelmezse ya da doğruluk 65 m'den (cihaz hızıyla 150 m'den)
  kötüyse. Son değer dondurulmaz. Maksimum hız iki ardışık ölçümle doğrulanır. Demo verisi her ekranda
  açıkça etiketlenir.

## 5. Performans mimarisi

Donma ve takılmaların kökü, tarayıcıda her şeyin tek iş parçacığında koşmasıydı. Çözüm:

- **İllüzyonlar grafik işlemcide:** Tüm sürekli animasyonlar `LoopLayer` (`src/components/nexus/Loop.tsx`)
  ile anahtar kare olarak tanımlanır. Web'de Web Animations API ile yalnızca *transform/opacity* oynatılır;
  tarayıcı bunları grafik işlemcide çizer, JavaScript her karede hiç çalışmaz. Hız değişince animasyon
  hızı evresi bozulmadan değişir. Telefon uygulamasında aynı kareler Reanimated ile UI iş parçacığında oynar.
  Ölçüm (4× yavaş işlemci, sürüş): işlemci meşguliyeti %20 → %7–10; animasyonlar 20 fps yerine akıcı.
- **Tek GPS, tek yolculuk:** `NexusGpsProvider` tüm sürüş ekranlarına tek bağlantı sağlar; Windshield ↔
  kokpit geçişinde yolculuk sıfırlanmaz. Hiçbir sürüş ekranı açık değilse GPS birkaç saniye sonra kapanır;
  10 dakikadan uzun aradan sonra yeni yolculuk başlar.
- **Saniyelik yeniden çizim yok:** Saat ve süre kendi küçük bileşenlerinde güncellenir; ekranın geri
  kalanı yalnızca GPS verisi gelince yenilenir. Ana sayfa arkada kalınca önizlemeler durur.

## 6. Güvenilirlik

- **Ekran açık kalsın (web):** Tarayıcı, sayfa gizlenince kilidi bırakır; sayfa her görünür olduğunda
  kilit yeniden alınır (aksi hâlde başka uygulamadan dönünce ekran kararıyordu).
- **İnternetsiz çalışma (web):** Service worker (`public/sw.js`) uygulamayı önbelleğe alır; tünelde ya da
  çekmeyen bölgede açılır. Sayfa önce ağdan (güncel sürüm), ağ yoksa kayıtlı kopyadan gelir.
- **Ekran yönü:** Seçilen yönün o anki tek tarafına kilitlenir (virajda 180° dönmez).

## 7. Cam modu kuralları

Saf siyah zemin; gündüz beyaz rakam ve parlak turkuaz, gece aynı beyaz rakam (parlaklık kısılır, renk
griye dönmez). Kalın çizgiler, glow yok, sürekli animasyon yok. Hız çubuğu ortadan iki yana dolar
(ayna görüntüde simetrik). İlk kullanımda kısa bir yansıtma ipucu gösterilir.

## 8. Tipografi

Rakamlar 10×16'lık ızgarada çizilmiş, köşeleri pahlı vektör yollardır (`NxNumber.tsx`); sıfırın içinde
çizgi vardır, aynalandığında da 8'den ayrılır. Temalar aynı iskeletten farklı karakter üretir (prizma,
segment, ince, mono, eğik).
