import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ControlContent, PanelTabs, usePanelTab } from '@/components/nexus/HudDrawer';
import { HudButton, NxLabel } from '@/components/nexus/primitives';
import { useNexus } from '@/features/nexus/useNexus';
import { t } from '@/features/nexus/i18n';

/** Ayarlar: sağdan açılan kontrol paneliyle aynı içerik (ana sayfadan erişim için) */
export default function NexusSettingsScreen() {
  const { upal: pal } = useNexus();
  const [tab, setTab] = usePanelTab();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: pal.bg }}>
      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + 12,
          paddingBottom: insets.bottom + 40,
          paddingLeft: insets.left + 20,
          paddingRight: insets.right + 20,
          maxWidth: 720,
          width: '100%',
          alignSelf: 'center',
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <HudButton icon="arrow-left" pal={pal} size={36} onPress={() => router.back()} />
          <View style={{ flex: 1 }}>
            <NxLabel color={pal.primary} size={9.5} spacing={3}>
              {t('// SİSTEM', '// SYSTEM')}
            </NxLabel>
            <NxLabel color={pal.text} size={18} spacing={4} weight="800">
              {t('AYARLAR', 'SETTINGS')}
            </NxLabel>
          </View>
        </View>
        <View style={{ marginTop: 16 }}>
          <PanelTabs tab={tab} onChange={setTab} pal={pal} />
        </View>
        <ControlContent tab={tab} />
      </ScrollView>
    </View>
  );
}
