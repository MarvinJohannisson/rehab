import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Footprints, X } from 'lucide-react';
import { FEELING_META } from '../data/defaultProgram';
import type { SessionFeeling, WorkoutLog } from '../types';
import { formatKm, toLocalDateKey } from '../utils/dateUtils';

interface Props {
  initialDate?: string;
  initialDistanceKm?: number;
  onSave: (log: WorkoutLog) => void;
  onClose: () => void;
}

const DISTANCE_PRESETS = [5, 7, 10];

export const RunLogModal: React.FC<Props> = ({
  initialDate,
  initialDistanceKm = 7,
  onSave,
  onClose,
}) => {
  const [date, setDate] = useState<string>(() => initialDate || toLocalDateKey());
  const [distanceInput, setDistanceInput] = useState<string>(() =>
    String(initialDistanceKm)
  );
  const [showOptional, setShowOptional] = useState(false);
  const [feeling, setFeeling] = useState<SessionFeeling>('good');
  const [notes, setNotes] = useState<string>('');

  const parsedKm = Number(distanceInput.replace(',', '.'));
  const isValid = Number.isFinite(parsedKm) && parsedKm > 0 && parsedKm <= 100;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValid) return;

    const cleanKm = Math.round(parsedKm * 10) / 10;
    const newLog: WorkoutLog = {
      id: `run-${Date.now()}`,
      type: 'run',
      date,
      completedAt: new Date().toISOString(),
      durationSeconds: 0,
      distanceKm: cleanKm,
      exercises: [],
      feeling,
      notes: notes.trim() || undefined,
      manual: true,
    };

    onSave(newLog);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Logga löppass"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form className="modal-sheet" onSubmit={handleSubmit}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
            <span className="run-icon-badge">
              <Footprints size={16} />
            </span>
            <h2 className="section-title">Logga löppass</h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            aria-label="Stäng"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Distance presets + custom km */}
          <div className="field">
            <label htmlFor="run-distance-km" className="field-label">
              Distans
            </label>
            <div className="run-preset-row">
              {DISTANCE_PRESETS.map((km) => {
                const active = parsedKm === km;
                return (
                  <button
                    key={km}
                    type="button"
                    className={`run-preset-btn ${active ? 'active' : ''}`}
                    onClick={() => setDistanceInput(String(km))}
                  >
                    {km} km
                  </button>
                );
              })}
            </div>
            <div className="run-km-input-wrap">
              <input
                id="run-distance-km"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0.5"
                max="100"
                className="input run-km-input"
                value={distanceInput}
                onChange={(e) => setDistanceInput(e.target.value)}
                required
              />
              <span className="run-km-suffix">km</span>
            </div>
          </div>

          {/* Date */}
          <div className="field">
            <label htmlFor="run-date" className="field-label">
              Datum
            </label>
            <input
              id="run-date"
              type="date"
              className="input"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              required
            />
          </div>

          {/* Collapsible optional feeling + note */}
          <div>
            <button
              type="button"
              className="optional-toggle-btn"
              onClick={() => setShowOptional((v) => !v)}
            >
              <span>
                {showOptional
                  ? 'Dölj känsla & anteckning'
                  : '+ Lägg till känsla eller anteckning (valfritt)'}
              </span>
              {showOptional ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            </button>

            {showOptional && (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  marginTop: 12,
                }}
              >
                <div className="field">
                  <span className="field-label">Hur kändes kroppen?</span>
                  <div className="feeling-compact-grid">
                    {(Object.keys(FEELING_META) as SessionFeeling[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        className={`feeling-pill-btn ${feeling === key ? 'selected' : ''}`}
                        onClick={() => setFeeling(key)}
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
                  <label htmlFor="run-notes" className="field-label">
                    Anteckning
                  </label>
                  <input
                    id="run-notes"
                    type="text"
                    className="input"
                    placeholder="T.ex. lugnt pass, fotleden kändes stabil"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onClose}
          >
            Avbryt
          </button>
          <button
            id="btn-save-run"
            type="submit"
            className="btn btn-run"
            style={{ flex: 1, padding: '11px 16px' }}
            disabled={!isValid}
          >
            Spara {isValid ? formatKm(parsedKm) : 'löppass'}
          </button>
        </div>
      </form>
    </div>
  );
};
