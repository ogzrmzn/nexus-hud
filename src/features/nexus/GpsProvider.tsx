import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { saveLastTrip, summarize } from './lastTrip';
import { useNexusSettings } from './NexusProvider';
import { useRememberPosition } from './useNexus';
import { useNexusGps, type NexusGps } from './useNexusGps';

/**
 * Tek GPS bağlantısı ve tek yolculuk: tüm sürüş ekranları (Windshield ve kokpit temaları) bunu paylaşır.
 * - Ekranlar arasında geçerken yolculuk (süre, mesafe, maks hız) ve GPS bağlantısı kesilmez.
 * - Hiçbir sürüş ekranı açık değilse GPS birkaç saniye sonra kapanır (pil).
 * - GPS yeniden açıldığında son veriden bu yana 10 dakikadan uzun süre geçtiyse yeni yolculuk başlar.
 * - Yolculuk özeti: GPS kapanınca, uygulama arka plana geçince ve sürerken dakikada bir kaydedilir.
 */
const GRACE_MS = 4000;
const NEW_TRIP_GAP_MS = 10 * 60 * 1000;

interface Ctx {
  gps: NexusGps;
  acquire: (compass: boolean) => () => void;
}

const GpsContext = createContext<Ctx | null>(null);

export function NexusGpsProvider({ children }: { children: ReactNode }) {
  const { nx } = useNexusSettings();
  const [users, setUsers] = useState(0);
  const [compassUsers, setCompassUsers] = useState(0);
  // Son sürüş ekranı kapanınca kısa bir süre açık kal: Windshield ↔ kokpit geçişinde GPS kopmasın
  const [lingering, setLingering] = useState(false);
  const graceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enabled = users > 0 || lingering;
  useEffect(
    () => () => {
      if (graceTimer.current) clearTimeout(graceTimer.current);
    },
    [],
  );

  const gps = useNexusGps({ demo: nx.demo, compass: compassUsers > 0, enabled });
  useRememberPosition(nx.demo || !enabled ? null : gps.trip.last);

  // Uzun aradan sonra yeni yolculuk
  const resetRef = useRef(gps.resetTrip);
  const lastFixRef = useRef(gps.lastFixAt);
  useEffect(() => {
    resetRef.current = gps.resetTrip;
    lastFixRef.current = gps.lastFixAt;
  }, [gps.resetTrip, gps.lastFixAt]);
  useEffect(() => {
    if (!enabled) return;
    const last = lastFixRef.current;
    if (last != null && Date.now() - last > NEW_TRIP_GAP_MS) resetRef.current();
  }, [enabled]);

  // Yolculuk özetini kaydet (demo yolculukları kaydedilmez)
  const latest = useRef({ trip: gps.trip, maxKmh: gps.maxKmh, view: nx.lastView, theme: nx.theme, demo: nx.demo, keep: nx.tripSummary });
  useEffect(() => {
    latest.current = { trip: gps.trip, maxKmh: gps.maxKmh, view: nx.lastView, theme: nx.theme, demo: nx.demo, keep: nx.tripSummary };
  }, [gps.trip, gps.maxKmh, nx.lastView, nx.theme, nx.demo, nx.tripSummary]);
  const save = useCallback(() => {
    const l = latest.current;
    if (l.demo || !l.keep) return;
    const s = summarize(l.trip, l.maxKmh, Date.now(), l.view, l.theme);
    if (s) saveLastTrip(s);
  }, []);
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(save, 60000);
    const sub = AppState.addEventListener('change', (st) => {
      if (st !== 'active') save();
    });
    return () => {
      clearInterval(t);
      sub.remove();
      save();
    };
  }, [enabled, save]);

  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const acquire = useCallback((compass: boolean) => {
    if (graceTimer.current) {
      clearTimeout(graceTimer.current);
      graceTimer.current = null;
    }
    setUsers((u) => u + 1);
    if (compass) setCompassUsers((c) => c + 1);
    return () => {
      setUsers((u) => u - 1);
      if (compass) setCompassUsers((c) => c - 1);
      saveRef.current();
      setLingering(true);
      if (graceTimer.current) clearTimeout(graceTimer.current);
      graceTimer.current = setTimeout(() => {
        graceTimer.current = null;
        setLingering(false);
      }, GRACE_MS);
    };
  }, []);

  const value = useMemo(() => ({ gps, acquire }), [gps, acquire]);
  return <GpsContext.Provider value={value}>{children}</GpsContext.Provider>;
}

/** Sürüş ekranları için ortak GPS ve yolculuk */
export function useDriveGps(compass: boolean): NexusGps {
  const c = useContext(GpsContext);
  if (!c) throw new Error('NexusGpsProvider eksik');
  const { acquire } = c;
  useEffect(() => acquire(compass), [acquire, compass]);
  return c.gps;
}
