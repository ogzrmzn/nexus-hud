import { router, useFocusEffect, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { BootSequence } from '@/components/nexus/BootSequence';
import { NxNumber } from '@/components/nexus/NxNumber';
import { HudButton, NxIcon, NxLabel } from '@/components/nexus/primitives';
import { GAUGE_ASPECT, Gauge } from '@/components/nexus/Gauges';
import { THEME_IDS, type NexusThemeId } from '@/features/nexus/settings';
import { alpha, BRAND_BOOT, BRAND_UI, paletteFor, THEMES, themeTagline, windshieldPalette, type NexusPalette } from '@/features/nexus/themes';
import { useNexus } from '@/features/nexus/useNexus';
import { dayTimeLabel, distanceText, distUnitLabel, durationShort, toUnit, unitLabel } from '@/features/nexus/format';
import { setHomeVisible } from '@/features/nexus/ads';
import { clearLastTrip, loadLastTrip, onLastTripSaved, type TripSummary } from '@/features/nexus/lastTrip';
import { appBuildLabel } from '@/features/nexus/version';
import { getLang, t } from '@/features/nexus/i18n';


/** Başlatma animasyonu uygulama oturumu başına bir kez */
let booted = false;

/** Ufka uzanan perspektif zemin ızgarası (statik) */
function Floor({ width, height, pal }: { width: number; height: number; pal: NexusPalette }) {
  const h = height * 0.32;
  const lines = [];
  for (let i = -8; i <= 8; i++) lines.push(<Line key={`v${i}`} x1={width / 2 + i * width * 0.02} y1={0} x2={width / 2 + i * width * 0.22} y2={h} stroke={alpha(pal.primary, 0.12)} strokeWidth={0.6} />);
  for (let j = 1; j <= 7; j++) {
    const y = h * (j / 7) ** 1.9;
    lines.push(<Line key={`h${j}`} x1={0} y1={y} x2={width} y2={y} stroke={alpha(pal.primary, 0.05 + j * 0.016)} strokeWidth={0.6} />);
  }
  return (
    <Svg width={width} height={h} style={{ position: 'absolute', bottom: 0 }} pointerEvents="none">
      <Defs>
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={pal.bg} stopOpacity={1} />
          <Stop offset="1" stopColor={pal.bg} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {lines}
      <Path d={`M0 0 H${width} V${h * 0.35} H0 Z`} fill="url(#fade)" />
    </Svg>
  );
}

/** Tek tema kartı: canlı önizleme + ad + kategori. Dokununca o temayla sürüş ekranı açılır. */
function ThemeCard({
  title,
  category,
  desc,
  preview,
  bg,
  accent,
  text,
  dim,
  selected,
  onPress,
  delay,
  reduced,
  width,
}: {
  title: string;
  category: string;
  desc: string;
  preview: ReactNode;
  bg: string;
  accent: string;
  text: string;
  dim: string;
  selected: boolean;
  onPress: () => void;
  delay: number;
  reduced: boolean;
  width: number;
}) {
  return (
    <Animated.View entering={reduced ? undefined : FadeInDown.delay(delay).duration(480)} style={{ width }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ selected }}
        style={({ pressed }) => ({
          backgroundColor: bg,
          borderWidth: selected ? 2 : 1,
          borderColor: selected || pressed ? accent : alpha(accent, 0.35),
          borderRadius: 8,
          overflow: 'hidden',
        })}
      >
        <View pointerEvents="none" style={{ height: 190, alignItems: 'center', justifyContent: 'center' }}>
          {preview}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14, borderTopWidth: 1, borderColor: alpha(accent, 0.25) }}>
          <View style={{ flex: 1 }}>
            <NxLabel color={accent} size={9} spacing={2}>
              {category}
            </NxLabel>
            <NxLabel color={text} size={16} spacing={3} weight="800" style={{ textTransform: 'none', marginTop: 3 }}>
              {title.toUpperCase()}
            </NxLabel>
            <NxLabel color={dim} size={9.5} spacing={0.6} numberOfLines={0} style={{ textTransform: 'none', marginTop: 4 }}>
              {desc}
            </NxLabel>
          </View>
          <View style={{ alignItems: 'center', gap: 4 }}>
            <NxIcon name={selected ? 'check-decagram' : 'chevron-double-right'} size={22} color={accent} />
            <NxLabel color={accent} size={8.5} spacing={2}>
              {selected ? t('SON', 'LAST') : t('BAŞLAT', 'START')}
            </NxLabel>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

/** Başlangıç: tek sayfada Windshield HUD ve tüm kokpit temaları */
export default function NexusStart() {
  const { nx, light, update } = useNexus();
  // Tema kartları her zaman temaların kendi renkleriyle görünür (Tema rengi seçimi yalnızca sürüş ekranlarını etkiler)
  const wpal = useMemo(() => windshieldPalette(THEMES.nexus, light, null), [light]);
  // Ana sayfa, logo ve açılış sabit marka renginde kalır (tema/renk seçimi bunları değiştirmez)
  const pal = BRAND_UI;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const sysReduced = useReducedMotion();
  const enterReduced = sysReduced || nx.motion === 'az';
  // Sürüş ekranı açıkken ana sayfa arkada kalır: önizleme animasyonları durur (performans)
  const focused = useIsFocused();
  const previewStill = !focused || nx.motion === 'az';
  const [boot, setBoot] = useState(!booted);
  // Açılış reklamı yalnızca ana sayfa görünürken çıkar (başlatma animasyonundan sonra; sürüş ekranında asla)
  useEffect(() => {
    setHomeVisible(focused && !boot);
    return () => setHomeVisible(false);
  }, [focused, boot]);
  const landscape = width > height;

  const done = useCallback(() => {
    booted = true;
    setBoot(false);
  }, []);

  const innerW = width - insets.left - insets.right - 40;
  const cols = landscape || innerW > 700 ? 2 : 1;
  const cardW = (innerW - (cols - 1) * 14) / cols;
  const openTheme = (id: NexusThemeId) => {
    update({ theme: id, lastView: 'kokpit' });
    router.push('/kokpit');
  };
  // Son yolculuk: ana sayfa her göründüğünde yeniden okunur (sürüşten dönünce güncel)
  const [lastTrip, setLastTrip] = useState<TripSummary | null>(loadLastTrip);
  useFocusEffect(
    useCallback(() => {
      setLastTrip(loadLastTrip());
    }, []),
  );
  useEffect(() => onLastTripSaved(setLastTrip), []);
  const resumeName = nx.lastView === 'cam' ? 'WINDSHIELD HUD' : THEMES[nx.theme].name.toUpperCase();
  const resume = () => router.push(nx.lastView === 'cam' ? '/cam' : '/kokpit');

  return (
    <View style={{ flex: 1, backgroundColor: pal.bg }}>
      <Floor width={width} height={height} pal={pal} />
      {!boot ? (
        <ScrollView
          contentContainerStyle={{
            paddingTop: insets.top + 14,
            paddingBottom: insets.bottom + 24,
            paddingLeft: insets.left + 20,
            paddingRight: insets.right + 20,
          }}
        >
          <Animated.View entering={enterReduced ? undefined : FadeIn.duration(500)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Svg width={26} height={26} viewBox="0 0 100 100">
                <Path d="M50 6 L88 28 L88 72 L50 94 L12 72 L12 28 Z" stroke={pal.primary} strokeWidth={6} fill="none" />
                <Path d="M34 66 L34 34 L66 66 L66 34" stroke={pal.text} strokeWidth={8} fill="none" />
              </Svg>
              <View>
                <NxLabel color={pal.text} size={13} spacing={5} weight="800">
                  NEXUS HUD
                </NxLabel>
                <NxLabel color={pal.dim} size={8} spacing={2}>
                  {t('DİJİTAL KOKPİT SİSTEMİ', 'DIGITAL COCKPIT SYSTEM')}
                </NxLabel>
              </View>
            </View>
            <HudButton icon="tune-variant" pal={pal} size={38} onPress={() => router.push('/ayarlar')} />
          </Animated.View>

          <Animated.View entering={enterReduced ? undefined : FadeIn.delay(80).duration(600)} style={{ marginTop: 24, marginBottom: 16 }}>
            <NxLabel color={pal.primary} size={10} spacing={4}>
              {t('// TEMA SEÇİMİ', '// THEME SELECT')}
            </NxLabel>
            <NxLabel color={pal.text} size={landscape ? 20 : 24} spacing={2} weight="300" style={{ marginTop: 6, textTransform: 'none' }} numberOfLines={2}>
              {t('Sürüş arayüzünü seçin', 'Choose your driving display')}
            </NxLabel>
          </Animated.View>
          {/* Tek dokunuşla son kullanılan temayla başla */}
          <Animated.View entering={enterReduced ? undefined : FadeInDown.delay(60).duration(450)} style={{ marginBottom: 14, gap: 10 }}>
            <Pressable
              onPress={resume}
              accessibilityRole="button"
              accessibilityLabel={`${t('Devam et', 'Continue')}: ${resumeName}`}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 14,
                paddingVertical: 16,
                paddingHorizontal: 18,
                borderRadius: 10,
                backgroundColor: pressed ? alpha(pal.primary, 0.32) : alpha(pal.primary, 0.2),
                borderWidth: 1.5,
                borderColor: pal.primary,
              })}
            >
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: pal.primary, alignItems: 'center', justifyContent: 'center' }}>
                <NxIcon name="play" size={26} color={pal.bg} />
              </View>
              <View style={{ flex: 1 }}>
                <NxLabel color={pal.primary} size={9} spacing={2}>
                  {t('DEVAM ET', 'CONTINUE')}
                </NxLabel>
                <NxLabel color={pal.text} size={16} spacing={2.5} weight="800" style={{ textTransform: 'none', marginTop: 2 }} numberOfLines={1}>
                  {resumeName}
                </NxLabel>
              </View>
              <NxIcon name="chevron-double-right" size={22} color={pal.primary} />
            </Pressable>
            {lastTrip && nx.tripSummary ? (
              <View style={{ padding: 14, borderRadius: 10, borderWidth: 1, borderColor: alpha(pal.primary, 0.25), backgroundColor: pal.glass, gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <NxLabel color={pal.primary} size={9} spacing={2}>
                    {t('SON YOLCULUK', 'LAST TRIP')}
                  </NxLabel>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <NxLabel color={pal.dim} size={9} spacing={1} style={{ textTransform: 'none' }}>
                      {dayTimeLabel(lastTrip.endedAt)}
                    </NxLabel>
                    <Pressable onPress={clearLastTrip} hitSlop={12} accessibilityRole="button" accessibilityLabel={t('Son yolculuğu sil', 'Delete last trip')} style={({ pressed }) => ({ opacity: pressed ? 0.5 : 1 })}>
                      <NxIcon name="close" size={18} color={pal.dim} />
                    </Pressable>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', rowGap: 10 }}>
                  {[
                    [t('MESAFE', 'DISTANCE'), distanceText(lastTrip.distanceM, nx.unit), distUnitLabel(nx.unit)],
                    [t('SÜRE', 'TIME'), durationShort(lastTrip.durationMs), ''],
                    [t('ORT.', 'AVG'), String(Math.round(toUnit(lastTrip.avgKmh, nx.unit))), unitLabel(nx.unit)],
                    [t('MAKS', 'MAX'), String(Math.round(toUnit(lastTrip.maxKmh, nx.unit))), unitLabel(nx.unit)],
                  ].map(([k, v, u]) => (
                    <View key={k} style={{ minWidth: 70 }}>
                      <NxLabel color={pal.dim} size={8.5} spacing={1.5}>
                        {k}
                      </NxLabel>
                      <NxLabel color={pal.text} size={15} spacing={0.5} weight="800" style={{ textTransform: 'none', marginTop: 3 }}>
                        {u ? `${v} ${u.toLowerCase()}` : v}
                      </NxLabel>
                    </View>
                  ))}
                </View>
              </View>
            ) : null}
          </Animated.View>

          {nx.demo ? (
            <NxLabel color={pal.warn} size={9.5} spacing={1.5} style={{ marginBottom: 12 }} numberOfLines={2}>
              {t('⚠ DEMO VERİSİ AÇIK — göstergeler gerçek hız göstermez', '⚠ DEMO DATA ON — gauges do not show real speed')}
            </NxLabel>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
            <ThemeCard
              width={cardW}
              title="Windshield HUD"
              category={t('CAM YANSIMASI', 'WINDSHIELD REFLECTION')}
              desc={t('Ön cama yansıtma · ayna görüntü · büyük hız, minimum bilgi', 'Reflects on the windshield · mirrored image · big speed, minimal info')}
              bg="#000000"
              accent={wpal.primary}
              text={pal.text}
              dim={pal.dim}
              selected={nx.lastView === 'cam'}
              delay={100}
              reduced={enterReduced}
              onPress={() => {
                update({ lastView: 'cam' });
                router.push('/cam');
              }}
              preview={
                <View style={{ alignItems: 'center' }}>
                  <Svg width={240} height={30} viewBox="0 0 240 32">
                    <Path d="M20 30 L50 2 L190 2 L220 30" stroke={alpha(wpal.primary, 0.5)} strokeWidth={1.2} fill="none" />
                  </Svg>
                  <View style={{ transform: [{ scaleX: -1 }], marginTop: 8 }}>
                    <NxNumber text="88" height={92} color={wpal.text} style="prism" weightScale={1.35} />
                  </View>
                  <View style={{ width: 160, height: 7, marginTop: 12, backgroundColor: alpha(wpal.primary, 0.15), alignItems: 'center' }}>
                    <View style={{ width: 70, height: 7, backgroundColor: wpal.primary }} />
                  </View>
                </View>
              }
            />
            {THEME_IDS.map((id, i) => {
              const th = THEMES[id];
              const tp = paletteFor(th, light, null);
              const gw = Math.min(cardW - 24, 170 / GAUGE_ASPECT[th.gauge]);
              return (
                <ThemeCard
                  key={id}
                  width={cardW}
                  title={th.name}
                  category={t('DİJİTAL KOKPİT', 'DIGITAL COCKPIT')}
                  desc={themeTagline(th)}
                  bg={tp.bg}
                  accent={tp.primary}
                  text={tp.text}
                  dim={alpha(tp.text, 0.65)}
                  selected={nx.lastView === 'kokpit' && nx.theme === id}
                  delay={160 + i * 60}
                  reduced={enterReduced}
                  onPress={() => openTheme(id)}
                  preview={<Gauge kind={th.gauge} speed={60} max={220} width={gw} pal={tp} glyph={th.glyph} unit="KM/H" reduced={previewStill} />}
                />
              );
            })}
          </View>
          <NxLabel color={alpha(pal.dim, 0.8)} size={8} spacing={2} style={{ marginTop: 22, textAlign: 'center' }}>
            {`NEXUS HUD · ${appBuildLabel(getLang() === 'en')}`}
          </NxLabel>
        </ScrollView>
      ) : null}
      {boot ? <BootSequence pal={BRAND_BOOT} onDone={done} reduced={enterReduced} /> : null}
    </View>
  );
}
