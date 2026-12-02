import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Footprints,
  Play,
  Plus,
  Settings,
  Trash2,
  X,
} from 'lucide-react';
import { FEELING_META } from '../data/defaultProgram';
import { SCHEDULE_PERIOD } from '../data/defaultSchedule';
import type {
  AppSettings,
  Exercise,
  PlannedActivityType,
  PlannedSession,
  WorkoutLog,
} from '../types';
import {
  countSessionsThisWeek,
  formatDurationMinutes,
  formatKm,
  formatShortDateLabel,
  formatSwedishDate,
  getIsoWeekNumber,
  getLogType,
  parseLocalDateKey,
  startOfIsoWeek,
  sumRunKmInRange,
  toLocalDateKey,
} from '../utils/dateUtils';
import { estimateWorkoutDurationSeconds } from '../utils/workoutBuilder';

interface Props {
  logs: WorkoutLog[];
  exercises: Exercise[];
  schedule: PlannedSession[];
  settings: AppSettings;
  initialFocusDate?: string;
  onAddLog: (log: WorkoutLog) => void;
  onDeleteLog: (id: string) => void;
  onOpenRunModal: (dateKey: string, plannedDistanceKm?: number) => void;
  onStartWorkout: () => void;
  onUpdateDayPlan: (
    dateKey: string,
    type: PlannedActivityType,
    targetDistanceKm?: number
  ) => void;
  onOpenSettings: () => void;
}

interface WeekGroup {
  weekKey: string;
  weekNumber: number;
  items: PlannedSession[];
  plannedFysio: number;
  plannedKm: number;
  isCurrent: boolean;
  isPast: boolean;
}

export const ScheduleView: React.FC<Props> = ({
  logs,
  exercises,
  schedule,
  settings,
  initialFocusDate,
  onAddLog,
  onDeleteLog,
  onOpenRunModal,
  onStartWorkout,
  onUpdateDayPlan,
  onOpenSettings,
}) => {
  const [todayKey] = useState(() => toLocalDateKey());
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(
    () => initialFocusDate ?? null
  );
  const [showPastWeeks, setShowPastWeeks] = useState(false);

  const currentWeekStartKey = useMemo(
    () => toLocalDateKey(startOfIsoWeek(parseLocalDateKey(todayKey))),
    [todayKey]
  );

  const logsByDate = useMemo(() => {
    const map = new Map<string, WorkoutLog[]>();
    for (const log of logs) {
      const existing = map.get(log.date) ?? [];
      existing.push(log);
      map.set(log.date, existing);
    }
    return map;
  }, [logs]);

  const scheduleByDate = useMemo(() => {
    const map = new Map<string, PlannedSession>();
    for (const item of schedule) {
      map.set(item.date, item);
    }
    return map;
  }, [schedule]);

  const fysioThisWeek = useMemo(
    () => countSessionsThisWeek(logs, 'fysio'),
    [logs]
  );
  const runsThisWeek = useMemo(
    () => countSessionsThisWeek(logs, 'run'),
    [logs]
  );

  const totalPlannedKm = useMemo(
    () =>
      schedule.reduce(
        (sum, s) => sum + (s.type === 'run' ? (s.targetDistanceKm ?? 7) : 0),
        0
      ),
    [schedule]
  );

  const loggedPeriodKm = useMemo(
    () => sumRunKmInRange(logs, SCHEDULE_PERIOD.start, SCHEDULE_PERIOD.end),
    [logs]
  );

  const estimatedFysioSec = useMemo(
    () => estimateWorkoutDurationSeconds(exercises, settings),
    [exercises, settings]
  );

  const { activeWeeks, pastWeeks } = useMemo(() => {
    const sorted = [...schedule].sort((a, b) => a.date.localeCompare(b.date));
    const groups = new Map<string, WeekGroup>();

    for (const item of sorted) {
      const d = parseLocalDateKey(item.date);
      const weekKey = toLocalDateKey(startOfIsoWeek(d));
      let group = groups.get(weekKey);
      if (!group) {
        group = {
          weekKey,
          weekNumber: getIsoWeekNumber(d),
          items: [],
          plannedFysio: 0,
          plannedKm: 0,
          isCurrent: weekKey === currentWeekStartKey,
          isPast: weekKey < currentWeekStartKey,
        };
        groups.set(weekKey, group);
      }
      group.items.push(item);
      if (item.type === 'fysio') group.plannedFysio += 1;
      if (item.type === 'run') group.plannedKm += item.targetDistanceKm ?? 7;
    }

    const all = Array.from(groups.values());
    return {
      activeWeeks: all.filter((w) => !w.isPast),
      pastWeeks: all.filter((w) => w.isPast),
    };
  }, [schedule, currentWeekStartKey]);

  const handleQuickLogFysio = (dateKey: string) => {
    const activeSummary = exercises
      .filter((ex) => ex.enabled)
      .map((ex) => ({
        exerciseId: ex.id,
        name: ex.name,
        category: ex.category,
        setsCompleted: ex.sets,
      }));

    const newLog: WorkoutLog = {
      id: `log-manual-${Date.now()}`,
      type: 'fysio',
      date: dateKey,
      completedAt: new Date().toISOString(),
      durationSeconds: Math.max(60, estimatedFysioSec),
      exercises: activeSummary,
      feeling: 'good',
      manual: true,
    };
    onAddLog(newLog);
  };

  const renderWeekCard = (week: WeekGroup) => (
    <article key={week.weekKey} className="card schedule-week-card">
      <div className="schedule-week-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <h2 className="section-title" style={{ fontSize: 15.5 }}>
            Vecka {week.weekNumber}
          </h2>
          {week.isCurrent && (
            <span className="current-week-badge">Denna vecka</span>
          )}
        </div>
        <span className="field-hint">
          {week.plannedFysio} fysio · {week.plannedKm} km
        </span>
      </div>

      <div className="schedule-rows">
        {week.items.map((item) => {
          const dayLogs = logsByDate.get(item.date) ?? [];
          const fysioDone = dayLogs.some((l) => getLogType(l) === 'fysio');
          const runLogs = dayLogs.filter((l) => getLogType(l) === 'run');
          const runDone = runLogs.length > 0;
          const loggedKm = runLogs.reduce((s, l) => s + (l.distanceKm ?? 0), 0);
          const isToday = item.date === todayKey;
          const isPlannedDone =
            (item.type === 'fysio' && fysioDone) ||
            (item.type === 'run' && runDone);

          return (
            <div
              key={item.id}
              className={`schedule-day-row ${isToday ? 'is-today' : ''} ${
                isPlannedDone ? 'is-completed' : ''
              }`}
              onClick={() => setSelectedDayKey(item.date)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedDayKey(item.date);
                }
              }}
            >
              <span className="schedule-row-date">
                {formatShortDateLabel(item.date)}
              </span>

              <div className="schedule-row-main">
                <span className={`schedule-pill pill-${item.type}`}>
                  {item.type === 'fysio'
                    ? 'Fysio'
                    : item.type === 'run'
                      ? `Löp ${item.targetDistanceKm ?? 7} km`
                      : 'Vila'}
                </span>
                {item.note && (
                  <span className="schedule-row-note">{item.note}</span>
                )}
              </div>

              <div
                className="schedule-row-status"
                onClick={(e) => e.stopPropagation()}
              >
                {isPlannedDone ? (
                  <span
                    className={`done-chip ${
                      item.type === 'run' ? 'done-run' : 'done-fysio'
                    }`}
                  >
                    <Check size={12} strokeWidth={3} />
                    {item.type === 'run' ? formatKm(loggedKm) : 'Klart'}
                  </span>
                ) : item.type === 'run' ? (
                  <button
                    type="button"
                    className="btn btn-run-soft btn-xs"
                    onClick={() =>
                      onOpenRunModal(item.date, item.targetDistanceKm ?? 7)
                    }
                  >
                    Logga
                  </button>
                ) : item.type === 'fysio' && isToday ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-xs"
                    onClick={onStartWorkout}
                  >
                    Starta
                  </button>
                ) : (fysioDone || runDone) ? (
                  <span className="done-chip done-fysio">
                    <Check size={12} strokeWidth={3} />
                    {runDone ? formatKm(loggedKm) : 'Fysio'}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </article>
  );

  const selectedPlan = selectedDayKey ? scheduleByDate.get(selectedDayKey) : undefined;
  const selectedLogs = selectedDayKey ? (logsByDate.get(selectedDayKey) ?? []) : [];

  return (
    <main className="app-shell">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">{SCHEDULE_PERIOD.label}</p>
          <h1 className="page-title">Schema</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            id="btn-quick-log-run"
            type="button"
            className="btn btn-run btn-sm"
            onClick={() => onOpenRunModal(todayKey, 7)}
          >
            <Plus size={15} />
            Löppass
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label="Inställningar"
            onClick={onOpenSettings}
          >
            <Settings size={19} />
          </button>
        </div>
      </header>

      {/* Top Metrics */}
      <section className="stats-grid" aria-label="Sammanfattning">
        <div className="stat-tile">
          <span className="stat-value" style={{ color: 'var(--accent-pine-dark)' }}>
            {fysioThisWeek}/{settings.weeklyGoal}
          </span>
          <span className="stat-label">Fysio / v</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value" style={{ color: 'var(--accent-fjord)' }}>
            {runsThisWeek}/{settings.weeklyRunGoal}
          </span>
          <span className="stat-label">Löpning / v</span>
        </div>
        <div className="stat-tile">
          <span className="stat-value">
            {formatKm(loggedPeriodKm).replace(' km', '')}
          </span>
          <span className="stat-label">av {totalPlannedKm} km</span>
        </div>
      </section>

      {/* Current & Upcoming Weeks */}
      <section className="schedule-weeks-list" aria-label="Aktuella och kommande veckor">
        {activeWeeks.map(renderWeekCard)}
      </section>

      {/* Collapsed Past Weeks (appears automatically once a week has passed) */}
      {pastWeeks.length > 0 && (
        <section aria-label="Tidigare veckor">
          <button
            type="button"
            className="quiet-link-row"
            style={{ width: '100%' }}
            onClick={() => setShowPastWeeks((v) => !v)}
          >
            <span>
              Tidigare veckor ({pastWeeks.length}{' '}
              {pastWeeks.length === 1 ? 'vecka' : 'veckor'})
            </span>
            {showPastWeeks ? (
              <ChevronUp size={16} color="var(--ink-secondary)" />
            ) : (
              <ChevronDown size={16} color="var(--ink-secondary)" />
            )}
          </button>

          {showPastWeeks && (
            <div className="schedule-weeks-list" style={{ marginTop: 12 }}>
              {[...pastWeeks].reverse().map(renderWeekCard)}
            </div>
          )}
        </section>
      )}

      {/* =======================================================
          DAY DETAIL & QUICK-EDIT SHEET (Opens on tapping any day)
         ======================================================= */}
      {selectedDayKey && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Detaljer för dag"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedDayKey(null);
          }}
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <div>
                <h2 className="section-title" style={{ fontSize: 17 }}>
                  {formatSwedishDate(selectedDayKey).replace(/\s+\d{4}$/, '')}
                </h2>
                {selectedPlan?.note && (
                  <p className="field-hint" style={{ marginTop: 2 }}>
                    {selectedPlan.note}
                  </p>
                )}
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Stäng"
                onClick={() => setSelectedDayKey(null)}
              >
                <X size={18} />
              </button>
            </div>

            <div className="modal-body">
              {/* 1-Tap Plan Switcher */}
              <div className="field">
                <span className="field-label">Plan för dagen</span>
                <div className="plan-editor-row" style={{ marginBottom: 0 }}>
                  <button
                    type="button"
                    className={`preset-chip ${
                      selectedPlan?.type === 'fysio' ? 'active' : ''
                    }`}
                    onClick={() => onUpdateDayPlan(selectedDayKey, 'fysio')}
                  >
                    Fysio
                  </button>
                  <button
                    type="button"
                    className={`preset-chip ${
                      selectedPlan?.type === 'run' &&
                      (selectedPlan.targetDistanceKm ?? 7) === 7
                        ? 'active-run'
                        : ''
                    }`}
                    onClick={() => onUpdateDayPlan(selectedDayKey, 'run', 7)}
                  >
                    Löp 7 km
                  </button>
                  <button
                    type="button"
                    className={`preset-chip ${
                      selectedPlan?.type === 'run' &&
                      selectedPlan.targetDistanceKm === 10
                        ? 'active-run'
                        : ''
                    }`}
                    onClick={() => onUpdateDayPlan(selectedDayKey, 'run', 10)}
                  >
                    Löp 10 km
                  </button>
                  <button
                    type="button"
                    className={`preset-chip ${
                      selectedPlan?.type === 'rest' ? 'active' : ''
                    }`}
                    onClick={() => onUpdateDayPlan(selectedDayKey, 'rest')}
                  >
                    Vila
                  </button>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="day-actions-row">
                <button
                  type="button"
                  className="btn btn-run-soft btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => {
                    const targetKm =
                      selectedPlan?.type === 'run'
                        ? (selectedPlan.targetDistanceKm ?? 7)
                        : 7;
                    const dateToLog = selectedDayKey;
                    setSelectedDayKey(null);
                    onOpenRunModal(dateToLog, targetKm);
                  }}
                >
                  <Footprints size={14} />
                  Logga löppass
                </button>

                {selectedDayKey === todayKey ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => {
                      setSelectedDayKey(null);
                      onStartWorkout();
                    }}
                  >
                    <Play size={14} fill="currentColor" />
                    Starta fysio
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => handleQuickLogFysio(selectedDayKey)}
                  >
                    <Check size={14} />
                    Fysio klart
                  </button>
                )}
              </div>

              {/* Completed Logs for this Day */}
              <div className="field">
                <span className="field-label">Loggade pass</span>
                {selectedLogs.length === 0 ? (
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                    Inget pass loggat denna dag ännu.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {selectedLogs.map((log) => {
                      const isRun = getLogType(log) === 'run';
                      const feelingMeta = FEELING_META[log.feeling];

                      return (
                        <div
                          key={log.id}
                          className="card-subtle"
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8,
                          }}
                        >
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              flexWrap: 'wrap',
                            }}
                          >
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 7,
                                flexWrap: 'wrap',
                              }}
                            >
                              {isRun ? (
                                <span className="session-type-pill type-run">
                                  <Footprints size={12} />
                                  {formatKm(log.distanceKm ?? 0)}
                                </span>
                              ) : (
                                <span className="session-type-pill type-fysio">
                                  <Dumbbell size={12} />
                                  Fysio
                                </span>
                              )}

                              <span className="feeling-badge">
                                <span
                                  className={`calendar-feeling-dot ${feelingMeta.colorClass}`}
                                />
                                {feelingMeta.shortLabel}
                              </span>

                              {!isRun && log.durationSeconds > 0 && (
                                <span className="meta-pill">
                                  <Clock size={12} />
                                  {formatDurationMinutes(log.durationSeconds)}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              className="icon-btn"
                              style={{
                                width: 32,
                                height: 32,
                                color: 'var(--accent-clay)',
                              }}
                              aria-label="Ta bort loggat pass"
                              onClick={() => {
                                if (
                                  window.confirm('Ta bort det här loggade passet?')
                                ) {
                                  onDeleteLog(log.id);
                                }
                              }}
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>

                          {log.notes && (
                            <p
                              style={{
                                fontSize: 13,
                                color: 'var(--ink-primary)',
                                fontStyle: 'italic',
                              }}
                            >
                              “{log.notes}”
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
