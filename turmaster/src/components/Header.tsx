import { Shuffle } from 'lucide-react';
import { ActiveTab, UserRole } from '../types/tournament';

interface HeaderProps {
  activeTab: ActiveTab;
  userRole: UserRole;
  onTabChange: (tab: ActiveTab) => void;
  onDrawRound: () => void;
  canDraw: boolean;
  hasDraftRound: boolean;
}

export function Header({
  activeTab,
  userRole,
  onTabChange,
  onDrawRound,
  canDraw,
  hasDraftRound,
}: HeaderProps) {
  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'workspace', label: "Tur va Ro'yxat" },
    { id: 'standings', label: 'Reyting jadvali' },
    { id: 'history', label: 'Turlar tarixi' },
    { id: 'matrix', label: "O'zaro jadval" },
  ];

  if (userRole === 'super_admin') {
    navItems.push({ id: 'accounts', label: 'Akkauntlar' });
  }

  return (
    <header className="bg-white border-b border-slate-200">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => onTabChange('workspace')}
          className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
        >
          TurMaster
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Asosiy bo'limlar"
          className="hidden md:flex items-center gap-7"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                className={`relative py-5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  isActive
                    ? 'text-slate-900'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-emerald-600"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onDrawRound}
            disabled={!canDraw}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
          >
            <Shuffle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>
              {hasDraftRound ? "Qayta qur'a tashlash" : "Qur'a tashlash"}
            </span>
          </button>
        </div>
      </div>

      {/* Mobile compact secondary navigation */}
      <nav
        aria-label="Mobil bo'limlar"
        className="md:hidden border-t border-slate-100 px-4 flex items-center gap-5 overflow-x-auto"
      >
        {navItems.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                isActive
                  ? 'border-emerald-600 text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
