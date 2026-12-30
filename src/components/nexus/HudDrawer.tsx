import { router } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { unitLabel } from '@/features/nexus/format';
import { ALERT_MAX, ALERT_STEP, DEFAULT_NEXUS, THEME_IDS, type DayNight, type Orientation, type WidgetKey } from '@/features/nexus/settings';
import { ACCENTS, alpha, SPEED_COLORS, THEMES, type NexusPalette } from '@/features/nexus/themes';
import { isFullscreen, lockOrientationWeb, toggleFullscreen } from '@/features/nexus/useHudSystem';
import { hhmm } from '@/features/nexus/sun';
import { useNexus } from '@/features/nexus/useNexus';
import { clearLastTrip } from '@/features/nexus/lastTrip';
import { playAlertSound } from '@/features/nexus/useSpeedAlert';
import { APP_BUILD } from '@/features/nexus/version';
import { HudButton, NxIcon, NxLabel, NxSwitch, OptionCards, Segmented, Stepper } from './primitives';

const BRIGHT_STEPS = [0.1, 0.25, 0.5, 0.75, 1];

export type PanelTab = 'surus' | 'gorunum' | 'sistem';

/** Son açık sekme ve her sekmenin kaydırma yeri (uygulama açık kaldıkça hatırlanır) */
let lastTab: PanelTab = 'surus';
const lastScroll: Record<PanelTab, number> = { surus: 0, gorunum: 0, sistem: 0 };

const TABS: { id: PanelTab; label: string; icon: string }[] = [
  { id: 'surus', label: 'SÜRÜŞ', icon: 'steering' },
  { id: 'gorunum', label: 'GÖRÜNÜM', icon: 'palette-outline' },
  { id: 'sistem', label: 'SİSTEM', icon: 'cog-outline' },
];

/** Panel ve Ayarlar sayfası için sekme çubuğu */
export function PanelTabs({ tab, onChange, pal }: { tab: PanelTab; onChange: (t: PanelTab) => void; pal: NexusPalette }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {TABS.map((t) => {
        const on = t.id === tab;
        return (
          <Pressable
            key={t.id}
            onPress={() => onChange(t.id)}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t.label}
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 10,
              borderRadius: 6,
              borderWidth: 1,
              borderColor: on ? pal.primary : alpha(pal.primary, 0.2),
              backgroundColor: on ? alpha(pal.primary, 0.2) : pal.glass,
            }}
          >
            <NxIcon name={t.icon} size={15} color={on ? pal.primary : pal.dim} />
            <NxLabel color={on ? pal.primary : pal.text} size={9.5} spacing={1.2}>
              {t.label}
            </NxLabel>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Sekme durumunu (ve uygulama açık kaldıkça son sekmeyi) tutar */
export function usePanelTab(): [PanelTab, (t: PanelTab) => void] {
  const [tab, setTab] = useState<PanelTab>(lastTab);
  const set = (t: PanelTab) => {
    lastTab = t;
    setTab(t);
  };
  return [tab, set];
}

const WIDGETS: [WidgetKey, string][] = [
  ['clock', 'Saat'],
  ['tripTime', 'Yolculuk süresi'],
  ['distance', 'Kat edilen mesafe'],
  ['avg', 'Ortalama hız (kokpit)'],
  ['max', 'Maksimum hız (kokpit)'],
  ['compass', 'Pusula / yön (kokpit)'],
  ['gps', 'GPS sinyali'],
  ['weather', 'Hava durumu (kokpit, internet)'],
];

/**
 * Web'de tarayıcı ekran parlaklığını değiştiremez: seçilen parlaklık, ekranın üstüne binen siyah bir
 * katmanla (yazılımsal karartma) uygulanır. Telefon uygulamasında gerçek parlaklık kullanılır.
 */
export function DimOverlay({ brightness }: { brightness: number | null }) {
  if (Platform.OS !== 'web' || brightness == null || brightness >= 1) return null;
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: (1 - brightness) * 0.85 }]} />;
}

function Section({ title, hint, children, pal }: { title: string; hint?: string; children: ReactNode; pal: NexusPalette }) {
  return (
    <View style={{ marginTop: 20, gap: 8 }}>
      <NxLabel color={pal.primary} size={10} spacing={2.5}>
        {title}
      </NxLabel>
      {children}
      {hint ? (
        <NxLabel color={pal.dim} size={9.5} spacing={0.3} numberOfLines={0} style={{ textTransform: 'none' }}>
          {hint}
        </NxLabel>
      ) : null}
    </View>
  );
}

function SwitchRow({ label, hint, value, onChange, pal }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; pal: NexusPalette }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 4 }}>
      <View style={{ flex: 1 }}>
        <NxLabel color={pal.text} size={11} spacing={0.8} style={{ textTransform: 'none' }} numberOfLines={2}>
          {label}
        </NxLabel>
        {hint ? (
          <NxLabel color={pal.dim} size={9} spacing={0.3} style={{ textTransform: 'none', marginTop: 2 }} numberOfLines={0}>
            {hint}
          </NxLabel>
        ) : null}
      </View>
      <NxSwitch pal={pal} value={value} onChange={onChange} />
    </View>
  );
}

/**
 * Tüm ayarlar tek yerde: sağdan açılan panel ve Ayarlar sayfası aynı içeriği kullanır.
 * mode: hangi HUD ekranından açıldığı (tema seçimi o ekrana geçiş yapar); yoksa Ayarlar sayfası.
 */
export function ControlContent({ mode, tab, onNavigate }: { mode?: 'cam' | 'kokpit'; tab: PanelTab; onNavigate?: () => void }) {
  const { nx, upal: pal, update } = useNexus();
  const web = Platform.OS === 'web';
  const alertTxt = nx.speedAlert === 0 ? 'KAPALI' : `${nx.speedAlert} ${unitLabel(nx.unit)}`;
  const bIdx = nx.brightness == null ? -1 : BRIGHT_STEPS.findIndex((v) => Math.abs(v - nx.brightness!) < 0.01);
  const stepBright = (d: number) => {
    // -1 = sistem parlaklığı; ardından %10 … %100
    const cur = bIdx < 0 && nx.brightness != null ? BRIGHT_STEPS.length - 1 : bIdx;
    const i = Math.min(BRIGHT_STEPS.length - 1, Math.max(-1, cur + d));
    update({ brightness: i < 0 ? null : BRIGHT_STEPS[i] });
  };
  const brightTxt = nx.brightness == null ? (web ? 'KARARTMA YOK' : 'SİSTEM') : `%${Math.round(nx.brightness * 100)}`;
  const orientRow = (label: string, value: Orientation, set: (o: Orientation) => void) => (
    <View style={{ gap: 6 }}>
      {label ? (
        <NxLabel color={pal.dim} size={9} spacing={1.5}>
          {label}
        </NxLabel>
      ) : null}
      <OptionCards<Orientation>
        pal={pal}
        value={value}
        onChange={set}
        options={[
          { value: 'yatay', label: 'YATAY', icon: 'phone-rotate-landscape' },
          { value: 'dikey', label: 'DİKEY', icon: 'phone-rotate-portrait' },
        ]}
      />
    </View>
  );

  const mirrorRow = (label: string, value: 'normal' | 'ust' | 'alt', set: (v: 'normal' | 'ust' | 'alt') => void) => (
    <View style={{ gap: 6 }}>
      {label ? (
        <NxLabel color={pal.dim} size={9} spacing={1.5}>
          {label}
        </NxLabel>
      ) : null}
      <Segmented
        pal={pal}
        value={value}
        onChange={set}
        options={[
          { value: 'normal', label: 'NORMAL' },
          { value: 'ust', label: 'ÜST KENAR CAMA' },
          { value: 'alt', label: 'ALT KENAR CAMA' },
        ]}
      />
    </View>
  );

  if (tab === 'gorunum') return <AppearanceSection />;
  if (tab === 'sistem') return <SystemSection />;

  return (
    <>
      <Section title="TEMA" hint={mode ? 'Temaya dokunun; ekran hemen o temaya geçer.' : 'Temaya dokunun; o tema açılır.'} pal={pal}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(['windshield', ...THEME_IDS] as const).map((id) => {
            const isCam = id === 'windshield';
            const name = isCam ? 'WINDSHIELD HUD' : THEMES[id].name.toUpperCase();
            const view = mode ?? nx.lastView;
            const on = isCam ? view === 'cam' : view === 'kokpit' && id === nx.theme;
            const c = isCam ? '#5CF4FF' : THEMES[id].night.primary;
            return (
              <Pressable
                key={id}
                onPress={() => {
                  // Seçilen tema hemen açılır: panelden ekran değişir, Ayarlar sayfasından tema ekranına geçilir
                  if (isCam) {
                    update({ lastView: 'cam' });
                    if (mode !== 'cam') {
                      onNavigate?.();
                      router.replace('/cam');
                    }
                    return;
                  }
                  update({ theme: id, lastView: 'kokpit' });
                  if (mode !== 'kokpit') {
                    onNavigate?.();
                    router.replace('/kokpit');
                  }
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{
                  flexBasis: '47%',
                  flexGrow: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingVertical: 11,
                  paddingHorizontal: 10,
                  borderRadius: 4,
                  borderWidth: 1,
                  borderColor: on ? c : alpha(pal.primary, 0.2),
                  backgroundColor: on ? alpha(c, 0.2) : pal.glass,
                }}
              >
                <View style={{ width: 10, height: 10, backgroundColor: c, transform: [{ rotate: '45deg' }] }} />
                <View style={{ flex: 1 }}>
                  <NxLabel color={on ? c : pal.text} size={9.5} spacing={1} style={{ textTransform: 'none' }}>
                    {name}
                  </NxLabel>
                  <NxLabel color={pal.dim} size={7.5} spacing={1}>
                    {isCam ? 'CAM YANSIMASI' : 'DİJİTAL KOKPİT'}
                  </NxLabel>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Section title="ANİMASYON" hint="Kapalıyken akan ve dönen illüzyonlar durur (pil tasarrufu); hız göstergesi çalışmaya devam eder." pal={pal}>
        <Segmented
          pal={pal}
          value={nx.motion}
          onChange={(v) => update({ motion: v })}
          options={[
            { value: 'tam', label: 'AÇIK' },
            { value: 'az', label: 'KAPALI' },
          ]}
        />
      </Section>

      <Section
        title="CAMA YANSIT"
        hint="Telefonu cama yakın yatırın. Camdaki yazı düz okunmuyorsa diğer kenar seçeneğini deneyin."
        pal={pal}
      >
        {mode === 'cam' || !mode
          ? mirrorRow(mode ? '' : 'WINDSHIELD HUD', nx.mirror ? nx.mirrorAxis : 'normal', (v) => update(v === 'normal' ? { mirror: false } : { mirror: true, mirrorAxis: v }))
          : null}
        {mode === 'kokpit' || !mode
          ? mirrorRow(mode ? '' : 'DİJİTAL KOKPİT', nx.cockpitMirror ? nx.mirrorAxis : 'normal', (v) =>
              update(v === 'normal' ? { cockpitMirror: false } : { cockpitMirror: true, mirrorAxis: v }),
            )
          : null}
      </Section>

      <Section
        title="EKRAN YÖNÜ"
        hint={web ? 'Yönü seçince ekran tam ekrana geçer ve o yönde kilitlenir; virajda dönmez. (Tarayıcılar kilide yalnızca tam ekranda izin verir.)' : 'Seçtiğiniz yönde ekran kilitlenir; virajda ve yokuşta dönmez.'}
        pal={pal}
      >
        {mode === 'cam' || !mode ? orientRow(mode ? '' : 'WINDSHIELD HUD', nx.camOrientation, (o) => {
              update({ camOrientation: o });
              if (mode) lockOrientationWeb(o);
            }) : null}
        {mode === 'kokpit' || !mode ? orientRow(mode ? '' : 'DİJİTAL KOKPİT', nx.cockpitOrientation, (o) => {
              update({ cockpitOrientation: o });
              if (mode) lockOrientationWeb(o);
            }) : null}
      </Section>

      <Section title="HIZ UYARISI" hint="Bu hızı geçince rakamlar kırmızı olur, ekranda sınır rozeti yanar ve telefon titrer." pal={pal}>
        <Stepper
          pal={pal}
          value={alertTxt}
          minusDisabled={nx.speedAlert <= 0}
          plusDisabled={nx.speedAlert >= ALERT_MAX}
          onMinus={() => update({ speedAlert: Math.max(0, nx.speedAlert - ALERT_STEP) })}
          onPlus={() => update({ speedAlert: Math.min(ALERT_MAX, nx.speedAlert + ALERT_STEP) })}
        />
        <SwitchRow
          label="Sesli uyarı"
          hint="Sınır aşıldığı anda kısa bir ses çalar (müzik kısa süre kısılır)"
          pal={pal}
          value={nx.alertSound}
          onChange={(v) => {
            update({ alertSound: v });
            if (v) playAlertSound();
          }}
        />
      </Section>

      <Section
        title="PARLAKLIK"
        hint={
          web
            ? 'Tarayıcı ekran parlaklığını değiştiremez; HUD ekranı seçtiğiniz oranda karartılır. Gece camdaki parlamayı azaltır.'
            : 'HUD ekranındayken uygulanır; çıkınca sistem parlaklığına döner.'
        }
        pal={pal}
      >
        <Stepper
          pal={pal}
          value={brightTxt}
          minusDisabled={nx.brightness == null}
          plusDisabled={nx.brightness != null && nx.brightness >= 1}
          onMinus={() => stepBright(-1)}
          onPlus={() => stepBright(1)}
        />
      </Section>

    </>
  );
}

/** GÖRÜNÜM sekmesi: ışık, renkler, gösterge boyutu, bilgiler, birim */
function AppearanceSection() {
  const { nx, upal: pal, light, sun, update } = useNexus();
  const now = light >= 0.999 ? 'şu an gündüz' : light <= 0.001 ? 'şu an gece' : 'şu an geçişte';
  const lightHint =
    nx.dayNight === 'gunduz'
      ? 'Parlak, yüksek kontrastlı renkler; gündüz güneşinde okunaklı.'
      : nx.dayNight === 'gece'
        ? 'Koyu zemin, canlı ama göz almayan renkler; parlaklık hafifçe kısılır.'
        : sun?.polar
          ? `Konumunuzda güneş bugün ${sun.polar === 'day' ? 'batmıyor' : 'doğmuyor'} · ${now}.`
          : sun
            ? `Gün doğumu ${hhmm(sun.sunrise)} · gün batımı ${hhmm(sun.sunset)} (konumunuza göre, internetsiz hesaplanır). Geçişte renkler ve parlaklık yavaşça değişir · ${now}.`
            : `Konum henüz bilinmiyor; bir sürüş ekranında GPS bağlanınca güneş saatleri hesaplanır. Şimdilik 07:00 / 19:00 · ${now}.`;
  return (
    <>
      <Section title="IŞIK" hint={lightHint} pal={pal}>
        <OptionCards<DayNight>
          pal={pal}
          value={nx.dayNight}
          onChange={(v) => update({ dayNight: v })}
          options={[
            { value: 'gunduz', label: 'GÜNDÜZ', icon: 'white-balance-sunny' },
            { value: 'gece', label: 'GECE', icon: 'weather-night' },
            { value: 'oto', label: 'GÜNEŞE GÖRE', icon: 'theme-light-dark' },
          ]}
        />
      </Section>

      <Section title="HIZ RENGİ" hint="Yalnızca hız rakamının rengi; temanın halka, çizgi ve akış renkleri ayrı kalır." pal={pal}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {SPEED_COLORS.map((c) => {
            const on = nx.speedColor === c.color;
            const sw = c.color ?? THEMES[nx.theme].night.primary;
            return (
              <Pressable
                key={c.name}
                onPress={() => update({ speedColor: c.color })}
                accessibilityRole="button"
                accessibilityLabel={`Hız rengi ${c.name}`}
                accessibilityState={{ selected: on }}
                style={{ alignItems: 'center', gap: 4, width: 46 }}
              >
                <View
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 6,
                    backgroundColor: '#05070C',
                    borderWidth: on ? 2 : 1,
                    borderColor: on ? pal.text : alpha(pal.primary, 0.3),
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <NxLabel color={sw} size={15} spacing={0} weight="800">
                    88
                  </NxLabel>
                </View>
                <NxLabel color={on ? pal.text : pal.dim} size={7.5} spacing={0.3}>
                  {c.name}
                </NxLabel>
              </Pressable>
            );
          })}
        </View>
      </Section>

      <Section title="TEMA RENGİ" hint="Halka, çizgi ve akışların ana rengi." pal={pal}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {ACCENTS.map((a) => {
            // Seçili olan: kullanıcının seçtiği renk; seçim yoksa temanın kendi rengi (ör. Elektrik, Redline'da Kırmızı)
            const current = (nx.accent ?? THEMES[nx.theme].night.primary).toUpperCase();
            const on = current === a.color.toUpperCase();
            return (
              <Pressable
                key={a.name}
                onPress={() => update({ accent: a.color })}
                accessibilityRole="button"
                accessibilityLabel={`Renk ${a.name}`}
                accessibilityState={{ selected: on }}
                hitSlop={4}
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 19,
                  backgroundColor: a.color,
                  borderWidth: on ? 3 : 0,
                  borderColor: pal.text,
                }}
              />
            );
          })}
        </View>
      </Section>

      <Section title="HIZ GÖSTERGESİ BOYUTU" pal={pal}>
        <Segmented<number>
          pal={pal}
          value={nx.gaugeScale}
          onChange={(v) => update({ gaugeScale: v })}
          options={[
            { value: 0.8, label: 'S' },
            { value: 0.9, label: 'M' },
            { value: 1, label: 'L' },
            { value: 1.15, label: 'XL' },
          ]}
        />
      </Section>

      <Section title="BİRİM" pal={pal}>
        <Segmented
          pal={pal}
          value={nx.unit}
          onChange={(v) => update({ unit: v, speedAlert: 0 })}
          options={[
            { value: 'kmh', label: 'KM/H' },
            { value: 'mph', label: 'MPH' },
          ]}
        />
      </Section>

      <Section title="GÖSTERİLECEK BİLGİLER" hint="Windshield HUD'da saat üstte, süre ve mesafe altta görünür; diğerleri kokpit içindir." pal={pal}>
        {WIDGETS.map(([k, label]) => (
          <SwitchRow key={k} label={label} pal={pal} value={nx.widgets[k]} onChange={(v) => update({ widgets: { ...nx.widgets, [k]: v } })} />
        ))}
      </Section>

    </>
  );
}

/** SİSTEM sekmesi: ekran, demo, yardım, hakkında, varsayılanlar */
function SystemSection() {
  const { nx, upal: pal, update } = useNexus();
  const web = Platform.OS === 'web';
  return (
    <>
      <Section title="DİĞER" pal={pal}>
        <SwitchRow label="Ekran açık kalsın" hint="HUD ekranındayken ekran kararmaz" pal={pal} value={nx.keepAwake} onChange={(v) => update({ keepAwake: v })} />
        <SwitchRow
          label="Son yolculuk özeti"
          hint="Ana sayfada son yolculuğun mesafe, süre ve hızlarını gösterir. Kapatınca kayıtlı özet de silinir; yalnızca bu cihazda tutulur."
          pal={pal}
          value={nx.tripSummary}
          onChange={(v) => {
            if (!v) clearLastTrip();
            update({ tripSummary: v });
          }}
        />
        <SwitchRow
          label="Demo verisi"
          hint="GPS yokken arayüzü denemek için yapay hız üretir. Açıkken ekranda sürekli DEMO uyarısı görünür; gerçek hız değildir."
          pal={pal}
          value={nx.demo}
          onChange={(v) => update({ demo: v })}
        />
      </Section>

      <View style={{ marginTop: 24, alignItems: 'flex-start' }}>
        <HudButton icon="backup-restore" label="VARSAYILANLARA DÖN" pal={pal} onPress={() => update({ ...DEFAULT_NEXUS, lastView: nx.lastView })} />
      </View>

      <Section title="YARDIM" pal={pal}>
        {[
          ['speedometer', 'Hız telefonun GPS\'inden ölçülür. Tünelde ya da kapalı alanda "--" görünür; sinyal gelince kendiliğinden döner.'],
          ['car-windshield-outline', 'Cama yansıtma: telefonu ön camın altına yatırın. Yazı ters okunuyorsa Sürüş sekmesinden Cama yansıt\'ta diğer kenarı seçin.'],
          ['gesture-tap', 'Sürüş ekranındaki PANEL düğmesi bu ayarları açar; değişiklikler arkada anında görünür.'],
          ['battery-heart-outline', 'Pil için: Animasyon kapalı ve Işık "Gece" en az enerjiyi harcar.'],
          ['thermometer', 'Telefon ısınıyorsa: güneşin doğrudan vurduğu torpido üstü telefonu en çok ısıtan yerdir (özellikle şarjdayken). Mümkünse klima menfezine takın; Parlaklık ve Animasyonu kısın.'],
        ].map(([icon, text]) => (
          <View key={icon} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
            <NxIcon name={icon} size={16} color={pal.primary} />
            <NxLabel color={pal.text} size={10} spacing={0.3} numberOfLines={0} style={{ flex: 1, textTransform: 'none', lineHeight: 15 }}>
              {text}
            </NxLabel>
          </View>
        ))}
      </Section>

      <Section title="HAKKINDA" pal={pal}>
        <NxLabel color={pal.text} size={11} spacing={1.5} weight="800">
          {`NEXUS HUD · ${APP_BUILD}`}
        </NxLabel>
        <NxLabel color={pal.dim} size={9.5} spacing={0.3} numberOfLines={0} style={{ textTransform: 'none', lineHeight: 14 }}>
          {`${web ? 'Web uygulaması' : 'Telefon uygulaması'}. Hız, konum ve yolculuk verileri yalnızca bu cihazda tutulur, hiçbir sunucuya gönderilmez. Hava durumu açıksa yaklaşık konum (≈1 km) MET Norway'e gönderilir (hava verisi: MET Norway, CC BY 4.0).${web ? '' : ' Uygulama açılışında Google AdMob reklamı gösterilir; reklam için Google reklam kimliği ve cihaz bilgisi kullanabilir (izniniz açılışta sorulur). Sürüş ekranlarında reklam yoktur.'}`}
        </NxLabel>
      </Section>
    </>
  );
}

/** Sağdan açılan kontrol paneli: HUD ve kokpitten çıkmadan tüm ayarlar. Cam modunda aynalanmaz. */
export function HudDrawer({ mode, open, onClose }: { mode: 'cam' | 'kokpit'; open: boolean; onClose: () => void }) {
  const { nx, upal: pal } = useNexus();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const landscape = width > height;
  const panelW = Math.min(420, width * (landscape ? 0.55 : 0.92));
  const x = useSharedValue(1);
  const [mounted, setMounted] = useState(open);
  const [fs, setFs] = useState(isFullscreen());
  const scrollRef = useRef<ScrollViewInstance>(null);
  const restored = useRef(false);
  const [tab, setTab] = usePanelTab();

  useEffect(() => {
    if (open) {
      restored.current = false;
      setMounted(true);
    }
    x.value = withTiming(open ? 0 : 1, { duration: 260, easing: Easing.out(Easing.cubic) });
    if (!open) {
      const t = setTimeout(() => setMounted(false), 280);
      return () => clearTimeout(t);
    }
  }, [open, x]);

  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value * (panelW + 20) }] }));
  // Arka plan yalnızca hafifçe kararır: panel açıkken yapılan değişiklikler arkada görünür
  const backStyle = useAnimatedStyle(() => ({ opacity: (1 - x.value) * 0.12 }));

  if (!mounted) return null;
  const orient: Orientation = mode === 'cam' ? nx.camOrientation : nx.cockpitOrientation;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#000' }, backStyle]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Paneli kapat" />
      </Animated.View>
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            bottom: 0,
            right: 0,
            width: panelW + insets.right,
            // Yarı saydam cam panel
            backgroundColor: alpha(pal.bg, 0.8),
            paddingRight: insets.right,
          },
          panelStyle,
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: insets.top + 12, paddingHorizontal: 16, paddingBottom: 8 }}>
          <View style={{ flex: 1 }}>
            <NxLabel color={pal.primary} size={9} spacing={2.5}>
              {mode === 'cam' ? '// WINDSHIELD HUD' : '// DIGITAL COCKPIT'}
            </NxLabel>
            <NxLabel color={pal.text} size={15} spacing={3} weight="800">
              KONTROL PANELİ
            </NxLabel>
          </View>
          {Platform.OS === 'web' ? (
            <HudButton icon={fs ? 'fullscreen-exit' : 'fullscreen'} pal={pal} size={40} onPress={() => toggleFullscreen(orient).then(() => setFs(isFullscreen()))} />
          ) : null}
          <HudButton icon="close" pal={pal} size={40} onPress={onClose} label={undefined} />
        </View>
        <View style={{ paddingHorizontal: 16, paddingBottom: 4 }}>
          <PanelTabs
            tab={tab}
            pal={pal}
            onChange={(t) => {
              restored.current = false;
              setTab(t);
            }}
          />
        </View>
        <ScrollView
          key={tab}
          ref={scrollRef}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 28 }}
          scrollEventThrottle={32}
          onScroll={(e) => {
            lastScroll[tab] = e.nativeEvent.contentOffset.y;
          }}
          onContentSizeChange={() => {
            // İlk çizimde bu sekmede kalınan yere dön (bir kez)
            if (!restored.current && lastScroll[tab] > 0) {
              restored.current = true;
              scrollRef.current?.scrollTo({ y: lastScroll[tab], animated: false });
            }
          }}
        >
          <ControlContent mode={mode} tab={tab} onNavigate={onClose} />
        </ScrollView>
      </Animated.View>
    </View>
  );
}
