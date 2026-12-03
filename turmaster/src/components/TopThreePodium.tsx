import { Award, Medal, RotateCcw, Trophy } from 'lucide-react';
import { PlayerStanding } from '../types/tournament';

interface TopThreePodiumProps {
  tournamentName: string;
  standings: PlayerStanding[];
  finishedAt?: number | null;
  roundsCount: number;
  onReopenTournament?: () => void;
}

const PLACE_STYLES = [
  {
    rankLabel: "1-o'rin",
    subtitle: "Chempion",
    cardClass: 'border-emerald-300 bg-emerald-50/35',
    rankTextClass: 'text-emerald-800',
    Icon: Trophy,
  },
  {
    rankLabel: "2-o'rin",
    subtitle: "Kumush sovrindor",
    cardClass: 'border-slate-300 bg-slate-50/60',
    rankTextClass: 'text-slate-700',
    Icon: Medal,
  },
  {
    rankLabel: "3-o'rin",
    subtitle: "Bronza sovrindor",
    cardClass: 'border-amber-200 bg-amber-50/35',
    rankTextClass: 'text-amber-800',
    Icon: Award,
  },
] as const;

export function TopThreePodium({
  tournamentName,
  standings,
  finishedAt,
  roundsCount,
  onReopenTournament,
}: TopThreePodiumProps) {
  const topThree = standings.filter((s) => s.player.active).slice(0, 3);
  const finishedDateStr = finishedAt
    ? new Date(finishedAt).toLocaleString('uz-UZ', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700">
            Musobaqa yakunlandi
            {finishedDateStr ? (
              <>
                <span className="mx-1.5 text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="font-mono-tabular text-slate-500 font-normal">
                  {finishedDateStr}
                </span>
              </>
            ) : null}
          </p>
          <h2 className="text-lg font-bold text-slate-900 mt-0.5">
            {tournamentName} — Birinchi uchta o&apos;rin
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <span className="text-xs font-mono-tabular text-slate-500">
            {roundsCount} ta tur yakuni
          </span>
          {onReopenTournament && (
            <button
              type="button"
              onClick={onReopenTournament}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Musobaqani qayta ochish</span>
            </button>
          )}
        </div>
      </div>

      {topThree.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-slate-500">
          G&apos;oliblarni ko&apos;rsatish uchun kamida bitta faol ishtirokchi
          bo&apos;lishi kerak.
        </div>
      ) : (
        <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
          {topThree.map((entry, idx) => {
            const style = PLACE_STYLES[idx] ?? PLACE_STYLES[2];
            const PlaceIcon = style.Icon;
            return (
              <div
                key={entry.player.id}
                className={`border rounded-xl p-5 flex flex-col justify-between ${style.cardClass}`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-sm font-bold font-mono-tabular ${style.rankTextClass}`}
                    >
                      {style.rankLabel}
                    </span>
                    <PlaceIcon
                      className={`w-5 h-5 shrink-0 ${style.rankTextClass}`}
                      aria-hidden="true"
                    />
                  </div>

                  <p className="text-xs text-slate-500 mt-0.5">
                    {style.subtitle}
                  </p>

                  <h3 className="text-xl font-bold text-slate-900 mt-3 truncate">
                    {entry.player.name}
                  </h3>
                </div>

                <div className="mt-5 pt-3.5 border-t border-slate-200/80 grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <span className="block text-slate-500">Ochko</span>
                    <span className="font-mono-tabular font-bold text-base text-slate-900">
                      {entry.points}
                    </span>
                  </div>
                  <div>
                    <span className="block text-slate-500">Reyting</span>
                    <span className="font-mono-tabular font-semibold text-base text-slate-800">
                      {entry.rating}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="block text-slate-500">G&apos;/D/M</span>
                    <span className="font-mono-tabular font-medium text-sm text-slate-700">
                      {entry.wins}/{entry.draws}/{entry.losses}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
