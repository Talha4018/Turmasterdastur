import { Player, SavedRound } from '../types/tournament';
import {
  canonicalPairKey,
  extractTournamentHistory,
} from '../utils/pairingEngine';

interface MatchupMatrixProps {
  players: Player[];
  savedRounds: SavedRound[];
}

export function MatchupMatrix({ players, savedRounds }: MatchupMatrixProps) {
  const { matchHistoryMap } = extractTournamentHistory(savedRounds);
  const activePlayers = players.filter((p) => p.active);

  // Check if any pair somehow appeared more than once (verification badge)
  const pairCounts = new Map<string, number>();
  for (const r of savedRounds) {
    for (const m of r.matches) {
      const k = canonicalPairKey(m.p1Id, m.p2Id);
      pairCounts.set(k, (pairCounts.get(k) || 0) + 1);
    }
  }
  const hasDuplicates = Array.from(pairCounts.values()).some((c) => c > 1);

  return (
    <section className="bg-white border border-slate-200 rounded-xl">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            O&apos;zaro uchrashuvlar matritsasi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            <span>
              Qaysi o&apos;yinchilar bir-biri bilan qaysi turda o&apos;ynaganini
              tekshirish jadvali
            </span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span
              className={
                hasDuplicates
                  ? 'text-red-700 font-semibold'
                  : 'text-emerald-700 font-semibold'
              }
            >
              {hasDuplicates
                ? 'Takrorlanish aniqlandi'
                : 'Takrorlanish: 0 ta'}
            </span>
          </p>
        </div>
      </div>

      {activePlayers.length < 2 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            Matritsa uchun kamida 2 ta faol o&apos;yinchi kerak
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70">
                <th className="py-3 px-4 font-semibold text-slate-600 sticky left-0 bg-slate-50 border-r border-slate-200 min-w-[140px]">
                  O&apos;yinchi
                </th>
                {activePlayers.map((col, idx) => (
                  <th
                    key={col.id}
                    className="py-3 px-2.5 text-center font-semibold text-slate-600 min-w-[76px]"
                    title={col.name}
                  >
                    <span className="block truncate max-w-[84px] mx-auto">
                      {idx + 1}. {col.name}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activePlayers.map((row, rowIdx) => (
                <tr key={row.id} className="hover:bg-slate-50/50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900 sticky left-0 bg-white border-r border-slate-200 whitespace-nowrap">
                    {rowIdx + 1}. {row.name}
                  </td>
                  {activePlayers.map((col) => {
                    if (row.id === col.id) {
                      return (
                        <td
                          key={col.id}
                          className="py-2.5 px-2.5 text-center bg-slate-100/80 text-slate-300 font-mono-tabular"
                        >
                          ×
                        </td>
                      );
                    }

                    const entry = matchHistoryMap.get(
                      canonicalPairKey(row.id, col.id)
                    );

                    if (!entry) {
                      return (
                        <td
                          key={col.id}
                          className="py-2.5 px-2.5 text-center text-slate-300 font-mono-tabular"
                        >
                          —
                        </td>
                      );
                    }

                    const { roundNumber, match } = entry;
                    const rowIsP1 = match.p1Id === row.id;
                    const rowWon =
                      (rowIsP1 && match.outcome === 'p1') ||
                      (!rowIsP1 && match.outcome === 'p2');
                    const isDraw = match.outcome === 'draw';
                    const hasScore =
                      match.score1.trim() !== '' && match.score2.trim() !== '';
                    const scoreLabel = hasScore
                      ? rowIsP1
                        ? `${match.score1}:${match.score2}`
                        : `${match.score2}:${match.score1}`
                      : rowWon
                        ? "G'"
                        : isDraw
                          ? 'D'
                          : 'M';

                    return (
                      <td
                        key={col.id}
                        className={`py-2 px-2 text-center font-mono-tabular ${
                          rowWon
                            ? 'bg-emerald-50/70 text-emerald-800'
                            : isDraw
                              ? 'bg-amber-50/70 text-amber-800'
                              : 'bg-red-50/60 text-red-800'
                        }`}
                      >
                        <div className="font-semibold leading-tight">
                          {roundNumber}-tur
                        </div>
                        <div className="text-[11px] opacity-85 leading-tight mt-0.5">
                          {scoreLabel}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
