import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, X } from 'lucide-react';
import { BottomNav, type AppTab } from './components/BottomNav';
import { ExercisesView } from './components/ExercisesView';
import { RunLogModal } from './components/RunLogModal';
import { ScheduleView } from './components/ScheduleView';
import { SettingsView } from './components/SettingsView';
import { TodayView } from './components/TodayView';
import { WorkoutPlayer } from './components/WorkoutPlayer';
import { DEFAULT_EXERCISES } from './data/defaultProgram';
import { DEFAULT_SCHEDULE } from './data/defaultSchedule';
import type {
  AppSettings,
  Exercise,
  PlannedActivityType,
  PlannedSession,
  WorkoutLog,
  WorkoutStep,
} from './types';
import { formatKm } from './utils/dateUtils';
import {
  APP_BUILD_LABEL,
  applyPwaUpdate,
  checkForPwaUpdate,
  consumeUpdateConfirmation,
  subscribePwaUpdate,
} from './utils/pwaUpdate';
import { soundCoach } from './utils/soundCoach';
import {
  createBackupPayload,
  loadExercises,
  loadLogs,
  loadSchedule,
  loadSettings,
  parseBackupPayload,
  saveExercises,
  saveLogs,
  saveSchedule,
  saveSettings,
} from './utils/storage';
import { buildWorkoutSteps } from './utils/workoutBuilder';

interface ToastState {
  message: string;
  variant: 'default' | 'success';
}

interface RunModalState {
  dateKey: string;
  plannedDistanceKm?: number;
}

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('today');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [exercises, setExercises] = useState<Exercise[]>(() => loadExercises());
  const [logs, setLogs] = useState<WorkoutLog[]>(() => loadLogs());
  const [schedule, setSchedule] = useState<PlannedSession[]>(() => loadSchedule());
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeSteps, setActiveSteps] = useState<WorkoutStep[] | null>(null);
  const [runModal, setRunModal] = useState<RunModalState | null>(null);
  const [scheduleFocusDate, setScheduleFocusDate] = useState<string | undefined>(
    undefined
  );
  const [toast, setToast] = useState<ToastState | null>(null);

  // PWA update state
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [updateDismissed, setUpdateDismissed] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const showToast = (
    message: string,
    variant: 'default' | 'success' = 'default',
    durationMs = 2800
  ) => {
    setToast({ message, variant });
    window.setTimeout(() => {
      setToast((current) => (current?.message === message ? null : current));
    }, durationMs);
  };

  useEffect(() => {
    saveExercises(exercises);
  }, [exercises]);

  useEffect(() => {
    saveLogs(logs);
  }, [logs]);

  useEffect(() => {
    saveSchedule(schedule);
  }, [schedule]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Listen for incoming PWA updates & show confirmation right after an update completes
  useEffect(() => {
    const unsubscribe = subscribePwaUpdate((hasUpdate) => {
      if (hasUpdate) {
        setUpdateAvailable(true);
        setUpdateDismissed(false);
      }
    });

    if (consumeUpdateConfirmation()) {
      const timer = window.setTimeout(() => {
        setToast({
          message: `Appen är uppdaterad! (${APP_BUILD_LABEL})`,
          variant: 'success',
        });
      }, 250);
      const hideTimer = window.setTimeout(() => {
        setToast((current) =>
          current?.variant === 'success' ? null : current
        );
      }, 5500);
      return () => {
        unsubscribe();
        window.clearTimeout(timer);
        window.clearTimeout(hideTimer);
      };
    }

    return unsubscribe;
  }, []);

  const handleCheckForUpdate = async () => {
    setCheckingUpdate(true);
    const result = await checkForPwaUpdate();
    setCheckingUpdate(false);

    if (result === 'update-found') {
      setUpdateAvailable(true);
      setUpdateDismissed(false);
    } else if (result === 'up-to-date') {
      showToast('Du har redan senaste versionen', 'success', 3200);
    } else {
      showToast('Uppdateringskoll fungerar i installerad/live-version');
    }
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleToggleExercise = (id: string) => {
    setExercises((prev) =>
      prev.map((ex) => (ex.id === id ? { ...ex, enabled: !ex.enabled } : ex))
    );
  };

  const handleApplyQuickDuration = (seconds: number) => {
    setExercises((prev) =>
      prev.map((ex) => ({
        ...ex,
        durationSeconds: ex.timerMode === 'time' ? seconds : ex.durationSeconds,
        restSeconds: seconds,
      }))
    );
    showToast(`Tid & vila satt till ${seconds} sek`);
  };

  const handleSaveExercise = (updated: Exercise) => {
    setExercises((prev) => {
      const exists = prev.some((e) => e.id === updated.id);
      if (exists) {
        return prev.map((e) => (e.id === updated.id ? updated : e));
      }
      return [...prev, updated];
    });
    showToast('Övning sparad');
  };

  const handleDeleteExercise = (id: string) => {
    setExercises((prev) => prev.filter((e) => e.id !== id));
    showToast('Övning borttagen');
  };

  const handleMoveExercise = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    setExercises((prev) => {
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleResetProgram = () => {
    setExercises(structuredClone(DEFAULT_EXERCISES));
    showToast('Grundprogram återställt');
  };

  const handleResetSchedule = () => {
    setSchedule(structuredClone(DEFAULT_SCHEDULE));
    showToast('Träningsschema återställt', 'success');
  };

  const handleUpdateDayPlan = (
    dateKey: string,
    type: PlannedActivityType,
    targetDistanceKm?: number
  ) => {
    setSchedule((prev) => {
      const exists = prev.some((s) => s.date === dateKey);
      const nextEntry: PlannedSession = {
        id: `plan-${dateKey}`,
        date: dateKey,
        type,
        targetDistanceKm: type === 'run' ? (targetDistanceKm ?? 7) : undefined,
      };
      if (exists) {
        return prev.map((s) => (s.date === dateKey ? nextEntry : s));
      }
      return [...prev, nextEntry].sort((a, b) => a.date.localeCompare(b.date));
    });
    showToast('Dagens plan uppdaterad');
  };

  const handleStartWorkout = () => {
    soundCoach.unlock();
    const steps = buildWorkoutSteps(exercises, settings);
    if (steps.length === 0) {
      showToast('Aktivera minst en övning först');
      return;
    }
    setActiveSteps(steps);
  };

  const handleAddLog = (log: WorkoutLog) => {
    setLogs((prev) => [log, ...prev]);
    if (log.type === 'run') {
      showToast(
        `Löppass (${formatKm(log.distanceKm ?? 0)}) sparat!`,
        'success'
      );
    } else {
      showToast('Fysiopass sparat!', 'success');
    }
  };

  const handleDeleteLog = (id: string) => {
    setLogs((prev) => prev.filter((l) => l.id !== id));
    showToast('Loggat pass borttaget');
  };

  const handleOpenRunModal = (dateKey: string, plannedDistanceKm?: number) => {
    setRunModal({ dateKey, plannedDistanceKm });
  };

  const handleOpenScheduleForDate = (dateKey?: string) => {
    setSettingsOpen(false);
    setScheduleFocusDate(dateKey);
    setActiveTab('schedule');
  };

  const handleExportBackup = () => {
    const payload = createBackupPayload(exercises, logs, settings, schedule);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `traning-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Säkerhetskopia nedladdad');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const restored = parseBackupPayload(text);
      setExercises(restored.exercises);
      setLogs(restored.logs);
      setSettings(restored.settings);
      if (restored.schedule && restored.schedule.length > 0) {
        setSchedule(restored.schedule);
      }
      showToast('Backup importerad!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Kunde inte läsa backup-filen');
    }
  };

  if (activeSteps) {
    return (
      <>
        <WorkoutPlayer
          steps={activeSteps}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
          onFinishSave={(log) => {
            handleAddLog(log);
            setActiveSteps(null);
            setActiveTab('schedule');
          }}
          onExit={() => setActiveSteps(null)}
        />
        {toast && (
          <div className={`toast ${toast.variant === 'success' ? 'toast-success' : ''}`}>
            {toast.variant === 'success' && <CheckCircle2 size={16} />}
            <span>{toast.message}</span>
          </div>
        )}
      </>
    );
  }

  return (
    <>
      {updateAvailable && !updateDismissed && (
        <div className="update-banner-wrap" role="status" aria-live="polite">
          <div className="update-banner">
            <div className="update-banner-text">
              <span className="update-banner-title">Ny uppdatering redo</span>
              <span className="update-banner-sub">
                Tryck för att ladda senaste versionen av appen.
              </span>
            </div>
            <div className="update-banner-actions">
              <button
                id="btn-apply-update"
                type="button"
                className="update-banner-btn"
                onClick={applyPwaUpdate}
              >
                <RefreshCw size={13} />
                Uppdatera
              </button>
              <button
                type="button"
                className="update-banner-dismiss"
                aria-label="Stäng notis"
                onClick={() => setUpdateDismissed(true)}
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {settingsOpen ? (
        <SettingsView
          settings={settings}
          appBuildLabel={APP_BUILD_LABEL}
          checkingUpdate={checkingUpdate}
          onClose={() => setSettingsOpen(false)}
          onCheckForUpdate={handleCheckForUpdate}
          onUpdateSettings={handleUpdateSettings}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onResetProgram={handleResetProgram}
          onResetSchedule={handleResetSchedule}
        />
      ) : (
        <>
          {activeTab === 'today' && (
            <TodayView
              exercises={exercises}
              logs={logs}
              schedule={schedule}
              settings={settings}
              onStartWorkout={handleStartWorkout}
              onOpenRunModal={handleOpenRunModal}
              onOpenExercisesTab={() => setActiveTab('exercises')}
              onOpenScheduleForDate={handleOpenScheduleForDate}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activeTab === 'schedule' && (
            <ScheduleView
              key={scheduleFocusDate ?? 'default'}
              logs={logs}
              exercises={exercises}
              schedule={schedule}
              settings={settings}
              initialFocusDate={scheduleFocusDate}
              onAddLog={handleAddLog}
              onDeleteLog={handleDeleteLog}
              onOpenRunModal={handleOpenRunModal}
              onStartWorkout={handleStartWorkout}
              onUpdateDayPlan={handleUpdateDayPlan}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}

          {activeTab === 'exercises' && (
            <ExercisesView
              exercises={exercises}
              settings={settings}
              onSaveExercise={handleSaveExercise}
              onDeleteExercise={handleDeleteExercise}
              onMoveExercise={handleMoveExercise}
              onToggleExercise={handleToggleExercise}
              onApplyQuickDuration={handleApplyQuickDuration}
              onUpdateSettings={handleUpdateSettings}
              onResetDefaultProgram={handleResetProgram}
              onOpenSettings={() => setSettingsOpen(true)}
            />
          )}
        </>
      )}

      <BottomNav
        activeTab={activeTab}
        settingsOpen={settingsOpen}
        onChange={(tab) => {
          setSettingsOpen(false);
          setScheduleFocusDate(undefined);
          setActiveTab(tab);
        }}
      />

      {runModal && (
        <RunLogModal
          initialDate={runModal.dateKey}
          initialDistanceKm={runModal.plannedDistanceKm ?? 7}
          onSave={(log) => {
            handleAddLog(log);
            setRunModal(null);
          }}
          onClose={() => setRunModal(null)}
        />
      )}

      {toast && (
        <div className={`toast ${toast.variant === 'success' ? 'toast-success' : ''}`}>
          {toast.variant === 'success' && <CheckCircle2 size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </>
  );
};

export default App;
