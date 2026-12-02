import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Info,
  Plus,
  Repeat,
  RotateCcw,
  Settings,
  Trash2,
} from 'lucide-react';
import { CATEGORY_LABELS, JANNIS_PROGRAM_TIPS } from '../data/defaultProgram';
import type { AppSettings, Exercise } from '../types';
import { formatDurationMinutes } from '../utils/dateUtils';
import {
  estimateWorkoutDurationSeconds,
  formatExerciseTarget,
} from '../utils/workoutBuilder';
import { ExerciseEditorModal } from './ExerciseEditorModal';
import { ExerciseVisual } from './ExerciseVisual';

interface Props {
  exercises: Exercise[];
  settings: AppSettings;
  onSaveExercise: (exercise: Exercise) => void;
  onDeleteExercise: (id: string) => void;
  onMoveExercise: (index: number, direction: -1 | 1) => void;
  onToggleExercise: (id: string) => void;
  onApplyQuickDuration: (seconds: number) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetDefaultProgram: () => void;
  onOpenSettings: () => void;
}

export const ExercisesView: React.FC<Props> = ({
  exercises,
  settings,
  onSaveExercise,
  onDeleteExercise,
  onMoveExercise,
  onToggleExercise,
  onApplyQuickDuration,
  onUpdateSettings,
  onResetDefaultProgram,
  onOpenSettings,
}) => {
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const activeExercises = useMemo(
    () => exercises.filter((e) => e.enabled && e.sets > 0),
    [exercises]
  );

  const estimatedSeconds = useMemo(
    () => estimateWorkoutDurationSeconds(exercises, settings),
    [exercises, settings]
  );

  const timedActive = activeExercises.filter((e) => e.timerMode === 'time');
  const uniformPreset =
    timedActive.length > 0 &&
    timedActive.every((e) => e.durationSeconds === timedActive[0].durationSeconds)
      ? timedActive[0].durationSeconds
      : null;

  const handleSave = (ex: Exercise) => {
    onSaveExercise(ex);
    setEditingExercise(null);
    setIsCreating(false);
  };

  return (
    <main className="app-shell">
      <header className="page-header">
        <div>
          <p className="page-eyebrow">
            Fysioprogram · ca {formatDurationMinutes(estimatedSeconds)}
          </p>
          <h1 className="page-title">Övningar</h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            id="btn-add-exercise"
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setIsCreating(true)}
          >
            <Plus size={15} />
            Ny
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

      {/* Quick Session Intensity & Interleave Controls (lives here instead of cluttering Idag) */}
      {exercises.length > 0 && (
        <section className="preset-bar" aria-label="Snabbinställningar för fysiopasset">
          <div className="preset-group">
            <span className="preset-label">Tid / vila:</span>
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
          >
            <Repeat size={11} style={{ marginRight: 4, verticalAlign: '-1px' }} />
            {settings.interleaveLegCore ? 'Växla ben/bål: På' : 'Växla ben/bål: Av'}
          </button>
        </section>
      )}

      {exercises.length === 0 ? (
        <div className="card empty-state">
          <p>Du har inga övningar i programmet ännu.</p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onResetDefaultProgram}
          >
            <RotateCcw size={15} />
            Ladda grundprogram
          </button>
        </div>
      ) : (
        <div className="exercise-list">
          {exercises.map((ex, index) => {
            const thumbSrc = ex.customImageUrl || ex.illustrationUrl;
            const isExpanded = expandedId === ex.id;

            return (
              <article
                key={ex.id}
                className={`exercise-card ${ex.enabled ? '' : 'disabled'}`}
              >
                <div className="exercise-card-main">
                  <button
                    type="button"
                    aria-label={
                      ex.enabled
                        ? `Pausa ${ex.name} i passet`
                        : `Aktivera ${ex.name} i passet`
                    }
                    onClick={() => onToggleExercise(ex.id)}
                    style={{
                      color: ex.enabled
                        ? 'var(--accent-pine)'
                        : 'var(--ink-tertiary)',
                      flexShrink: 0,
                    }}
                  >
                    <CheckCircle2
                      size={22}
                      fill={ex.enabled ? 'var(--accent-pine-soft)' : 'none'}
                    />
                  </button>

                  {thumbSrc && (
                    <div
                      className="exercise-thumb"
                      style={{ cursor: 'pointer' }}
                      onClick={() => setExpandedId(isExpanded ? null : ex.id)}
                    >
                      <img src={thumbSrc} alt={ex.name} loading="lazy" />
                    </div>
                  )}

                  <div
                    className="exercise-info"
                    style={{ cursor: 'pointer' }}
                    onClick={() => setExpandedId(isExpanded ? null : ex.id)}
                  >
                    <div className="exercise-title-row">
                      <span className="exercise-name">{ex.name}</span>
                      <span className={`cat-badge cat-${ex.category}`}>
                        {CATEGORY_LABELS[ex.category]}
                      </span>
                    </div>

                    <div className="exercise-meta-row">
                      <span className="meta-pill">
                        {ex.sets} set{ex.unilateral ? ' / ben' : ''}
                      </span>
                      <span className="meta-pill">{formatExerciseTarget(ex)}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="icon-btn"
                    aria-expanded={isExpanded}
                    aria-label={isExpanded ? 'Dölj detaljer' : 'Visa bild och instruktion'}
                    onClick={() => setExpandedId(isExpanded ? null : ex.id)}
                  >
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                </div>

                {isExpanded && (
                  <div className="exercise-expand-panel">
                    <ExerciseVisual exercise={ex} />

                    <p style={{ fontSize: 14, color: 'var(--ink-primary)' }}>
                      {ex.description}
                    </p>

                    {ex.cues.length > 0 && (
                      <div>
                        <p
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            color: 'var(--ink-secondary)',
                            marginBottom: 6,
                          }}
                        >
                          Tänk på
                        </p>
                        <ul className="cue-list">
                          {ex.cues.map((cue, idx) => (
                            <li key={idx}>{cue}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="exercise-meta-row">
                      <span className="meta-pill">Vila: {ex.restSeconds}s</span>
                      {ex.unilateral && (
                        <span className="meta-pill">
                          Sidbyte: {ex.sideSwapSeconds}s
                        </span>
                      )}
                    </div>

                    {/* Clean Edit / Reorder / Delete Bar */}
                    <div className="exercise-edit-bar">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 34, height: 34 }}
                          disabled={index === 0}
                          aria-label="Flytta upp"
                          onClick={() => onMoveExercise(index, -1)}
                        >
                          <ArrowUp size={15} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 34, height: 34 }}
                          disabled={index === exercises.length - 1}
                          aria-label="Flytta ner"
                          onClick={() => onMoveExercise(index, 1)}
                        >
                          <ArrowDown size={15} />
                        </button>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setEditingExercise(ex)}
                        >
                          <Edit3 size={14} />
                          Ändra
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{
                            width: 34,
                            height: 34,
                            color: 'var(--accent-clay)',
                            background: 'var(--accent-clay-soft)',
                          }}
                          aria-label={`Ta bort ${ex.name}`}
                          onClick={() => {
                            if (window.confirm(`Ta bort "${ex.name}" från ditt program?`)) {
                              onDeleteExercise(ex.id);
                            }
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Physio Note from Jannis */}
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

      {(isCreating || editingExercise) && (
        <ExerciseEditorModal
          initialExercise={editingExercise}
          onSave={handleSave}
          onClose={() => {
            setIsCreating(false);
            setEditingExercise(null);
          }}
        />
      )}
    </main>
  );
};
