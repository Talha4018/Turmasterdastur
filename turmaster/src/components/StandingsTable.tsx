import { useState } from 'react';
import { ArrowUpDown, Download, Search } from 'lucide-react';
import { PlayerStanding } from '../types/tournament';

interface StandingsTableProps {
  standings: PlayerStanding[];
  compact?: boolean;
  roundsCount: number;
  onExportCsv?: () => void;
}

export function StandingsTable({
  standings,
  compact = false,
  roundsCount,
  onExportCsv,
}: StandingsTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'points' | 'rating'>('points');

  const filtered = standings.filter((row) =>
    row.player.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
  );

  const sorted = [...filtered].sort((a, b) => {
    if (a.player.active !== b.player.active) return a.player.active ? -1 : 1;
    if (sortBy === 'rating') {
      if (b.rating !== a.rating) return b.rating - a.rating;
      if (b.points !== a.points) return b.points - a.points;
    } else {
      if (b.points !== a.points) return b.points - a.points;
      if (b.rating !== a.rating) return b.rating - a.rating;
    }
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    return a.player.name.localeCompare(b.player.name, 'uz');
  });

  return (
    <section className="bg-white border border-slate-200 rounded-xl">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            {compact ? 'Reyting jadvali' : "To'liq reyting va turnir jadvali"}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            <span>{roundsCount} ta yakunlangan tur asosida</span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span>Elo reyting har tur yakunida yangilanadi</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!compact && (
            <div className="relative">
              <Search
                className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="O'yinchi qidirish..."
                className="pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 w-44"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() =>
              setSortBy((prev) => (prev === 'points' ? 'rating' : 'points'))
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowUpDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              Tartib: {sortBy === 'points' ? 'Ochko' : 'Elo reyting'}
            </span>
          </button>

          {!compact && onExportCsv && standings.length > 0 && (
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>CSV yuklab olish</span>
            </button>
          )}
        </div>
      </div>

      {sorted.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            Jadvalda ma&apos;lumot topilmadi
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {standings.length === 0
              ? "O'yinchilarni qo'shing va turni yakunlang."
              : "Qidiruv bo'yicha o'yinchi topilmadi."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                <th className="py-2.5 pl-5 pr-2 w-10">#</th>
                <th className="py-2.5 px-3">O&apos;yinchi</th>
                <th className="py-2.5 px-2.5 text-right">O&apos;</th>
                {!compact && (
                  <>
                    <th className="py-2.5 px-2.5 text-right">G&apos;</th>
                    <th className="py-2.5 px-2.5 text-right">D</th>
                    <th className="py-2.5 px-2.5 text-right">M</th>
                    <th className="py-2.5 px-2.5 text-right">T/F</th>
                  </>
                )}
                <th className="py-2.5 px-3 text-right">Ochko</th>
                <th className="py-2.5 px-3 text-right">Reyting</th>
                <th className="py-2.5 pl-2 pr-5 text-right">
                  {compact ? '+/-' : "So'nggi o'zgarish"}
                </th>
                {!compact && (
                  <>
                    <th className="py-2.5 px-3 text-center">Forma</th>
                    <th className="py-2.5 pl-2 pr-5 text-right">
                      Qolgan raqib
                    </th>
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sorted.map((row, idx) => {
                const delta = row.lastDelta;
                return (
                  <tr
                    key={row.player.id}
                    className={`hover:bg-slate-50/80 transition-colors ${
                      !row.player.active ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="py-2.5 pl-5 pr-2 text-xs font-mono-tabular font-semibold text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="text-sm font-medium text-slate-900">
                        {row.player.name}
                      </span>
                      {!row.player.active && (
                        <span className="ml-2 text-xs text-slate-400">
                          (Nofaol)
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2.5 text-right text-xs font-mono-tabular text-slate-600">
                      {row.played}
                    </td>
                    {!compact && (
                      <>
                        <td className="py-2.5 px-2.5 text-right text-xs font-mono-tabular text-emerald-700 font-medium">
                          {row.wins}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-xs font-mono-tabular text-amber-700">
                          {row.draws}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-xs font-mono-tabular text-red-700">
                          {row.losses}
                        </td>
                        <td className="py-2.5 px-2.5 text-right text-xs font-mono-tabular text-slate-600">
                          {row.goalDiff > 0
                            ? `+${row.goalDiff}`
                            : row.goalDiff}
                        </td>
                      </>
                    )}
                    <td className="py-2.5 px-3 text-right text-sm font-mono-tabular font-bold text-slate-900">
                      {row.points}
                    </td>
                    <td className="py-2.5 px-3 text-right text-sm font-mono-tabular font-semibold text-slate-800">
                      {row.rating}
                    </td>
                    <td className="py-2.5 pl-2 pr-5 text-right text-xs font-mono-tabular font-semibold">
                      {delta === null ? (
                        <span className="text-slate-300">—</span>
                      ) : delta > 0 ? (
                        <span className="text-emerald-700">+{delta}</span>
                      ) : delta < 0 ? (
                        <span className="text-red-700">{delta}</span>
                      ) : (
                        <span className="text-slate-500">0</span>
                      )}
                    </td>
                    {!compact && (
                      <>
                        <td className="py-2.5 px-3 text-center">
                          {row.form.length === 0 ? (
                            <span className="text-xs text-slate-300">—</span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-mono-tabular font-semibold">
                              {row.form.map((f, fIdx) => (
                                <span
                                  key={fIdx}
                                  className={
                                    f === 'G'
                                      ? 'text-emerald-700'
                                      : f === 'D'
                                        ? 'text-amber-700'
                                        : 'text-red-700'
                                  }
                                >
                                  {f}
                                </span>
                              ))}
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 pl-2 pr-5 text-right text-xs font-mono-tabular text-slate-600">
                          {row.player.active
                            ? `${row.remainingOpponentsCount} ta`
                            : '—'}
                        </td>
                      </>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
