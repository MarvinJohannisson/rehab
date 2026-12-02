import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronRight,
  Clock,
  Coffee,
  Dumbbell,
  Footprints,
  Layers,
  Play,
  Plus,
  Settings,
} from 'lucide-react';
import { SCHEDULE_PERIOD } from '../data/defaultSchedule';
import type { AppSettings, Exercise, PlannedSession, WorkoutLog } from '../types';
import {
  addDaysToDateKey,
  countSessionsThisWeek,
  formatDurationMinutes,
  formatKm,
  formatSwedishDate,
  getLogType,
  getWeekdayShort,
  parseLocalDateKey,
  sumRunKmThisWeek,
  toLocalDateKey,
} from '../utils/dateUtils';
import {
  buildPlannedSets,
  estimateWorkoutDurationSeconds,
} from '../utils/workoutBuilder';

interface Props {
  exercises: Exercise[];
  logs: WorkoutLog[];
  schedule: PlannedSession[];
  settings: AppSettings;
  onStartWorkout: () => void;
  onOpenRunModal: (dateKey: string, plannedDistanceKm?: number) => void;
  onOpenExercisesTab: () => void;
  onOpenScheduleForDate: (dateKey?: string) => void;
  onOpenSettings: () => void;
}

export const TodayView: React.FC<Props> = ({
  exercises,
  logs,
  schedule,
  settings,
  onStartWorkout,
  onOpenRunModal,
  onOpenExercisesTab,
  onOpenScheduleForDate,
  onOpenSettings,
}) => {
  const [todayKey] = useState(() => toLocalDateKey());

  const scheduleByDate = useMemo(() => {
    const map = new Map<string, PlannedSession>();
    for (const item of schedule) {
      map.set(item.date, item);
    }
    return map;
  }, [schedule]);

  const todayPlan = scheduleByDate.get(todayKey);
  const tomorrowKey = useMemo(() => addDaysToDateKey(todayKey, 1), [todayKey]);
  const tomorrowPlan = scheduleByDate.get(tomorrowKey);

  const activeExercises = useMemo(
    () => exercises.filter((e) => e.enabled && e.sets > 0),
    [exercises]
  );

  const plannedSets = useMemo(
    () => buildPlannedSets(exercises, settings.interleaveLegCore),
    [exercises, settings.interleaveLegCore]
  );

  const estimatedSeconds = useMemo(
    () => estimateWorkoutDurationSeconds(exercises, settings),
    [exercises, settings]
  );

  const fysioThisWeek = useMemo(
    () => countSessionsThisWeek(logs, 'fysio'),
    [logs]
  );
  const runsThisWeek = useMemo(
    () => countSessionsThisWeek(logs, 'run'),
    [logs]
  );
  const runKmThisWeek = useMemo(() => sumRunKmThisWeek(logs), [logs]);

  const todayLogs = useMemo(
    () => logs.filter((l) => l.date === todayKey),
    [logs, todayKey]
  );
  const fysioDoneToday = todayLogs.some((l) => getLogType(l) === 'fysio');
  const todayRuns = todayLogs.filter((l) => getLogType(l) === 'run');
  const todayRunKm = todayRuns.reduce((sum, l) => sum + (l.distanceKm ?? 0), 0);

  const upcomingDays = useMemo(() => {
    const logsByDate = new Map<string, WorkoutLog[]>();
    for (const log of logs) {
      const arr = logsByDate.get(log.date) ?? [];
      arr.push(log);
      logsByDate.set(log.date, arr);
    }

    return Array.from({ length: 7 }, (_, i) => {
      const dateKey = addDaysToDateKey(todayKey, i);
      const plan = scheduleByDate.get(dateKey);
      const dayLogs = logsByDate.get(dateKey) ?? [];
      const hasFysioLog = dayLogs.some((l) => getLogType(l) === 'fysio');
      const hasRunLog = dayLogs.some((l) => getLogType(l) === 'run');
      const isDone =
        (plan?.type === 'fysio' && hasFysioLog) ||
        (plan?.type === 'run' && hasRunLog) ||
        (!plan && dayLogs.length > 0);

      return {
        dateKey,
        dayNumber: parseLocalDateKey(dateKey).getDate(),
        weekday: i === 0 ? 'Idag' : getWeekdayShort(dateKey),
        isToday: i === 0,
        plan,
        isDone,
      };
    });
  }, [todayKey, scheduleByDate, logs]);

  const formatTomorrowPreview = (plan?: PlannedSession): string | null => {
    if (!plan) return null;
    if (plan.type === 'fysio') return 'Imorgon: Fysiopass';
    if (plan.type === 'run') {
      return `Imorgon: Löpning ${formatKm(plan.targetDistanceKm ?? 7)}`;
    }
    return 'Imorgon: Vilodag';
  };

  // Strip the trailing year for a cleaner daily eyebrow (e.g. "Onsdag 2 december")
  const todayEyebrow = formatSwedishDate(todayKey).replace(/\s+\d{4}$/, '');
  const beforeScheduleStart = todayKey < SCHEDULE_PERIOD.start;

  return (
    <main className="app-shell">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">{todayEyebrow}</p>
          <h1 className="page-title">Idag</h1>
        </div>
        <button
          id="btn-open-settings"
          type="button"
          className="icon-btn"
          aria-label="Inställningar"
          onClick={onOpenSettings}
        >
          <Settings size={19} />
        </button>
      </header>

      {/* =======================================================
          1. CONTEXT-AWARE HERO CARD (Fysio / Löpning / Vila)
         ======================================================= */}
      {todayPlan?.type === 'run' ? (
        <section className="hero-session-card hero-run" aria-label="Dagens löppass">
          <div className="hero-top">
            <div>
              <p className="hero-kicker">
                {todayRuns.length > 0 ? 'Löppass klart idag' : 'Dagens schema · Löpning'}
              </p>
              <h2 className="hero-title">
                {todayRuns.length > 0
                  ? `Bra sprunget! (${formatKm(todayRunKm)})`
                  : `Löpning ${formatKm(todayPlan.targetDistanceKm ?? 7)}`}
              </h2>
            </div>
            <span className="hero-badge-icon">
              <Footprints size={22} />
            </span>
          </div>

          <div className="hero-metrics">
            {todayPlan.note && (
              <span className="hero-metric-chip">{todayPlan.note}</span>
            )}
            {fysioDoneToday && (
              <span className="hero-metric-chip">
                <Check size={13} />
                Fysio klart
              </span>
            )}
            {formatTomorrowPreview(tomorrowPlan) && (
              <span className="hero-metric-chip">
                {formatTomorrowPreview(tomorrowPlan)}
              </span>
            )}
          </div>

          <div className="hero-actions-stack">
            <button
              id="btn-log-run-hero"
              type="button"
              className="btn btn-hero btn-hero-run"
              onClick={() => onOpenRunModal(todayKey, todayPlan.targetDistanceKm ?? 7)}
            >
              <Footprints size={18} />
              {todayRuns.length > 0
                ? 'Logga ett löppass till'
                : `Logga ${formatKm(todayPlan.targetDistanceKm ?? 7)}`}
            </button>

            <button
              type="button"
              className="btn btn-hero-ghost"
              disabled={plannedSets.length === 0}
              onClick={onStartWorkout}
            >
              <Play size={14} fill="currentColor" />
              {fysioDoneToday ? 'Kör ett fysiopass till' : 'Starta fysiopass också'}
            </button>
          </div>
        </section>
      ) : todayPlan?.type === 'rest' ? (
        <section className="hero-session-card hero-rest" aria-label="Vilodag">
          <div className="hero-top">
            <div>
              <p className="hero-kicker">Dagens schema · Vilodag</p>
              <h2 className="hero-title">Vilodag</h2>
            </div>
            <span className="hero-badge-icon hero-badge-rest">
              <Coffee size={22} />
            </span>
          </div>

          <div className="hero-metrics">
            {todayPlan.note && (
              <span className="hero-metric-chip hero-chip-rest">{todayPlan.note}</span>
            )}
            {formatTomorrowPreview(tomorrowPlan) && (
              <span className="hero-metric-chip hero-chip-rest">
                {formatTomorrowPreview(tomorrowPlan)}
              </span>
            )}
            {fysioDoneToday && (
              <span className="hero-metric-chip hero-chip-rest">
                <Check size={13} />
                Fysio klart
              </span>
            )}
            {todayRuns.length > 0 && (
              <span className="hero-metric-chip hero-chip-rest">
                <Check size={13} />
                {formatKm(todayRunKm)} klart
              </span>
            )}
          </div>

          <div className="hero-rest-actions">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              style={{ flex: 1 }}
              disabled={plannedSets.length === 0}
              onClick={onStartWorkout}
            >
              <Play size={14} fill="currentColor" />
              Starta fysio
            </button>
            <button
              type="button"
              className="btn btn-run-soft btn-sm"
              style={{ flex: 1 }}
              onClick={() => onOpenRunModal(todayKey, 7)}
            >
              <Footprints size={14} />
              Logga löppass
            </button>
          </div>
        </section>
      ) : (
        <section className="hero-session-card" aria-label="Starta dagens fysiopass">
          <div className="hero-top">
            <div>
              <p className="hero-kicker">
                {fysioDoneToday
                  ? 'Fysiopass klart idag'
                  : beforeScheduleStart
                    ? 'Schemat startar imorgon (3 dec)'
                    : 'Dagens schema · Fysio'}
              </p>
              <h2 className="hero-title">
                {fysioDoneToday ? 'Bra jobbat idag!' : 'Fysiopass'}
              </h2>
            </div>
            <span className="hero-badge-icon">
              <Dumbbell size={22} />
            </span>
          </div>

          <div className="hero-metrics">
            <span className="hero-metric-chip">
              <Clock size={14} />
              Ca {formatDurationMinutes(estimatedSeconds)}
            </span>
            <span className="hero-metric-chip">
              <Layers size={14} />
              {activeExercises.length} övningar
            </span>
            {todayPlan?.note && (
              <span className="hero-metric-chip">{todayPlan.note}</span>
            )}
            {todayRuns.length > 0 && (
              <span className="hero-metric-chip">
                <Check size={13} />
                Löpning {formatKm(todayRunKm)}
              </span>
            )}
          </div>

          <div className="hero-actions-stack">
            <button
              id="btn-start-workout"
              type="button"
              className="btn btn-hero"
              disabled={plannedSets.length === 0}
              onClick={onStartWorkout}
            >
              <Play size={18} fill="currentColor" />
              {fysioDoneToday ? 'Kör ett fysiopass till' : 'Starta fysiopass'}
            </button>

            <button
              id="btn-log-run-secondary"
              type="button"
              className="btn btn-hero-ghost"
              onClick={() => onOpenRunModal(todayKey, 7)}
            >
              <Plus size={15} />
              Logga löppass
            </button>
          </div>
        </section>
      )}

      {/* =======================================================
          2. COMPACT WEEKLY PROGRESS (Fysio + Löpning)
         ======================================================= */}
      <section className="week-progress-card" aria-label="Veckans framsteg">
        <div className="week-progress-col">
          <div className="week-progress-head">
            <span className="week-progress-label">Fysio · vecka</span>
            <strong className="week-progress-count">
              {fysioThisWeek}/{settings.weeklyGoal}
            </strong>
          </div>
          <div className="week-progress-dots">
            {Array.from({ length: Math.max(1, settings.weeklyGoal) }).map((_, i) => (
              <span
                key={i}
                className={`progress-dot fysio ${i < fysioThisWeek ? 'filled' : ''}`}
              />
            ))}
          </div>
        </div>

        <div className="week-progress-divider" aria-hidden="true" />

        <div className="week-progress-col">
          <div className="week-progress-head">
            <span className="week-progress-label">Löpning · vecka</span>
            <strong className="week-progress-count">
              {runsThisWeek}/{settings.weeklyRunGoal}
            </strong>
          </div>
          <div className="week-progress-dots-wrap">
            <div className="week-progress-dots">
              {Array.from({ length: Math.max(1, settings.weeklyRunGoal) }).map((_, i) => (
                <span
                  key={i}
                  className={`progress-dot run ${i < runsThisWeek ? 'filled' : ''}`}
                />
              ))}
            </div>
            {runKmThisWeek > 0 && (
              <span className="week-km-pill">{formatKm(runKmThisWeek)}</span>
            )}
          </div>
        </div>
      </section>

      {/* =======================================================
          3. UPCOMING 7 DAYS STRIP
         ======================================================= */}
      <section aria-label="Kommande dagar">
        <div className="section-head">
          <h2 className="section-title">Kommande dagar</h2>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => onOpenScheduleForDate()}
          >
            Hela schemat
            <ChevronRight size={14} />
          </button>
        </div>

        <div className="upcoming-strip">
          {upcomingDays.map((day) => {
            const typeClass = day.plan?.type ?? 'none';
            const badgeText =
              day.plan?.type === 'fysio'
                ? 'Fysio'
                : day.plan?.type === 'run'
                  ? `${day.plan.targetDistanceKm ?? 7} km`
                  : day.plan?.type === 'rest'
                    ? 'Vila'
                    : '—';

            return (
              <button
                key={day.dateKey}
                type="button"
                className={[
                  'upcoming-day-pill',
                  `plan-${typeClass}`,
                  day.isToday ? 'is-today' : '',
                  day.isDone ? 'is-done' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => onOpenScheduleForDate(day.dateKey)}
              >
                <span className="upcoming-weekday">{day.weekday}</span>
                <span className="upcoming-daynum">{day.dayNumber}</span>
                <span className={`upcoming-tag tag-${typeClass}`}>
                  {day.isDone && <Check size={10} strokeWidth={3} />}
                  {badgeText}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Subtle 1-row link to exercise guide */}
      <button
        type="button"
        className="quiet-link-row"
        onClick={onOpenExercisesTab}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
          <Dumbbell size={16} color="var(--accent-pine)" />
          <span>Se fysioprogrammet ({activeExercises.length} övningar)</span>
        </span>
        <ChevronRight size={16} color="var(--ink-tertiary)" />
      </button>
    </main>
  );
};
