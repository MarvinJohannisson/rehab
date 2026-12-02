import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Dumbbell,
  Footprints,
  Pencil,
  Play,
  Plus,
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
  SessionFeeling,
  WorkoutLog,
} from '../types';
import {
  buildMonthGrid,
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
  SWEDISH_MONTHS,
  SWEDISH_WEEKDAYS_SHORT,
  toLocalDateKey,
} from '../utils/dateUtils';

interface Props {
  logs: WorkoutLog[];
  exercises: Exercise[];
  schedule: PlannedSession[];
  settings: AppSettings;
  initialSelectedDate?: string;
  initialSubView?: ScheduleSubView;
  onAddLog: (log: WorkoutLog) => void;
  onDeleteLog: (id: string) => void;
  onOpenRunModal: (dateKey: string, plannedDistanceKm?: number) => void;
  onStartWorkout: () => void;
  onUpdateDayPlan: (
    dateKey: string,
    type: PlannedActivityType,
    targetDistanceKm?: number
  ) => void;
}

type ScheduleSubView = 'calendar' | 'list';

export const CalendarView: React.FC<Props> = ({
  logs,
  exercises,
  schedule,
  settings,
  initialSelectedDate,
  initialSubView = 'calendar',
  onAddLog,
  onDeleteLog,
  onOpenRunModal,
  onStartWorkout,
  onUpdateDayPlan,
}) => {
  const [todayKey] = useState(() => toLocalDateKey());
  const startDateObj = useMemo(
    () => parseLocalDateKey(initialSelectedDate || todayKey),
    [initialSelectedDate, todayKey]
  );

  const [subView, setSubView] = useState<ScheduleSubView>(initialSubView);
  const [viewYear, setViewYear] = useState(() => startDateObj.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => startDateObj.getMonth());
  const [selectedDate, setSelectedDate] = useState<string>(
    () => initialSelectedDate || todayKey
  );
  const [editingPlanDate, setEditingPlanDate] = useState<string | null>(null);
  const [showManualFysioModal, setShowManualFysioModal] = useState(false);

  // Manual fysio log form state
  const [manualDate, setManualDate] = useState<string>(() => todayKey);
  const [manualMinutes, setManualMinutes] = useState<number>(20);
  const [manualFeeling, setManualFeeling] = useState<SessionFeeling>('good');
  const [manualNotes, setManualNotes] = useState<string>('');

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

  const cells = useMemo(
    () => buildMonthGrid(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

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

  // Group schedule by ISO week for the "Hela schemat" list view
  const scheduleWeeks = useMemo(() => {
    const sorted = [...schedule].sort((a, b) => a.date.localeCompare(b.date));
    const groups = new Map<
      string,
      {
        weekKey: string;
        weekNumber: number;
        items: PlannedSession[];
        plannedFysio: number;
        plannedKm: number;
      }
    >();

    for (const item of sorted) {
      const d = parseLocalDateKey(item.date);
      const weekStartKey = toLocalDateKey(startOfIsoWeek(d));
      const weekNumber = getIsoWeekNumber(d);
      let group = groups.get(weekStartKey);
      if (!group) {
        group = {
          weekKey: weekStartKey,
          weekNumber,
          items: [],
          plannedFysio: 0,
          plannedKm: 0,
        };
        groups.set(weekStartKey, group);
      }
      group.items.push(item);
      if (item.type === 'fysio') group.plannedFysio += 1;
      if (item.type === 'run') group.plannedKm += item.targetDistanceKm ?? 7;
    }

    return Array.from(groups.values());
  }, [schedule]);

  const selectedLogs = logsByDate.get(selectedDate) ?? [];
  const selectedPlan = scheduleByDate.get(selectedDate);

  const selectDateAndShowMonth = (dateKey: string) => {
    const d = parseLocalDateKey(dateKey);
    setSelectedDate(dateKey);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setEditingPlanDate(null);
  };

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleManualFysioSubmit = (e: React.FormEvent) => {
    e.preventDefault();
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
      date: manualDate,
      completedAt: new Date().toISOString(),
      durationSeconds: Math.max(60, Math.round(manualMinutes * 60)),
      exercises: activeSummary,
      feeling: manualFeeling,
      notes: manualNotes.trim() || undefined,
      manual: true,
    };

    onAddLog(newLog);
    selectDateAndShowMonth(manualDate);
    setManualNotes('');
    setShowManualFysioModal(false);
  };

  const openManualFysioForDate = (dateKey: string) => {
    setManualDate(dateKey);
    setShowManualFysioModal(true);
  };

  const renderPlanLabel = (plan?: PlannedSession): string => {
    if (!plan) return 'Inget planerat';
    if (plan.type === 'fysio') return 'Fysiopass';
    if (plan.type === 'run') return `Löpning ${formatKm(plan.targetDistanceKm ?? 7)}`;
    return 'Vilodag';
  };

  return (
    <main className="app-shell">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">{SCHEDULE_PERIOD.label}</p>
          <h1 className="page-title">Schema</h1>
        </div>
        <button
          id="btn-quick-log-run"
          type="button"
          className="btn btn-run btn-sm"
          onClick={() =>
            onOpenRunModal(
              selectedDate,
              selectedPlan?.type === 'run' ? selectedPlan.targetDistanceKm : 7
            )
          }
        >
          <Plus size={15} />
          Löppass
        </button>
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
          <span className="stat-value">{formatKm(loggedPeriodKm).replace(' km', '')}</span>
          <span className="stat-label">av {totalPlannedKm} km</span>
        </div>
      </section>

      {/* View Switcher */}
      <div className="segmented" role="tablist" aria-label="Välj vy">
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'calendar'}
          className={`segmented-btn ${subView === 'calendar' ? 'active' : ''}`}
          onClick={() => setSubView('calendar')}
        >
          Kalender
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'list'}
          className={`segmented-btn ${subView === 'list' ? 'active' : ''}`}
          onClick={() => setSubView('list')}
        >
          Hela schemat
        </button>
      </div>

      {subView === 'calendar' ? (
        <>
          {/* Monthly Calendar Card */}
          <section className="card" aria-label="Månadskalender">
            <div className="calendar-header">
              <button
                type="button"
                className="icon-btn"
                aria-label="Föregående månad"
                onClick={goPrevMonth}
              >
                <ChevronLeft size={19} />
              </button>
              <h2 className="calendar-month-title">
                {SWEDISH_MONTHS[viewMonth]} {viewYear}
              </h2>
              <button
                type="button"
                className="icon-btn"
                aria-label="Nästa månad"
                onClick={goNextMonth}
              >
                <ChevronRight size={19} />
              </button>
            </div>

            <div className="calendar-weekdays" aria-hidden="true">
              {SWEDISH_WEEKDAYS_SHORT.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>

            <div className="calendar-grid">
              {cells.map((cell) => {
                const dayLogs = logsByDate.get(cell.dateKey) ?? [];
                const plan = scheduleByDate.get(cell.dateKey);
                const hasFysioDone = dayLogs.some((l) => getLogType(l) === 'fysio');
                const hasRunDone = dayLogs.some((l) => getLogType(l) === 'run');
                const plannedFysio = plan?.type === 'fysio' && !hasFysioDone;
                const plannedRun = plan?.type === 'run' && !hasRunDone;
                const isSelected = cell.dateKey === selectedDate;
                const hasAnyDone = hasFysioDone || hasRunDone;

                return (
                  <button
                    key={cell.dateKey}
                    type="button"
                    className={[
                      'calendar-cell',
                      !cell.inCurrentMonth ? 'outside' : '',
                      cell.isToday ? 'today' : '',
                      hasAnyDone ? 'has-activity' : '',
                      isSelected ? 'selected' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    aria-label={`${cell.dateKey}${plan ? ` — ${renderPlanLabel(plan)}` : ''}`}
                    onClick={() => {
                      setSelectedDate(cell.dateKey);
                      setEditingPlanDate(null);
                    }}
                  >
                    <span>{cell.dayNumber}</span>
                    <span className="calendar-marker-row" aria-hidden="true">
                      {(hasFysioDone || plannedFysio) && (
                        <span
                          className={`cal-marker marker-fysio ${
                            hasFysioDone ? 'solid' : 'planned'
                          }`}
                        />
                      )}
                      {(hasRunDone || plannedRun) && (
                        <span
                          className={`cal-marker marker-run ${
                            hasRunDone ? 'solid' : 'planned'
                          }`}
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="calendar-legend" aria-hidden="true">
              <span className="legend-item">
                <span className="cal-marker marker-fysio solid" />
                Fysio klart
              </span>
              <span className="legend-item">
                <span className="cal-marker marker-run solid" />
                Löpning klar
              </span>
              <span className="legend-item">
                <span className="cal-marker marker-fysio planned" />
                Planerat
              </span>
            </div>
          </section>

          {/* Selected Day Details */}
          <section className="card" aria-label="Vald dag">
            <div className="section-head" style={{ marginBottom: 10 }}>
              <h2 className="section-title" style={{ fontSize: 16 }}>
                {formatSwedishDate(selectedDate)}
              </h2>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                style={{ flexShrink: 0, whiteSpace: 'nowrap' }}
                onClick={() =>
                  setEditingPlanDate(
                    editingPlanDate === selectedDate ? null : selectedDate
                  )
                }
              >
                <Pencil size={13} />
                {editingPlanDate === selectedDate ? 'Klar' : 'Ändra'}
              </button>
            </div>

            {/* Planned Activity Banner */}
            <div className={`day-plan-banner plan-${selectedPlan?.type ?? 'none'}`}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                {selectedPlan?.type === 'run' ? (
                  <Footprints size={16} />
                ) : selectedPlan?.type === 'fysio' ? (
                  <Dumbbell size={16} />
                ) : (
                  <Coffee size={16} />
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    {renderPlanLabel(selectedPlan)}
                  </div>
                  {selectedPlan?.note && (
                    <div style={{ fontSize: 12.5, opacity: 0.85 }}>
                      {selectedPlan.note}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Quick 1-Tap Plan Switcher */}
            {editingPlanDate === selectedDate && (
              <div className="plan-editor-row" aria-label="Ändra dagens plan">
                <button
                  type="button"
                  className={`preset-chip ${selectedPlan?.type === 'fysio' ? 'active' : ''}`}
                  onClick={() => {
                    onUpdateDayPlan(selectedDate, 'fysio');
                    setEditingPlanDate(null);
                  }}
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
                  onClick={() => {
                    onUpdateDayPlan(selectedDate, 'run', 7);
                    setEditingPlanDate(null);
                  }}
                >
                  Löp 7 km
                </button>
                <button
                  type="button"
                  className={`preset-chip ${
                    selectedPlan?.type === 'run' && selectedPlan.targetDistanceKm === 10
                      ? 'active-run'
                      : ''
                  }`}
                  onClick={() => {
                    onUpdateDayPlan(selectedDate, 'run', 10);
                    setEditingPlanDate(null);
                  }}
                >
                  Löp 10 km
                </button>
                <button
                  type="button"
                  className={`preset-chip ${selectedPlan?.type === 'rest' ? 'active' : ''}`}
                  onClick={() => {
                    onUpdateDayPlan(selectedDate, 'rest');
                    setEditingPlanDate(null);
                  }}
                >
                  Vila
                </button>
              </div>
            )}

            {/* Quick Log Actions for Selected Day */}
            <div className="day-actions-row">
              <button
                type="button"
                className="btn btn-run-soft btn-sm"
                style={{ flex: 1 }}
                onClick={() =>
                  onOpenRunModal(
                    selectedDate,
                    selectedPlan?.type === 'run' ? selectedPlan.targetDistanceKm : 7
                  )
                }
              >
                <Footprints size={14} />
                Logga löppass
              </button>
              {selectedDate === todayKey ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={onStartWorkout}
                >
                  <Play size={14} fill="currentColor" />
                  Starta fysio
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => openManualFysioForDate(selectedDate)}
                >
                  <Dumbbell size={14} />
                  Logga fysio
                </button>
              )}
            </div>

            {/* Completed Logs for Selected Day */}
            {selectedLogs.length === 0 ? (
              <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 12 }}>
                Inget pass loggat denna dag ännu.
              </p>
            ) : (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                  marginTop: 14,
                }}
              >
                {selectedLogs.map((log) => {
                  const feelingMeta = FEELING_META[log.feeling];
                  const isRun = getLogType(log) === 'run';

                  return (
                    <div
                      key={log.id}
                      className="card-subtle"
                      style={{ display: 'flex', flexDirection: 'column', gap: 9 }}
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
                              Löpning · {formatKm(log.distanceKm ?? 0)}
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
                          style={{ width: 32, height: 32, color: 'var(--accent-clay)' }}
                          aria-label="Ta bort loggat pass"
                          onClick={() => {
                            if (window.confirm('Ta bort det här loggade passet?')) {
                              onDeleteLog(log.id);
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>

                      {!isRun && log.exercises.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {log.exercises.map((ex) => (
                            <span key={ex.exerciseId} className="meta-pill">
                              {ex.name} · {ex.setsCompleted} set
                            </span>
                          ))}
                        </div>
                      )}

                      {log.notes && (
                        <p
                          style={{
                            fontSize: 13.5,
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
          </section>
        </>
      ) : (
        /* =======================================================
           FULL SCHEDULE LIST VIEW (Week-by-week, Dec 3 – Jan 10)
           ======================================================= */
        <section className="schedule-weeks-list" aria-label="Hela träningsschemat">
          {scheduleWeeks.map((week) => (
            <article key={week.weekKey} className="card schedule-week-card">
              <div className="schedule-week-head">
                <h2 className="section-title" style={{ fontSize: 15.5 }}>
                  Vecka {week.weekNumber}
                </h2>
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
                  const isCompleted =
                    (item.type === 'fysio' && fysioDone) ||
                    (item.type === 'run' && runDone);

                  return (
                    <div
                      key={item.id}
                      className={`schedule-day-row ${isToday ? 'is-today' : ''} ${
                        isCompleted ? 'is-completed' : ''
                      }`}
                      onClick={() => {
                        selectDateAndShowMonth(item.date);
                        setSubView('calendar');
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectDateAndShowMonth(item.date);
                          setSubView('calendar');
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
                        {isCompleted ? (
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
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            </article>
          ))}
        </section>
      )}

      {/* Manual Fysio Log Modal */}
      {showManualFysioModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowManualFysioModal(false);
          }}
        >
          <form className="modal-sheet" onSubmit={handleManualFysioSubmit}>
            <div className="modal-header">
              <h2 className="section-title">Logga fysiopass manuellt</h2>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setShowManualFysioModal(false)}
              >
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid-2">
                <div className="field">
                  <label htmlFor="manual-date" className="field-label">
                    Datum
                  </label>
                  <input
                    id="manual-date"
                    type="date"
                    className="input"
                    value={manualDate}
                    onChange={(e) => setManualDate(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="manual-mins" className="field-label">
                    Tid (minuter)
                  </label>
                  <input
                    id="manual-mins"
                    type="number"
                    min={1}
                    max={180}
                    className="input"
                    value={manualMinutes}
                    onChange={(e) => setManualMinutes(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="field">
                <span className="field-label">Hur kändes passet?</span>
                <div className="feeling-compact-grid">
                  {(Object.keys(FEELING_META) as SessionFeeling[]).map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={`feeling-pill-btn ${manualFeeling === key ? 'selected' : ''}`}
                      onClick={() => setManualFeeling(key)}
                    >
                      <span
                        className={`calendar-feeling-dot ${FEELING_META[key].colorClass}`}
                      />
                      {FEELING_META[key].shortLabel}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field">
                <label htmlFor="manual-notes" className="field-label">
                  Anteckning <span className="field-hint">(valfritt)</span>
                </label>
                <input
                  id="manual-notes"
                  type="text"
                  className="input"
                  placeholder="T.ex. körde passet utan mobilen..."
                  value={manualNotes}
                  onChange={(e) => setManualNotes(e.target.value)}
                />
              </div>
            </div>
            <div className="modal-footer">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowManualFysioModal(false)}
              >
                Avbryt
              </button>
              <button type="submit" className="btn btn-primary btn-sm">
                Spara fysiopass
              </button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
