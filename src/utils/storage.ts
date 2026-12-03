import { DEFAULT_EXERCISES, DEFAULT_SETTINGS } from '../data/defaultProgram';
import { DEFAULT_SCHEDULE } from '../data/defaultSchedule';
import type {
  AppDataBackup,
  AppSettings,
  Exercise,
  PlannedSession,
  WorkoutLog,
} from '../types';

const KEYS = {
  exercises: 'fysio_exercises_v1',
  logs: 'fysio_logs_v1',
  settings: 'fysio_settings_v1',
  schedule: 'fysio_schedule_v1',
  programVersion: 'fysio_program_version_v1',
} as const;

const CURRENT_PROGRAM_VERSION = 5;

/** Built-in exercises introduced in each program revision for one-time migration into existing localStorage */
const PROGRAM_MIGRATIONS: Record<number, string[]> = {
  2: ['dynamic-hamstring-stretch'],
  3: ['single-leg-calf-raise'],
};

function safeParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadExercises(): Exercise[] {
  const saved = safeParse<Exercise[] | null>(localStorage.getItem(KEYS.exercises), null);
  if (!Array.isArray(saved) || saved.length === 0) {
    localStorage.setItem(KEYS.programVersion, String(CURRENT_PROGRAM_VERSION));
    return structuredClone(DEFAULT_EXERCISES);
  }

  const storedVersion = Number(localStorage.getItem(KEYS.programVersion) ?? '1') || 1;
  if (storedVersion < CURRENT_PROGRAM_VERSION) {
    const merged = [...saved];
    for (let v = storedVersion + 1; v <= CURRENT_PROGRAM_VERSION; v++) {
      const idsToAdd = PROGRAM_MIGRATIONS[v] ?? [];
      for (const id of idsToAdd) {
        if (!merged.some((e) => e.id === id)) {
          const defaultExercise = DEFAULT_EXERCISES.find((e) => e.id === id);
          if (defaultExercise) {
            const copy = structuredClone(defaultExercise);
            // Keep hamstring stretch at the end when inserting new strength exercises
            const stretchIndex = merged.findIndex(
              (e) => e.id === 'dynamic-hamstring-stretch'
            );
            if (id === 'single-leg-calf-raise' && stretchIndex !== -1) {
              merged.splice(stretchIndex, 0, copy);
            } else {
              merged.push(copy);
            }
          }
        }
      }

      // v4: update bear-to-crab to 60s and dynamic-hamstring-stretch to 4s/rep (80s)
      if (v === 4) {
        for (let i = 0; i < merged.length; i++) {
          if (merged[i].id === 'bear-to-crab' && merged[i].durationSeconds === 45) {
            merged[i] = { ...merged[i], durationSeconds: 60 };
          }
          if (
            merged[i].id === 'dynamic-hamstring-stretch' &&
            merged[i].secondsPerRep === 3
          ) {
            merged[i] = {
              ...merged[i],
              secondsPerRep: 4,
              durationSeconds: merged[i].reps * 4,
              note: '1 set · 20 repetitioner per ben (4 sek/rep). Mjuk dynamisk rörlighet utan att tvinga in i smärta.',
            };
          }
        }
      }

      // v5: enrich wall-single-leg-squat technique cues
      if (v === 5) {
        const defaultWallSquat = DEFAULT_EXERCISES.find(
          (e) => e.id === 'wall-single-leg-squat'
        );
        if (defaultWallSquat) {
          for (let i = 0; i < merged.length; i++) {
            if (merged[i].id === 'wall-single-leg-squat') {
              merged[i] = {
                ...merged[i],
                cues: [...defaultWallSquat.cues],
              };
            }
          }
        }
      }
    }
    localStorage.setItem(KEYS.exercises, JSON.stringify(merged));
    localStorage.setItem(KEYS.programVersion, String(CURRENT_PROGRAM_VERSION));
    return merged;
  }

  return saved;
}

export function saveExercises(exercises: Exercise[]): void {
  localStorage.setItem(KEYS.exercises, JSON.stringify(exercises));
}

export function loadLogs(): WorkoutLog[] {
  const saved = safeParse<WorkoutLog[]>(localStorage.getItem(KEYS.logs), []);
  return Array.isArray(saved) ? saved : [];
}

export function saveLogs(logs: WorkoutLog[]): void {
  localStorage.setItem(KEYS.logs, JSON.stringify(logs));
}

export function loadSettings(): AppSettings {
  const saved = safeParse<Partial<AppSettings>>(localStorage.getItem(KEYS.settings), {});
  return { ...DEFAULT_SETTINGS, ...saved };
}

export function saveSettings(settings: AppSettings): void {
  localStorage.setItem(KEYS.settings, JSON.stringify(settings));
}

export function loadSchedule(): PlannedSession[] {
  const saved = safeParse<PlannedSession[] | null>(
    localStorage.getItem(KEYS.schedule),
    null
  );
  if (!Array.isArray(saved) || saved.length === 0) {
    return structuredClone(DEFAULT_SCHEDULE);
  }
  return saved;
}

export function saveSchedule(schedule: PlannedSession[]): void {
  localStorage.setItem(KEYS.schedule, JSON.stringify(schedule));
}

export function createBackupPayload(
  exercises: Exercise[],
  logs: WorkoutLog[],
  settings: AppSettings,
  schedule: PlannedSession[]
): AppDataBackup {
  return {
    version: 2,
    exportedAt: new Date().toISOString(),
    exercises,
    logs,
    settings,
    schedule,
  };
}

export function parseBackupPayload(jsonString: string): AppDataBackup {
  const parsed = JSON.parse(jsonString) as Partial<AppDataBackup>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Filen innehåller inte giltig JSON-data.');
  }
  if (!Array.isArray(parsed.exercises) || !Array.isArray(parsed.logs)) {
    throw new Error('Backup-filen saknar övningar eller träningshistorik.');
  }
  return {
    version: parsed.version ?? 1,
    exportedAt: parsed.exportedAt ?? new Date().toISOString(),
    exercises: parsed.exercises,
    logs: parsed.logs,
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    schedule: Array.isArray(parsed.schedule) ? parsed.schedule : undefined,
  };
}
