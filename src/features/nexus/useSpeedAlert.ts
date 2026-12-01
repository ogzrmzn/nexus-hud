import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { useEffect, useRef } from 'react';
import { Platform, Vibration } from 'react-native';

/**
 * Hız uyarısı: sınır aşıldığı AN bir kez kısa, iki tonlu ses + titreşim. Sınırın üstünde kaldıkça
 * tekrar çalmaz (sürücüyü bunaltmasın); hız sınırın altına inip yeniden aşınca tekrar uyarır.
 * Ses, müzik/navigasyon sesini kısa süre kısarak (duck) çalar; telefon sessizdeyken de duyulur.
 */
let player: AudioPlayer | null = null;
let modeSet = false;

function getPlayer(): AudioPlayer | null {
  try {
    if (!player) {
      player = createAudioPlayer(require('../../../assets/alert.wav'));
      player.volume = 1;
    }
    if (!modeSet && Platform.OS !== 'web') {
      modeSet = true;
      setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'duckOthers', shouldPlayInBackground: false }).catch(() => {});
    }
    return player;
  } catch {
    return null;
  }
}

export function playAlertSound() {
  const p = getPlayer();
  if (!p) return;
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {
    // ses çalınamadıysa uyarı yine de görsel olarak verilir
  }
}

export function useSpeedAlert(over: boolean, sound: boolean) {
  const prev = useRef(false);

  // Sesi önceden hazırla: ilk uyarı gecikmesin
  useEffect(() => {
    if (sound) getPlayer();
  }, [sound]);

  useEffect(() => {
    if (over && !prev.current) {
      if (sound) playAlertSound();
      if (Platform.OS === 'web') Vibration.vibrate([0, 160, 90, 160]);
      else Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
    prev.current = over;
  }, [over, sound]);
}
