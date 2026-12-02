import type { PlannedSession } from '../types';

export const SCHEDULE_PERIOD = {
  start: '2026-12-03',
  end: '2027-01-10',
  label: '3 dec – 10 jan',
} as const;

/**
 * Validated 39-day training schedule (Thu Dec 3, 2026 – Sun Jan 10, 2027):
 * - 16 Fysio sessions, 16 Runs (13 × 7 km + 3 × 10 km = 121 km), 7 full Rest days
 * - Alternating stimulus (zero back-to-back runs, zero back-to-back fysio)
 * - Max 6 consecutive active days, full rest day after every 10 km run
 * - Lighter Christmas deload week (v.52) with rest on Julafton, Juldagen, and Nyårsdagen
 */
export const DEFAULT_SCHEDULE: PlannedSession[] = [
  // v.49 — Startvecka (4 dagar: 2 fysio, 2 löp / 14 km)
  { id: 'plan-2026-12-03', date: '2026-12-03', type: 'fysio', note: 'Start på nya schemat' },
  { id: 'plan-2026-12-04', date: '2026-12-04', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },
  { id: 'plan-2026-12-05', date: '2026-12-05', type: 'fysio' },
  { id: 'plan-2026-12-06', date: '2026-12-06', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },

  // v.50 — Grundvecka (3 fysio, 3 löp / 21 km, 1 vila)
  { id: 'plan-2026-12-07', date: '2026-12-07', type: 'rest', note: 'Återhämtning' },
  { id: 'plan-2026-12-08', date: '2026-12-08', type: 'fysio' },
  { id: 'plan-2026-12-09', date: '2026-12-09', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },
  { id: 'plan-2026-12-10', date: '2026-12-10', type: 'fysio' },
  { id: 'plan-2026-12-11', date: '2026-12-11', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },
  { id: 'plan-2026-12-12', date: '2026-12-12', type: 'fysio' },
  { id: 'plan-2026-12-13', date: '2026-12-13', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },

  // v.51 — Uppbyggnad 1 (3 fysio, 3 löp / 24 km — första 10 km, 1 vila)
  { id: 'plan-2026-12-14', date: '2026-12-14', type: 'rest', note: 'Återhämtning' },
  { id: 'plan-2026-12-15', date: '2026-12-15', type: 'fysio' },
  { id: 'plan-2026-12-16', date: '2026-12-16', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },
  { id: 'plan-2026-12-17', date: '2026-12-17', type: 'fysio' },
  { id: 'plan-2026-12-18', date: '2026-12-18', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },
  { id: 'plan-2026-12-19', date: '2026-12-19', type: 'fysio', note: 'Lätt & kontrollerat inför 10 km' },
  { id: 'plan-2026-12-20', date: '2026-12-20', type: 'run', targetDistanceKm: 10, note: 'Lugnt långpass' },

  // v.52 — Julvecka / avlastning (2 fysio, 2 löp / 14 km, 3 vila)
  { id: 'plan-2026-12-21', date: '2026-12-21', type: 'rest', note: 'Återhämtning efter 10 km' },
  { id: 'plan-2026-12-22', date: '2026-12-22', type: 'fysio' },
  { id: 'plan-2026-12-23', date: '2026-12-23', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },
  { id: 'plan-2026-12-24', date: '2026-12-24', type: 'rest', note: 'Julafton' },
  { id: 'plan-2026-12-25', date: '2026-12-25', type: 'rest', note: 'Juldagen' },
  { id: 'plan-2026-12-26', date: '2026-12-26', type: 'fysio', note: 'Annandag jul' },
  { id: 'plan-2026-12-27', date: '2026-12-27', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },

  // v.53 — Nyårsvecka / uppbyggnad 2 (3 fysio, 3 löp / 24 km, 1 vila)
  { id: 'plan-2026-12-28', date: '2026-12-28', type: 'fysio' },
  { id: 'plan-2026-12-29', date: '2026-12-29', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },
  { id: 'plan-2026-12-30', date: '2026-12-30', type: 'fysio' },
  { id: 'plan-2026-12-31', date: '2026-12-31', type: 'run', targetDistanceKm: 7, note: 'Nyårsafton · lugnt' },
  { id: 'plan-2027-01-01', date: '2027-01-01', type: 'rest', note: 'Nyårsdagen' },
  { id: 'plan-2027-01-02', date: '2027-01-02', type: 'fysio', note: 'Lätt & kontrollerat inför 10 km' },
  { id: 'plan-2027-01-03', date: '2027-01-03', type: 'run', targetDistanceKm: 10, note: 'Lugnt långpass' },

  // v.01 — Avslutningsvecka (3 fysio, 3 löp / 24 km, 1 vila)
  { id: 'plan-2027-01-04', date: '2027-01-04', type: 'rest', note: 'Återhämtning efter 10 km' },
  { id: 'plan-2027-01-05', date: '2027-01-05', type: 'fysio' },
  { id: 'plan-2027-01-06', date: '2027-01-06', type: 'run', targetDistanceKm: 7, note: 'Trettondedag jul · lugnt' },
  { id: 'plan-2027-01-07', date: '2027-01-07', type: 'fysio' },
  { id: 'plan-2027-01-08', date: '2027-01-08', type: 'run', targetDistanceKm: 7, note: 'Lugnt tempo' },
  { id: 'plan-2027-01-09', date: '2027-01-09', type: 'fysio', note: 'Lätt & kontrollerat inför 10 km' },
  { id: 'plan-2027-01-10', date: '2027-01-10', type: 'run', targetDistanceKm: 10, note: 'Avslutningspass!' },
];
