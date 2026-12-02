import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Clock,
  Coffee,
  Dumbbell,
  Footprints,
  Info,
  Layers,
  Play,
  Plus,
  Repeat,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { CATEGORY_LABELS, JANNIS_PROGRAM_TIPS } from '../data/defaultProgram';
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
  formatExerciseTarget,
} from '../utils/workoutBuilder';
import { ExerciseVisual } from './ExerciseVisual';

interface Props {
  exercises: Exercise[];
  logs: WorkoutLog[];
  schedule: PlannedSession[];
  settings: AppSettings;
  onStartWorkout: () => void;
  onOpenRunModal: (dateKey: string, plannedDistanceKm?: number) => void;
  onToggleExercise: (id: string) => void;
  onApplyQuickDuration: (seconds: number) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onOpenExercisesTab: () => void;
  onOpenScheduleForDate: (dateKey?: string) => void;
}

export const TodayView: React.FC<Props> = ({
  exercises,
  logs,
  schedule,
  settings,
  onStartWorkout,
  onOpenRunModal,
  onToggleExercise,
  onApplyQuickDuration,
  onUpdateSettings,
  onOpenExercisesTab,
  onOpenScheduleForDate,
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

  // On Run or Rest days, keep the fysio exercise list neatly collapsed until tapped
  const isFysioFocusedDay = !todayPlan || todayPlan.type === 'fysio';
  const [showFysioDetails, setShowFysioDetails] = useState<boolean>(isFysioFocusedDay);
  const [expandedId, setExpandedId] = useState<string | null>(null);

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

  // Upcoming 7 days strip (starting today)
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
        hasFysioLog,
        hasRunLog,
        isDone,
      };
    });
  }, [todayKey, scheduleByDate, logs]);

  const timedActive = activeExercises.filter((e) => e.timerMode === 'time');
  const uniformPreset =
    timedActive.length > 0 &&
    timedActive.every((e) => e.durationSeconds === timedActive[0].durationSeconds)
      ? timedActive[0].durationSeconds
      : null;

  const cycleQuickAudio = () => {
    const next =
      settings.audioMode === 'voice-and-sound'
        ? 'sound-only'
        : settings.audioMode === 'sound-only'
          ? 'muted'
          : 'voice-and-sound';
    onUpdateSettings({ audioMode: next });
  };

  const audioLabel =
    settings.audioMode === 'voice-and-sound'
      ? 'Röst + ljud'
      : settings.audioMode === 'sound-only'
        ? 'Bara ljud'
        : 'Tyst';

  const formatTomorrowPreview = (plan?: PlannedSession): string | null => {
    if (!plan) return null;
    if (plan.type === 'fysio') return 'Imorgon: Fysiopass';
    if (plan.type === 'run') {
      return `Imorgon: Löpning ${formatKm(plan.targetDistanceKm ?? 7)}`;
    }
    return 'Imorgon: Vilodag';
  };

  const beforeScheduleStart = todayKey < SCHEDULE_PERIOD.start;

  return (
    <main className="app-shell">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">{formatSwedishDate(todayKey)}</p>
          <h1 className="page-title">Dagens träning</h1>
        </div>
        <button
          type="button"
          id="btn-quick-audio"
          className="btn btn-secondary btn-sm"
          onClick={cycleQuickAudio}
          aria-label="Växla ljud och röstcoach"
        >
          {settings.audioMode === 'muted' ? <VolumeX size={15} /> : <Volume2 size={15} />}
          {audioLabel}
        </button>
      </header>

      {/* =======================================================
          CONTEXT-AWARE HERO CARD (Run / Rest / Fysio)
         ======================================================= */}
      {todayPlan?.type === 'run' ? (
        <section className="hero-session-card hero-run" aria-label="Dagens löppass">
          <div className="hero-top">
            <div>
              <p className="hero-kicker">
                {todayRuns.length > 0 ? 'Löppass loggat idag' : 'Dagens schema · Löpning'}
              </p>
              <h2 className="hero-title">
                {todayRuns.length > 0
                  ? `Bra sprunget! (${formatKm(todayRunKm)})`
                  : `Löpning · ${formatKm(todayPlan.targetDistanceKm ?? 7)}`}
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
                Fysio också klart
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
                : `Logga löppass (${formatKm(todayPlan.targetDistanceKm ?? 7)})`}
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
                Fysio loggat
              </span>
            )}
            {todayRuns.length > 0 && (
              <span className="hero-metric-chip hero-chip-rest">
                <Check size={13} />
                {formatKm(todayRunKm)} loggat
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
              className="btn btn-secondary btn-sm"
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
                {fysioDoneToday ? 'Bra jobbat idag!' : 'Fysiopass — Ben & Bål'}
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
              {plannedSets.length} set ({activeExercises.length} övningar)
            </span>
            {todayPlan?.note && (
              <span className="hero-metric-chip">{todayPlan.note}</span>
            )}
            {todayRuns.length > 0 && (
              <span className="hero-metric-chip">
                <Check size={13} />
                Löpning {formatKm(todayRunKm)} loggat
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
          COMPACT WEEKLY PROGRESS (Fysio + Löpning)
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
          UPCOMING 7 DAYS STRIP
         ======================================================= */}
      <section aria-label="Kommande 7 dagar">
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

      {/* =======================================================
          FYSIO PROGRAM SECTION (Collapsible on Run/Rest days)
         ======================================================= */}
      {!showFysioDetails ? (
        <button
          type="button"
          className="fysio-collapse-trigger"
          onClick={() => setShowFysioDetails(true)}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="fysio-collapse-icon">
              <Dumbbell size={16} />
            </span>
            <div style={{ textAlign: 'left' }}>
              <div className="exercise-name">Visa fysioprogram</div>
              <div className="field-hint">
                {activeExercises.length} övningar · ca {formatDurationMinutes(estimatedSeconds)}
              </div>
            </div>
          </div>
          <ChevronDown size={18} color="var(--ink-secondary)" />
        </button>
      ) : (
        <>
          {/* Quick Session Intensity & Order Controls */}
          <section className="preset-bar" aria-label="Snabbinställningar för passet">
            <div className="preset-group">
              <span className="preset-label">Arbetstid / vila:</span>
              {[30, 45, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`preset-chip ${uniformPreset === sec ? 'active' : ''}`}
                  onClick={() => onApplyQuickDuration(sec)}
                >
                  {sec}s
                </button>
              ))}
            </div>

            <button
              type="button"
              className={`preset-chip ${settings.interleaveLegCore ? 'active' : ''}`}
              onClick={() =>
                onUpdateSettings({ interleaveLegCore: !settings.interleaveLegCore })
              }
              title="Växla mellan ben- och bålset enligt Jannis rekommendation"
            >
              <Repeat size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
              {settings.interleaveLegCore ? 'Växla ben/bål: På' : 'Växla ben/bål: Av'}
            </button>
          </section>

          {/* Set Sequence Preview */}
          {plannedSets.length > 0 && (
            <section aria-label="Passordning">
              <div className="section-head">
                <h2 className="section-title">Ordning i fysiopasset</h2>
                <span className="field-hint">{plannedSets.length} set totalt</span>
              </div>
              <div className="sequence-strip">
                {plannedSets.map((item, idx) => (
                  <span
                    key={`${item.exercise.id}-${item.setNumber}-${idx}`}
                    className="sequence-chip"
                  >
                    <span className={`sequence-dot ${item.exercise.category}`} />
                    {item.exercise.shortName} {item.setNumber}/{item.totalSets}
                  </span>
                ))}
              </div>
            </section>
          )}

          {/* Exercise List */}
          <section aria-label="Valda övningar">
            <div className="section-head">
              <h2 className="section-title">Fysioövningar</h2>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                {!isFysioFocusedDay && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowFysioDetails(false)}
                  >
                    Dölj
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onOpenExercisesTab}
                >
                  Redigera
                </button>
              </div>
            </div>

            <div className="exercise-list">
              {exercises.map((exercise) => {
                const isExpanded = expandedId === exercise.id;
                const thumbSrc = exercise.customImageUrl || exercise.illustrationUrl;

                return (
                  <article
                    key={exercise.id}
                    className={`exercise-card ${exercise.enabled ? '' : 'disabled'}`}
                  >
                    <div className="exercise-card-main">
                      <button
                        type="button"
                        aria-label={
                          exercise.enabled
                            ? `Ta bort ${exercise.name} från dagens pass`
                            : `Lägg till ${exercise.name} i dagens pass`
                        }
                        onClick={() => onToggleExercise(exercise.id)}
                        style={{
                          color: exercise.enabled
                            ? 'var(--accent-pine)'
                            : 'var(--ink-tertiary)',
                          flexShrink: 0,
                        }}
                      >
                        <CheckCircle2
                          size={23}
                          fill={exercise.enabled ? 'var(--accent-pine-soft)' : 'none'}
                        />
                      </button>

                      {thumbSrc && (
                        <div
                          className="exercise-thumb"
                          onClick={() => setExpandedId(isExpanded ? null : exercise.id)}
                          style={{ cursor: 'pointer' }}
                        >
                          <img src={thumbSrc} alt={exercise.name} loading="lazy" />
                        </div>
                      )}

                      <div
                        className="exercise-info"
                        onClick={() => setExpandedId(isExpanded ? null : exercise.id)}
                        style={{ cursor: 'pointer' }}
                      >
                        <div className="exercise-title-row">
                          <span className="exercise-name">{exercise.name}</span>
                          <span className={`cat-badge cat-${exercise.category}`}>
                            {CATEGORY_LABELS[exercise.category]}
                          </span>
                        </div>

                        <div className="exercise-meta-row">
                          <span className="meta-pill">
                            {exercise.sets} set
                            {exercise.unilateral ? ' / ben' : ''}
                          </span>
                          <span className="meta-pill">
                            {formatExerciseTarget(exercise)}
                          </span>
                          {exercise.unilateral && (
                            <span className="meta-pill">Byter sida</span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="icon-btn"
                        aria-expanded={isExpanded}
                        aria-label={
                          isExpanded ? 'Dölj detaljer' : 'Visa bild och instruktion'
                        }
                        onClick={() => setExpandedId(isExpanded ? null : exercise.id)}
                      >
                        {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="exercise-expand-panel">
                        <ExerciseVisual exercise={exercise} />

                        <div>
                          <p style={{ fontSize: '14px', color: 'var(--ink-primary)' }}>
                            {exercise.description}
                          </p>
                        </div>

                        {exercise.cues.length > 0 && (
                          <div>
                            <p
                              style={{
                                fontSize: '12px',
                                fontWeight: 700,
                                textTransform: 'uppercase',
                                letterSpacing: '0.05em',
                                color: 'var(--ink-secondary)',
                                marginBottom: '6px',
                              }}
                            >
                              Tänk på
                            </p>
                            <ul className="cue-list">
                              {exercise.cues.map((cue, idx) => (
                                <li key={idx}>{cue}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        <div className="exercise-meta-row">
                          <span className="meta-pill">Vila: {exercise.restSeconds}s</span>
                          {exercise.unilateral && (
                            <span className="meta-pill">
                              Sidbyte: {exercise.sideSwapSeconds}s
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          {/* Physio Guidance Card from Jannis */}
          <aside className="physio-note-card" aria-label="Upplägg från fysioterapeut">
            <div className="physio-note-title">
              <Info size={15} color="var(--accent-pine)" />
              <span>
                Upplägg från {JANNIS_PROGRAM_TIPS.physio} ({JANNIS_PROGRAM_TIPS.frequency})
              </span>
            </div>
            <p>{JANNIS_PROGRAM_TIPS.summary}</p>
            <p style={{ fontWeight: 500, color: 'var(--ink-primary)' }}>
              {JANNIS_PROGRAM_TIPS.caution}
            </p>
          </aside>
        </>
      )}
    </main>
  );
};
