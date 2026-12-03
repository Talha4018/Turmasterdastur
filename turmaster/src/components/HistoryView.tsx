import { Undo2, Download } from 'lucide-react';
import { Player, SavedRound } from '../types/tournament';

interface HistoryViewProps {
  savedRounds: SavedRound[];
  playersById: Record<string, Player>;
  onUndoLastRound: () => void;
  onExportHistoryCsv: () => void;
}

export function HistoryView({
  savedRounds,
  playersById,
  onUndoLastRound,
  onExportHistoryCsv,
}: HistoryViewProps) {
  const reversedRounds = [...savedRounds].sort(
    (a, b) => b.roundNumber - a.roundNumber
  );

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Saqlangan turlar tarixi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Har bir turda qayd etilgan natijalar va reyting o&apos;zgarishlari
            arxivi
          </p>
        </div>

        {savedRounds.length > 0 && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onExportHistoryCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Tarixni CSV yuklash</span>
            </button>

            <button
              type="button"
              onClick={onUndoLastRound}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Oxirgi turni bekor qilish</span>
            </button>
          </div>
        )}
      </div>

      {reversedRounds.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Hali birorta ham tur saqlanmagan
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Tur va Ro&apos;yxat bo&apos;limida qur&apos;a tashlab, o&apos;yin
            natijalarini kiriting va &ldquo;Turni yakunlash va saqlash&rdquo;
            tugmasini bosing.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {reversedRounds.map((round) => {
            const dateStr = new Date(round.timestamp).toLocaleString('uz-UZ', {
              day: '2-digit',
              month: '2-digit',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            const byePlayer = round.byePlayerId
              ? playersById[round.byePlayerId]
              : null;

            return (
              <section
                key={round.roundNumber}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden"
              >
                <div className="px-6 py-3.5 border-b border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-bold text-slate-900">
                      {round.roundNumber}-tur
                    </span>
                    <span className="text-slate-300" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-xs text-slate-500 font-mono-tabular">
                      {dateStr}
                    </span>
                  </div>

                  <span className="text-xs text-slate-500 font-mono-tabular">
                    {round.matches.length} ta uchrashuv
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 text-xs font-semibold text-slate-500">
                        <th className="py-2.5 pl-6 pr-3 w-12">#</th>
                        <th className="py-2.5 px-3">1-o&apos;yinchi</th>
                        <th className="py-2.5 px-3 text-center">Natija</th>
                        <th className="py-2.5 px-3">2-o&apos;yinchi</th>
                        <th className="py-2.5 pl-3 pr-6 text-right">
                          Reyting o&apos;zgarishi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {round.matches.map((m, idx) => {
                        const p1 = playersById[m.p1Id];
                        const p2 = playersById[m.p2Id];
                        const d1 = round.ratingDeltas[m.p1Id];
                        const d2 = round.ratingDeltas[m.p2Id];
                        const hasScore =
                          m.score1.trim() !== '' && m.score2.trim() !== '';

                        return (
                          <tr
                            key={m.id}
                            className="hover:bg-slate-50/70 transition-colors"
                          >
                            <td className="py-3 pl-6 pr-3 text-xs font-mono-tabular text-slate-400">
                              {idx + 1}
                            </td>

                            <td className="py-3 px-3">
                              <span
                                className={`text-sm font-medium ${
                                  m.outcome === 'p1'
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-slate-800'
                                }`}
                              >
                                {p1?.name ?? "Noma'lum"}
                              </span>
                            </td>

                            <td className="py-3 px-3 text-center">
                              <span className="text-xs font-mono-tabular font-semibold text-slate-900">
                                {hasScore
                                  ? `${m.score1} : ${m.score2}`
                                  : m.outcome === 'p1'
                                    ? "1-g'olib"
                                    : m.outcome === 'p2'
                                      ? "2-g'olib"
                                      : 'Durang'}
                              </span>
                            </td>

                            <td className="py-3 px-3">
                              <span
                                className={`text-sm font-medium ${
                                  m.outcome === 'p2'
                                    ? 'text-emerald-700 font-semibold'
                                    : 'text-slate-800'
                                }`}
                              >
                                {p2?.name ?? "Noma'lum"}
                              </span>
                            </td>

                            <td className="py-3 pl-3 pr-6 text-right text-xs font-mono-tabular">
                              {d1 && d2 ? (
                                <span className="text-slate-600">
                                  <span
                                    className={
                                      d1.delta > 0
                                        ? 'text-emerald-700 font-semibold'
                                        : d1.delta < 0
                                          ? 'text-red-700 font-semibold'
                                          : 'text-slate-500'
                                    }
                                  >
                                    {d1.delta > 0 ? `+${d1.delta}` : d1.delta}
                                  </span>
                                  <span
                                    className="mx-1.5 text-slate-300"
                                    aria-hidden="true"
                                  >
                                    /
                                  </span>
                                  <span
                                    className={
                                      d2.delta > 0
                                        ? 'text-emerald-700 font-semibold'
                                        : d2.delta < 0
                                          ? 'text-red-700 font-semibold'
                                          : 'text-slate-500'
                                    }
                                  >
                                    {d2.delta > 0 ? `+${d2.delta}` : d2.delta}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {byePlayer && (
                  <div className="px-6 py-2.5 bg-slate-50 border-t border-slate-100 text-xs text-slate-600">
                    Dam oluvchi (Bye):{' '}
                    <strong className="text-slate-900">{byePlayer.name}</strong>
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
