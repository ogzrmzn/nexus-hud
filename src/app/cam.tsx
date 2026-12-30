import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { measureNx, NxNumber } from '@/components/nexus/NxNumber';
import { DimOverlay, HudDrawer } from '@/components/nexus/HudDrawer';
import { HudHeader } from '@/components/nexus/HudHeader';
import { LiveElapsed } from '@/components/nexus/Live';
import { HudButton, LimitSign, NxIcon, NxLabel } from '@/components/nexus/primitives';
import { distanceText, distUnitLabel, gaugeMax, toUnit, unitLabel } from '@/features/nexus/format';
import { alpha } from '@/features/nexus/themes';
import { useHudSystem } from '@/features/nexus/useHudSystem';
import { useNexus } from '@/features/nexus/useNexus';
import { useDriveGps } from '@/features/nexus/GpsProvider';
import { statusText } from '@/features/nexus/useNexusGps';
import { useSpeedAlert } from '@/features/nexus/useSpeedAlert';
import { t } from '@/features/nexus/i18n';


/**
 * MOD 1 — WINDSHIELD HUD
 * Telefon gösterge paneline yatırılır, ekran ön cama yansır. Ayna görüntü, saf siyah zemin, kalın çizgiler,
 * tek büyük hız. Glow, sürekli animasyon ve küçük yazı yok: camda çift görüntü yapar ve göz yorar.
 */
export default function Windshield() {
  const { nx, wpal: pal, upal, brightness, update } = useNexus();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const gps = useDriveGps(false);
  const [drawer, setDrawer] = useState(false);
  useHudSystem({ keepAwake: nx.keepAwake, brightness, orientation: nx.camOrientation });

  const speed = gps.speedKmh == null ? null : Math.round(toUnit(gps.speedKmh, nx.unit));
  const over = nx.speedAlert > 0 && speed != null && speed > nx.speedAlert;
  const statusInfo = statusText(gps.status);
  const showClock = nx.widgets.clock;
  const showDist = nx.widgets.distance;
  const showTime = nx.widgets.tripTime;

  // Hız uyarısı: 3 kez yanıp söner, ses + titreşim (useSpeedAlert); sınırın üstünde kırmızı kalır
  const flash = useSharedValue(1);
  useEffect(() => {
    if (!over) return;
    flash.value = withRepeat(withSequence(withTiming(0.25, { duration: 220 }), withTiming(1, { duration: 220 })), 3, false);
  }, [over, flash]);
  useSpeedAlert(over, nx.alertSound);
  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));

  // Merkez hız çubuğu: ortadan iki yana dolar (ayna görüntüde de simetrik)
  const frac = useSharedValue(0);
  useEffect(() => {
    const v = gps.speedKmh == null ? 0 : Math.min(1, toUnit(gps.speedKmh, nx.unit) / gaugeMax(nx.unit));
    frac.value = withTiming(v, { duration: Platform.OS === 'web' ? 0 : 300 });
  }, [gps.speedKmh, nx.unit, frac]);
  const W = width - insets.left - insets.right - 40;
  const H = height - insets.top - insets.bottom - 30;
  const barW = W * 0.7;
  const barStyle = useAnimatedStyle(() => ({ width: barW * frac.value }));

  const glyph = 'prism' as const;
  const ratio = measureNx('188', 1, glyph);
  const extras = showClock || showDist || showTime;
  const numH = Math.min(H * (extras ? 0.44 : 0.56), (W * 0.84) / ratio) * nx.gaugeScale;
  const auxH = Math.max(22, Math.min(40, H * 0.1));
  const bigAux = Math.max(30, Math.min(64, H * 0.13));
  const color = speed == null ? pal.dim : over ? pal.danger : (nx.speedColor ?? pal.primary);
  const fixed = gps.lastFixAt != null;

  const needsAction = gps.status === 'reddedildi' || gps.status === 'servis-kapali' || gps.status === 'izin';
  const flip = !nx.mirror ? [] : nx.mirrorAxis === 'ust' ? [{ scaleY: -1 }] : [{ scaleX: -1 }];

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <StatusBar hidden />
      {/* Üst çubuk: diğer temalarla aynı (aynalanmaz) */}
      <View style={{ paddingTop: insets.top + 10, paddingLeft: insets.left + 16, paddingRight: insets.right + 16 }}>
        <HudHeader
          pal={pal}
          gps={gps}
          showGps={nx.widgets.gps}
          showClock={showClock}
          clockHeight={Math.max(16, Math.min(34, Math.min(width, height) * 0.058) * 0.75)}
          glyph="mono"
          moving={(gps.speedKmh ?? 0) > 10}
          onPanel={() => setDrawer(true)}
        />
        {needsAction ? (
          <View style={{ alignItems: 'center', gap: 6, marginTop: 8 }}>
            <HudButton icon="crosshairs-gps" pal={pal} label={gps.status === 'servis-kapali' ? t('TEKRAR DENE', 'TRY AGAIN') : t('İZİN VER', 'ALLOW')} active onPress={gps.retry} />
            <NxLabel color={pal.dim} size={9.5} spacing={1} numberOfLines={0} style={{ textAlign: 'center', maxWidth: 420, paddingHorizontal: 16 }}>
              {statusInfo.detail}
            </NxLabel>
          </View>
        ) : null}
      </View>
      {/* --- Yansıyan katman --- */}
      <View
        pointerEvents="none"
        style={{
          flex: 1,
          paddingTop: 8,
          paddingBottom: insets.bottom + 12,
          paddingLeft: insets.left + 20,
          paddingRight: insets.right + 20,
          transform: flip,
        }}
      >
        {nx.demo || nx.speedAlert > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: auxH * 1.6 }}>
            {nx.speedAlert > 0 ? <LimitSign limit={nx.speedAlert} over={over} size={auxH * 1.6} pal={pal} /> : <View />}
            {nx.demo ? (
              <NxLabel color={pal.warn} size={auxH * 0.7} spacing={4} weight="800">
                DEMO
              </NxLabel>
            ) : null}
            <View style={{ width: auxH * 1.6 }} />
          </View>
        ) : null}

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View style={over ? flashStyle : undefined}>
            <NxNumber text={speed == null ? '--' : String(speed)} height={numH} color={color} style={glyph} weightScale={1.35} />
          </Animated.View>
          <View style={{ width: barW, height: Math.max(8, numH * 0.045), marginTop: numH * 0.1, backgroundColor: alpha(pal.primary, 0.14), alignItems: 'center' }}>
            <Animated.View style={[{ height: '100%', backgroundColor: over ? pal.danger : pal.primary }, barStyle]} />
          </View>
          <NxLabel color={speed == null ? pal.warn : pal.primary} size={auxH * 0.75} spacing={6} weight="800" style={{ marginTop: numH * 0.07 }}>
            {speed == null ? statusInfo.title : unitLabel(nx.unit)}
          </NxLabel>
        </View>

        {showDist || showTime ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            {showDist ? (
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                <NxNumber text={fixed ? distanceText(gps.trip.distanceM, nx.unit) : '--'} height={bigAux} color={pal.text} style={glyph} weightScale={1.25} />
                <NxLabel color={pal.dim} size={auxH * 0.6} spacing={2} weight="800">
                  {distUnitLabel(nx.unit)}
                </NxLabel>
              </View>
            ) : (
              <View />
            )}
            {showTime ? <LiveElapsed startedAt={gps.trip.startedAt} active={fixed} height={bigAux} color={pal.text} glyph={glyph} weightScale={1.25} /> : null}
          </View>
        ) : null}
      </View>
      <DimOverlay brightness={brightness} />
      {!nx.seenCamTip && !drawer ? (
        <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.72)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <View style={{ maxWidth: 460, backgroundColor: upal.bg, borderWidth: 1, borderColor: upal.primary, borderRadius: 10, padding: 20, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <NxIcon name="car-windshield-outline" size={24} color={upal.primary} />
              <NxLabel color={upal.text} size={14} spacing={2.5} weight="800">
                {t('CAMA YANSITMA', 'WINDSHIELD REFLECTION')}
              </NxLabel>
            </View>
            {[
              t('Telefonu ekranı yukarı bakacak şekilde gösterge paneline, ön camın altına yatırın.', 'Lay the phone screen-up on the dashboard, just below the windshield.'),
              t('Gece ya da gölgede yansıma en net görünür.', 'The reflection is clearest at night or in shade.'),
              t('Camdaki yazı ters okunuyorsa PANEL → Cama yansıt bölümünden diğer kenarı seçin.', 'If the text reads backwards on the glass, choose the other edge under PANEL → Mirror to windshield.'),
            ].map((tip, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 10 }}>
                <NxLabel color={upal.primary} size={13} spacing={0} weight="800" style={{ lineHeight: 20 }}>
                  {`${i + 1}.`}
                </NxLabel>
                <NxLabel color={upal.text} size={13} spacing={0.2} numberOfLines={0} style={{ flex: 1, textTransform: 'none', lineHeight: 20 }}>
                  {tip}
                </NxLabel>
              </View>
            ))}
            <HudButton icon="check" label={t('ANLADIM', 'GOT IT')} pal={upal} active onPress={() => update({ seenCamTip: true })} />
          </View>
        </View>
      ) : null}
      <HudDrawer mode="cam" open={drawer} onClose={() => setDrawer(false)} />
    </View>
  );
}
