import type { NexusThemeId } from './settings';
import { loadRaw, saveRaw } from './storage';
import { avgKmh, type Trip } from './trip';

/** Son yolculuğun özeti (yalnızca bu cihazda saklanır) */
export interface TripSummary {
  endedAt: number;
  distanceM: number;
  /** Başlangıçtan bitişe geçen süre */
  durationMs: number;
  avgKmh: number;
  maxKmh: number;
  view: 'cam' | 'kokpit';
  theme: NexusThemeId;
}

const KEY = 'nexus.lastTrip';
/** Bundan kısa yolculuklar (ör. park yerinde deneme) özete yazılmaz */
export const MIN_TRIP_M = 200;

export function summarize(trip: Trip, maxKmh: number, now: number, view: 'cam' | 'kokpit', theme: NexusThemeId): TripSummary | null {
  if (trip.distanceM < MIN_TRIP_M) return null;
  return { endedAt: now, distanceM: Math.round(trip.distanceM), durationMs: Math.max(0, now - trip.startedAt), avgKmh: avgKmh(trip), maxKmh, view, theme };
}

export function loadLastTrip(): TripSummary | null {
  try {
    const raw = loadRaw(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as TripSummary;
    return typeof v?.distanceM === 'number' && typeof v.endedAt === 'number' ? v : null;
  } catch {
    return null;
  }
}

const listeners = new Set<(s: TripSummary | null) => void>();

export function saveLastTrip(s: TripSummary) {
  saveRaw(KEY, JSON.stringify(s));
  listeners.forEach((l) => l(s));
}

/** Son yolculuk özetini sil (ana sayfadaki kart kalkar) */
export function clearLastTrip() {
  saveRaw(KEY, '');
  listeners.forEach((l) => l(null));
}

/** Özet kaydedilince ya da silinince haber ver (ana sayfa kartı anında güncellensin) */
export function onLastTripSaved(l: (s: TripSummary | null) => void): () => void {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}
