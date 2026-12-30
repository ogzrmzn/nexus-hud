import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AcilisReklami } from '@/components/nexus/AcilisReklami';
import { NexusGpsProvider } from '@/features/nexus/GpsProvider';
import { NexusProvider } from '@/features/nexus/NexusProvider';
import { useAppUpdates } from '@/features/nexus/useAppUpdates';
import { useNexus } from '@/features/nexus/useNexus';

SplashScreen.preventAutoHideAsync().catch(() => {});

function Root() {
  const { pal } = useNexus();
  useAppUpdates();
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(pal.bg).catch(() => {});
  }, [pal.bg]);
  // Yerel açılış ekranı (siyah + NEXUS amblemi) ilk karede kapanır; ardından sistem başlatma animasyonu oynar
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <>
      <StatusBar style="light" />
      <AcilisReklami />
      <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: pal.bg } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="cam" options={{ contentStyle: { backgroundColor: '#000' } }} />
        <Stack.Screen name="kokpit" />
        <Stack.Screen name="ayarlar" options={{ animation: 'slide_from_bottom' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <NexusProvider>
        <NexusGpsProvider>
          <Root />
        </NexusGpsProvider>
      </NexusProvider>
    </SafeAreaProvider>
  );
}
