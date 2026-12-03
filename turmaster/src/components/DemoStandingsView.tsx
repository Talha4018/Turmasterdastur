import { useEffect, useState } from 'react';
import { LogIn, Search } from 'lucide-react';
import { PublicTournamentSummary } from '../types/tournament';
import { StandingsTable } from './StandingsTable';
import { TopThreePodium } from './TopThreePodium';

interface DemoStandingsViewProps {
  onBackToLogin: () => void;
}

export function DemoStandingsView({ onBackToLogin }: DemoStandingsViewProps) {
  const [query, setQuery] = useState('');
  const [tournaments, setTournaments] = useState<PublicTournamentSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(
          `/api/public/tournaments?q=${encodeURIComponent(query.trim())}`
        );
        if (!res.ok) throw new Error('Yuklashda xatolik');
        const data = (await res.json()) as {
          tournaments: PublicTournamentSummary[];
        };
        if (cancelled) return;
        setTournaments(data.tournaments);
        setSelectedId((prev) => {
          if (prev && data.tournaments.some((t) => t.id === prev)) return prev;
          return data.tournaments[0]?.id ?? null;
        });
      } catch {
        if (!cancelled) setError('Turnirlarni yuklashda xatolik yuz berdi.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query]);

  const selectedTournament =
    tournaments.find((t) => t.id === selectedId) ?? tournaments[0] ?? null;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean 3-zone header for Demo mode */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            TurMaster
          </span>

          <span className="text-sm font-medium text-slate-600 whitespace-nowrap">
            Demo rejim · Faqat reyting jadvali
          </span>

          <button
            type="button"
            onClick={onBackToLogin}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Akkauntga kirish</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Search Tournament By Name */}
        <section className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                Turnirni nomi bo‘yicha qidirish
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Demo rejimda faqat reyting jadvali ko‘rinadi; natijalarni
                o‘zgartirish mumkin emas.
              </p>
            </div>

            <div className="relative w-full md:w-96">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Turnir nomini yozing (masalan: Ochiq Kubok)..."
                aria-label="Turnir nomini qidirish"
                className="w-full pl-10 pr-4 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>
          </div>

          {/* Matching tournaments selector */}
          {!loading && tournaments.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-2">
              {tournaments.map((t) => {
                const isSelected = selectedTournament?.id === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedId(t.id)}
                    className={`px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors text-left ${
                      isSelected
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className="font-semibold">{t.name}</span>
                    <span
                      className={`ml-2 font-mono-tabular ${
                        isSelected ? 'text-emerald-100' : 'text-slate-400'
                      }`}
                    >
                      {t.playersCount} o‘yinchi · {t.roundsCount} tur
                      {t.status === 'finished' ? ' · Yakunlangan' : ''}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-800 rounded-xl px-5 py-3 text-xs font-medium">
            {error}
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center text-sm text-slate-500">
            Turnirlar qidirilmoqda...
          </div>
        ) : !selectedTournament ? (
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-800">
              {query.trim()
                ? `"${query}" bo‘yicha turnir topilmadi`
                : 'Hozircha yaratilgan turnirlar yo‘q'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Turnir nomini boshqacha yozib ko‘ring yoki tashkilotchi
              akkauntingiz bilan kiring.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="text-sm font-bold text-slate-900">
                {selectedTournament.name}
                <span className="mx-2 text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-normal text-slate-500">
                  Tashkilotchi: {selectedTournament.ownerName}
                </span>
                <span className="mx-2 text-slate-300" aria-hidden="true">
                  ·
                </span>
                <span
                  className={`text-xs font-semibold ${
                    selectedTournament.status === 'finished'
                      ? 'text-emerald-700'
                      : 'text-slate-600'
                  }`}
                >
                  {selectedTournament.status === 'finished'
                    ? 'Yakunlangan'
                    : 'Davom etmoqda'}
                </span>
              </div>
              <div className="text-xs text-slate-500 font-mono-tabular">
                {selectedTournament.playersCount} faol ishtirokchi ·{' '}
                {selectedTournament.roundsCount} yakunlangan tur
              </div>
            </div>

            {selectedTournament.status === 'finished' && (
              <TopThreePodium
                tournamentName={selectedTournament.name}
                standings={selectedTournament.standings}
                finishedAt={selectedTournament.finishedAt}
                roundsCount={selectedTournament.roundsCount}
              />
            )}

            <StandingsTable
              standings={selectedTournament.standings}
              roundsCount={selectedTournament.roundsCount}
            />
          </div>
        )}
      </main>
    </div>
  );
}
