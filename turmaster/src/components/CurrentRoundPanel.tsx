import {
  CheckCircle2,
  RefreshCw,
  Save,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
} from 'lucide-react';
import {
  Match,
  MatchOutcome,
  PairingGenerationResult,
  Player,
  TournamentSettings,
} from '../types/tournament';

interface CurrentRoundPanelProps {
  nextRoundNumber: number;
  draftResult: PairingGenerationResult | null;
  playersById: Record<string, Player>;
  currentRatings: Record<string, number>;
  settings: TournamentSettings;
  onGenerateRound: () => void;
  onUpdateMatchScore: (matchId: string, side: '1' | '2', value: string) => void;
  onUpdateMatchOutcome: (matchId: string, outcome: MatchOutcome) => void;
  onSaveRound: () => void;
  onResetTournament: () => void;
}

export function CurrentRoundPanel({
  nextRoundNumber,
  draftResult,
  playersById,
  currentRatings,
  settings,
  onGenerateRound,
  onUpdateMatchScore,
  onUpdateMatchOutcome,
  onSaveRound,
  onResetTournament,
}: CurrentRoundPanelProps) {
  const matches = draftResult?.matches ?? [];
  const byePlayer = draftResult?.byePlayerId
    ? playersById[draftResult.byePlayerId]
    : null;

  const completedCount = matches.filter((m) => m.outcome !== null).length;
  const allCompleted = matches.length > 0 && completedCount === matches.length;

  return (
    <section className="bg-white border border-slate-200 rounded-xl">
      {/* Header bar */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-lg font-bold text-slate-900">
              {draftResult?.exhausted
                ? 'Barcha noyob juftliklar yakunlandi'
                : `${nextRoundNumber}-tur juftliklari`}
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {draftResult ? (
              <>
                <span>
                  O&apos;ynalgan noyob juftliklar:{' '}
                  <strong className="font-mono-tabular text-slate-700">
                    {draftResult.playedUniquePairsCount} /{' '}
                    {draftResult.totalUniquePairsCount}
                  </strong>
                </span>
                {matches.length > 0 && (
                  <>
                    <span className="mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                      <ShieldCheck
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      Takrorlanmaslik tekshiruvi: tasdiqlangan
                    </span>
                  </>
                )}
              </>
            ) : (
              "O'yinchilarni qo'shing va birinchi tur uchun random qur'a tashlang."
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {matches.length > 0 && (
            <button
              type="button"
              onClick={onGenerateRound}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Qayta aralashtirish</span>
            </button>
          )}
        </div>
      </div>

      {/* Warning or status notice */}
      {draftResult?.message && (
        <div
          className={`px-6 py-3 border-b text-xs flex items-center gap-2 ${
            draftResult.exhausted
              ? 'bg-emerald-50/70 border-emerald-100 text-emerald-900'
              : 'bg-amber-50/70 border-amber-100 text-amber-900'
          }`}
        >
          {draftResult.exhausted ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
          )}
          <span>{draftResult.message}</span>
        </div>
      )}

      {/* Body */}
      {!draftResult ? (
        <div className="px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">
            {nextRoundNumber}-tur hali boshlanmagan
          </p>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            Tizim ro&apos;yxatdagi faol o&apos;yinchilarni tasodifiy tarzda
            juftlashtiradi va avvalgi turlardagi uchrashuvlarni hech qachon
            takrorlamaydi.
          </p>
          <button
            type="button"
            onClick={onGenerateRound}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors"
          >
            <span>{nextRoundNumber}-tur qur&apos;asini tashlash</span>
          </button>
        </div>
      ) : draftResult.exhausted ? (
        <div className="px-6 py-12 text-center">
          <p className="text-base font-semibold text-slate-900">
            Turnirning barcha mumkin bo&apos;lgan uchrashuvlari o&apos;ynaldi
          </p>
          <p className="text-xs text-slate-500 mt-1.5 max-w-lg mx-auto">
            Har bir o&apos;yinchi qolgan barcha faol ishtirokchilar bilan bir
            martadan uchrashdi. Yangi mavsum boshlash yoki yangi o&apos;yinchi
            qo&apos;shish mumkin.
          </p>
          <button
            type="button"
            onClick={onResetTournament}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Yangi sikl (turnir) boshlash</span>
          </button>
        </div>
      ) : (
        <>
          {/* Matchups Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 pl-6 pr-3 w-12">#</th>
                  <th className="py-3 px-3">1-o&apos;yinchi</th>
                  <th className="py-3 px-3 text-center w-32">Hisob (ixtiyoriy)</th>
                  <th className="py-3 px-3">2-o&apos;yinchi</th>
                  <th className="py-3 pl-3 pr-6 text-right">Tur natijasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matches.map((match: Match, idx: number) => {
                  const p1 = playersById[match.p1Id];
                  const p2 = playersById[match.p2Id];
                  const r1 = currentRatings[match.p1Id] ?? settings.defaultRating;
                  const r2 = currentRatings[match.p2Id] ?? settings.defaultRating;

                  return (
                    <tr
                      key={match.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-3.5 pl-6 pr-3 text-xs font-mono-tabular text-slate-400">
                        {idx + 1}
                      </td>

                      {/* Player 1 */}
                      <td className="py-3.5 px-3">
                        <div className="flex flex-col">
                          <span
                            className={`text-sm font-semibold ${
                              match.outcome === 'p1'
                                ? 'text-emerald-700'
                                : match.outcome === 'p2'
                                  ? 'text-slate-500'
                                  : 'text-slate-900'
                            }`}
                          >
                            {p1?.name ?? "Noma'lum"}
                          </span>
                          <span className="text-xs font-mono-tabular text-slate-400">
                            {r1} Elo
                          </span>
                        </div>
                      </td>

                      {/* Optional numeric score inputs */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            aria-label={`${p1?.name ?? '1-oyinchi'} hisobi`}
                            value={match.score1}
                            onChange={(e) =>
                              onUpdateMatchScore(match.id, '1', e.target.value)
                            }
                            placeholder="0"
                            className="w-12 py-1.5 px-1 text-center text-sm font-mono-tabular font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                          />
                          <span className="text-slate-400 font-mono-tabular text-xs">
                            :
                          </span>
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            aria-label={`${p2?.name ?? '2-oyinchi'} hisobi`}
                            value={match.score2}
                            onChange={(e) =>
                              onUpdateMatchScore(match.id, '2', e.target.value)
                            }
                            placeholder="0"
                            className="w-12 py-1.5 px-1 text-center text-sm font-mono-tabular font-medium text-slate-900 bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                          />
                        </div>
                      </td>

                      {/* Player 2 */}
                      <td className="py-3.5 px-3">
                        <div className="flex flex-col">
                          <span
                            className={`text-sm font-semibold ${
                              match.outcome === 'p2'
                                ? 'text-emerald-700'
                                : match.outcome === 'p1'
                                  ? 'text-slate-500'
                                  : 'text-slate-900'
                            }`}
                          >
                            {p2?.name ?? "Noma'lum"}
                          </span>
                          <span className="text-xs font-mono-tabular text-slate-400">
                            {r2} Elo
                          </span>
                        </div>
                      </td>

                      {/* Outcome Segmented Control */}
                      <td className="py-3.5 pl-3 pr-6 text-right">
                        <div
                          role="group"
                          aria-label={`${p1?.name} va ${p2?.name} o'yin natijasi`}
                          className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg"
                        >
                          <button
                            type="button"
                            onClick={() => onUpdateMatchOutcome(match.id, 'p1')}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              match.outcome === 'p1'
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            1-g&apos;olib
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateMatchOutcome(match.id, 'draw')
                            }
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              match.outcome === 'draw'
                                ? 'bg-amber-600 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            Durang
                          </button>
                          <button
                            type="button"
                            onClick={() => onUpdateMatchOutcome(match.id, 'p2')}
                            className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                              match.outcome === 'p2'
                                ? 'bg-emerald-600 text-white'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            2-g&apos;olib
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Bye notice for odd number of players */}
          {byePlayer && (
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
              <span>
                Ushbu turda toq son sababli dam oluvchi (Bye):{' '}
                <strong className="text-slate-900">{byePlayer.name}</strong>
              </span>
              <span className="font-mono-tabular text-slate-500">
                +{settings.byePoints} ochko
              </span>
            </div>
          )}

          {/* Save Round Footer */}
          <div className="px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-slate-50/40 rounded-b-xl">
            <div className="text-xs text-slate-600">
              <span>
                Kiritilgan natijalar:{' '}
                <strong className="font-mono-tabular text-slate-900">
                  {completedCount} / {matches.length}
                </strong>
              </span>
              <span className="mx-2 text-slate-300" aria-hidden="true">
                |
              </span>
              <span>
                Saqlanganda barcha reytinglar va jadval avtomatik yangilanadi
              </span>
            </div>

            <button
              type="button"
              onClick={onSaveRound}
              disabled={!allCompleted}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Turni yakunlash va saqlash</span>
            </button>
          </div>
        </>
      )}
    </section>
  );
}
