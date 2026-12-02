import React from 'react';
import { CalendarDays, Dumbbell, Play } from 'lucide-react';

export type AppTab = 'today' | 'schedule' | 'exercises';

interface Props {
  activeTab: AppTab;
  settingsOpen: boolean;
  onChange: (tab: AppTab) => void;
}

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
}[] = [
  { id: 'today', label: 'Idag', icon: Play },
  { id: 'schedule', label: 'Schema', icon: CalendarDays },
  { id: 'exercises', label: 'Övningar', icon: Dumbbell },
];

export const BottomNav: React.FC<Props> = ({
  activeTab,
  settingsOpen,
  onChange,
}) => {
  return (
    <div className="bottom-nav-wrap">
      <nav className="bottom-nav bottom-nav-3" aria-label="Huvudmeny">
        {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
          const isActive = !settingsOpen && activeTab === id;
          return (
            <button
              key={id}
              id={`nav-${id}`}
              type="button"
              className={`nav-item ${isActive ? 'active' : ''}`}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onChange(id)}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
