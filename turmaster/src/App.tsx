import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  RotateCcw,
  SlidersHorizontal,
  CheckCircle2,
  FolderPlus,
  LogOut,
  Trash2,
  Flag,
} from 'lucide-react';
import {
  ActiveTab,
  AuthUser,
  MatchOutcome,
  PairingGenerationResult,
  Player,
  SavedRound,
  Tournament,
  TournamentSettings,
} from './types/tournament';
import {
  DEFAULT_SETTINGS,
  computeRoundRatingDeltas,
  recalculateStandings,
} from './utils/ratingEngine';
import {
  generateRandomNonRepeatingRound,
  verifyNoRepeatMatchups,
  extractTournamentHistory,
} from './utils/pairingEngine';
import { Header } from './components/Header';
import { AuthGate } from './components/AuthGate';
import { DemoStandingsView } from './components/DemoStandingsView';
import { AccountsPanel } from './components/AccountsPanel';
import { PlayerInputPanel } from './components/PlayerInputPanel';
import { CurrentRoundPanel } from './components/CurrentRoundPanel';
import { StandingsTable } from './components/StandingsTable';
import { HistoryView } from './components/HistoryView';
import { MatchupMatrix } from './components/MatchupMatrix';
import { TopThreePodium } from './components/TopThreePodium';

const SAMPLE_PLAYER_NAMES = [
  'Azizbek',
  'Dilshod',
  'Jasur',
  'Sardor',
  'Bekzod',
  'Otabek',
  'Murod',
  'Kamron',
];

function createPlayer(name: string, defaultRating: number): Player {
  return {
    id: `p-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    initialRating: defaultRating,
    active: true,
    createdAt: Date.now(),
  };
}

export default function App() {
  const [needsBootstrap, setNeedsBootstrap] = useState(false);

  // Token held strictly in React memory (never persisted in localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [demoMode, setDemoMode] = useState(false);

  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTournamentId, setSelectedTournamentId] = useState<
    string | null
  >(null);
  const [loadingTournaments, setLoadingTournaments] = useState(false);

  const [newTournamentName, setNewTournamentName] = useState('');
  const [creatingTournament, setCreatingTournament] = useState(false);
  const [confirmDeleteTournament, setConfirmDeleteTournament] = useState(false);

  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [showSettings, setShowSettings] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const refreshAuthStatus = async () => {
    try {
      const res = await fetch('/api/auth/status');
      const data = await res.json();
      setNeedsBootstrap(Boolean(data.needsBootstrap));
    } catch {
      // Ignore transient status check failure
    }
  };

  useEffect(() => {
    refreshAuthStatus();
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    if (!errorMessage) return;
    const timer = window.setTimeout(() => setErrorMessage(null), 5000);
    return () => window.clearTimeout(timer);
  }, [errorMessage]);

  const fetchTournaments = async (token: string) => {
    setLoadingTournaments(true);
    try {
      const res = await fetch('/api/tournaments', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Turnirlarni yuklab bo‘lmadi.');
        return;
      }
      const list: Tournament[] = data.tournaments || [];
      setTournaments(list);
      setSelectedTournamentId((prev) => {
        if (prev && list.some((t) => t.id === prev)) return prev;
        return list[0]?.id ?? null;
      });
    } catch {
      setErrorMessage('Server bilan bog‘lanib bo‘lmadi.');
    } finally {
      setLoadingTournaments(false);
    }
  };

  const handleAuthSuccess = (token: string, user: AuthUser) => {
    setAuthToken(token);
    setAuthUser(user);
    setDemoMode(false);
    setNeedsBootstrap(false);
    setActiveTab('workspace');
    fetchTournaments(token);
  };

  const handleLogout = () => {
    setAuthToken(null);
    setAuthUser(null);
    setTournaments([]);
    setSelectedTournamentId(null);
    setDemoMode(false);
    setActiveTab('workspace');
    refreshAuthStatus();
  };

  const activeTournament = useMemo(
    () => tournaments.find((t) => t.id === selectedTournamentId) ?? null,
    [tournaments, selectedTournamentId]
  );

  const players = activeTournament?.players ?? [];
  const savedRounds = activeTournament?.savedRounds ?? [];
  const draftResult = activeTournament?.draftResult ?? null;
  const settings = activeTournament?.settings ?? DEFAULT_SETTINGS;
  const isFinished = activeTournament?.status === 'finished';

  const persistTournamentUpdate = async (updated: Tournament) => {
    setTournaments((prev) =>
      prev.map((t) => (t.id === updated.id ? updated : t))
    );
    if (!authToken) return;
    try {
      const res = await fetch(`/api/tournaments/${updated.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: updated.name,
          players: updated.players,
          savedRounds: updated.savedRounds,
          draftResult: updated.draftResult,
          settings: updated.settings,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setErrorMessage(data.error || 'O‘zgarishlarni saqlab bo‘lmadi.');
      }
    } catch {
      setErrorMessage('Serverga saqlashda xatolik yuz berdi.');
    }
  };

  const handleCreateTournament = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newTournamentName.trim();
    if (!trimmed || !authToken) return;
    setCreatingTournament(true);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/tournaments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ name: trimmed }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMessage(data.error || 'Turnir yaratishda xatolik.');
        return;
      }
      const created: Tournament = data.tournament;
      setTournaments((prev) => [created, ...prev]);
      setSelectedTournamentId(created.id);
      setNewTournamentName('');
      setActiveTab('workspace');
      setToastMessage(
        `"${created.name}" turniri yaratildi. Endi o‘yinchilar ro‘yxatini kiriting.`
      );
    } catch {
      setErrorMessage('Server bilan bog‘lanib bo‘lmadi.');
    } finally {
      setCreatingTournament(false);
    }
  };

  const handleDeleteTournament = async () => {
    if (!activeTournament || !authToken) return;
    try {
      const res = await fetch(`/api/tournaments/${activeTournament.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) {
        const data = await res.json();
        setErrorMessage(data.error || 'Turnirni o‘chirib bo‘lmadi.');
        return;
      }
      const remaining = tournaments.filter(
        (t) => t.id !== activeTournament.id
      );
      setTournaments(remaining);
      setSelectedTournamentId(remaining[0]?.id ?? null);
      setConfirmDeleteTournament(false);
      setToastMessage(`"${activeTournament.name}" turniri o‘chirildi.`);
    } catch {
      setErrorMessage('Turnirni o‘chirishda xatolik yuz berdi.');
    }
  };

  const playersById = useMemo(() => {
    const map: Record<string, Player> = {};
    for (const p of players) {
      map[p.id] = p;
    }
    return map;
  }, [players]);

  const { standings, currentRatings } = useMemo(
    () => recalculateStandings(players, savedRounds, settings),
    [players, savedRounds, settings]
  );

  const activePlayersCount = useMemo(
    () => players.filter((p) => p.active).length,
    [players]
  );

  const pairStats = useMemo(() => {
    const { playedPairs } = extractTournamentHistory(savedRounds);
    const activeIds = players.filter((p) => p.active).map((p) => p.id);
    let totalUnique = 0;
    let playedAmongActive = 0;
    for (let i = 0; i < activeIds.length; i++) {
      for (let j = i + 1; j < activeIds.length; j++) {
        totalUnique++;
        const a = activeIds[i];
        const b = activeIds[j];
        const key = a < b ? `${a}::${b}` : `${b}::${a}`;
        if (playedPairs.has(key)) playedAmongActive++;
      }
    }
    const maxTheoreticalRounds =
      activeIds.length < 2
        ? 0
        : activeIds.length % 2 === 0
          ? activeIds.length - 1
          : activeIds.length;

    return {
      totalUnique,
      playedAmongActive,
      remainingUnique: Math.max(0, totalUnique - playedAmongActive),
      maxTheoreticalRounds,
    };
  }, [players, savedRounds]);

  const nextRoundNumber = savedRounds.length + 1;

  const updateActiveTournament = (
    updater: (t: Tournament) => Tournament
  ): void => {
    if (!activeTournament) return;
    const updated = updater({
      ...activeTournament,
      updatedAt: Date.now(),
    });
    persistTournamentUpdate(updated);
  };

  const handleGenerateRound = () => {
    if (!activeTournament) return;
    const result = generateRandomNonRepeatingRound(
      players,
      savedRounds,
      draftResult?.matches
    );
    updateActiveTournament((t) => ({ ...t, draftResult: result }));
    setActiveTab('workspace');
    if (result.matches.length > 0) {
      setToastMessage(
        `${nextRoundNumber}-tur uchun ${result.matches.length} ta takrorlanmas juftlik tuzildi.`
      );
    }
  };

  const handleAddPlayers = (names: string[]) => {
    if (!activeTournament) return;
    const newPlayers = names.map((name) =>
      createPlayer(name, settings.defaultRating)
    );
    updateActiveTournament((t) => ({
      ...t,
      players: [...t.players, ...newPlayers],
      draftResult: null,
    }));
  };

  const handleTogglePlayerActive = (playerId: string) => {
    updateActiveTournament((t) => ({
      ...t,
      players: t.players.map((p) =>
        p.id === playerId ? { ...p, active: !p.active } : p
      ),
      draftResult: null,
    }));
  };

  const handleRemovePlayer = (playerId: string) => {
    if (savedRounds.length > 0) return;
    updateActiveTournament((t) => ({
      ...t,
      players: t.players.filter((p) => p.id !== playerId),
      draftResult: null,
    }));
  };

  const handleLoadSampleRoster = () => {
    const sample = SAMPLE_PLAYER_NAMES.map((name) =>
      createPlayer(name, settings.defaultRating)
    );
    updateActiveTournament((t) => ({
      ...t,
      players: sample,
      draftResult: null,
    }));
    setToastMessage("8 nafar namuna o'yinchi qo'shildi.");
  };

  const handleClearAllPlayers = () => {
    if (savedRounds.length > 0) return;
    updateActiveTournament((t) => ({
      ...t,
      players: [],
      draftResult: null,
    }));
  };

  const handleUpdateMatchScore = (
    matchId: string,
    side: '1' | '2',
    value: string
  ) => {
    if (!draftResult) return;
    const sanitized = value === '' ? '' : value.replace(/[^\d]/g, '');

    const updatedMatches = draftResult.matches.map((m) => {
      if (m.id !== matchId) return m;
      const nextScore1 = side === '1' ? sanitized : m.score1;
      const nextScore2 = side === '2' ? sanitized : m.score2;

      let nextOutcome: MatchOutcome = m.outcome;
      if (nextScore1 !== '' && nextScore2 !== '') {
        const n1 = Number(nextScore1);
        const n2 = Number(nextScore2);
        if (!Number.isNaN(n1) && !Number.isNaN(n2)) {
          nextOutcome = n1 > n2 ? 'p1' : n2 > n1 ? 'p2' : 'draw';
        }
      }

      return {
        ...m,
        score1: nextScore1,
        score2: nextScore2,
        outcome: nextOutcome,
      };
    });

    updateActiveTournament((t) => ({
      ...t,
      draftResult: { ...draftResult, matches: updatedMatches },
    }));
  };

  const handleUpdateMatchOutcome = (
    matchId: string,
    outcome: MatchOutcome
  ) => {
    if (!draftResult) return;
    const updatedMatches = draftResult.matches.map((m) =>
      m.id === matchId ? { ...m, outcome } : m
    );
    updateActiveTournament((t) => ({
      ...t,
      draftResult: { ...draftResult, matches: updatedMatches },
    }));
  };

  const handleSaveRound = () => {
    if (!draftResult || draftResult.matches.length === 0) return;
    const allDecided = draftResult.matches.every((m) => m.outcome !== null);
    if (!allDecided) return;

    const { playedPairs } = extractTournamentHistory(savedRounds);
    const check = verifyNoRepeatMatchups(
      draftResult.matches,
      draftResult.byePlayerId,
      playedPairs
    );
    if (!check.valid) {
      setToastMessage(check.reason || 'Juftliklarda takrorlanish aniqlandi.');
      return;
    }

    const ratingDeltas = computeRoundRatingDeltas(
      draftResult.matches,
      currentRatings,
      settings.kFactor
    );

    const newSavedRound: SavedRound = {
      roundNumber: nextRoundNumber,
      timestamp: Date.now(),
      matches: draftResult.matches,
      byePlayerId: draftResult.byePlayerId,
      ratingDeltas,
    };

    updateActiveTournament((t) => ({
      ...t,
      savedRounds: [...t.savedRounds, newSavedRound],
      draftResult: null,
    }));

    setToastMessage(
      `${newSavedRound.roundNumber}-tur natijalari saqlandi va reytinglar yangilandi.`
    );
  };

  const handleUndoLastRound = () => {
    if (savedRounds.length === 0) return;
    const removed = savedRounds[savedRounds.length - 1];
    updateActiveTournament((t) => ({
      ...t,
      savedRounds: t.savedRounds.slice(0, -1),
      draftResult: null,
    }));
    setToastMessage(
      `${removed.roundNumber}-tur bekor qilindi va reytinglar avvalgi holatga qaytarildi.`
    );
  };

  const handleResetTournament = () => {
    updateActiveTournament((t) => ({
      ...t,
      status: 'active',
      finishedAt: null,
      savedRounds: [],
      draftResult: null,
    }));
    setConfirmReset(false);
    setConfirmFinish(false);
    setToastMessage(
      "Turnir turlari va ochkolar nollashtirildi. O'yinchilar ro'yxati saqlab qolindi."
    );
  };

  const handleFinishTournament = () => {
    if (!activeTournament) return;
    updateActiveTournament((t) => ({
      ...t,
      status: 'finished',
      finishedAt: Date.now(),
      draftResult: null,
    }));
    setConfirmFinish(false);
    setShowSettings(false);
    setToastMessage(
      `"${activeTournament.name}" musobaqasi yakunlandi! Birinchi uchta o'rin aniqlandi.`
    );
  };

  const handleReopenTournament = () => {
    if (!activeTournament) return;
    updateActiveTournament((t) => ({
      ...t,
      status: 'active',
      finishedAt: null,
    }));
    setToastMessage(
      `"${activeTournament.name}" musobaqasi qayta ochildi. Yangi tur qo'shish mumkin.`
    );
  };

  const handleUpdateSettings = (
    updater: (s: TournamentSettings) => TournamentSettings
  ) => {
    updateActiveTournament((t) => ({
      ...t,
      settings: updater(t.settings),
    }));
  };

  const handleExportStandingsCsv = () => {
    if (!activeTournament) return;
    const header = [
      "O'rin",
      "O'yinchi",
      "O'ynalgan",
      "G'alaba",
      'Durang',
      "Mag'lubiyat",
      "To'plar farqi",
      'Ochko',
      'Reyting (Elo)',
    ].join(',');
    const rows = standings.map((s) =>
      [
        s.rank,
        `"${s.player.name.replace(/"/g, '""')}"`,
        s.played,
        s.wins,
        s.draws,
        s.losses,
        s.goalDiff,
        s.points,
        s.rating,
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTournament.name.replace(/\s+/g, '-')}-reyting.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportHistoryCsv = () => {
    if (!activeTournament) return;
    const header = [
      'Tur',
      "1-o'yinchi",
      'Hisob 1',
      'Hisob 2',
      "2-o'yinchi",
      'Natija',
      'Elo delta 1',
      'Elo delta 2',
    ].join(',');
    const lines: string[] = [];
    for (const r of savedRounds) {
      for (const m of r.matches) {
        const p1 = playersById[m.p1Id]?.name ?? '';
        const p2 = playersById[m.p2Id]?.name ?? '';
        const d1 = r.ratingDeltas[m.p1Id]?.delta ?? 0;
        const d2 = r.ratingDeltas[m.p2Id]?.delta ?? 0;
        const outcomeLabel =
          m.outcome === 'p1'
            ? `${p1} g'olib`
            : m.outcome === 'p2'
              ? `${p2} g'olib`
              : 'Durang';
        lines.push(
          [
            r.roundNumber,
            `"${p1.replace(/"/g, '""')}"`,
            m.score1 || '-',
            m.score2 || '-',
            `"${p2.replace(/"/g, '""')}"`,
            `"${outcomeLabel.replace(/"/g, '""')}"`,
            d1,
            d2,
          ].join(',')
        );
      }
    }
    const csv = [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTournament.name.replace(/\s+/g, '-')}-turlar.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (demoMode) {
    return <DemoStandingsView onBackToLogin={() => setDemoMode(false)} />;
  }

  if (!authToken || !authUser) {
    return (
      <AuthGate
        needsBootstrap={needsBootstrap}
        onAuthSuccess={handleAuthSuccess}
        onEnterDemo={() => setDemoMode(true)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Header
        activeTab={activeTab}
        userRole={authUser.role}
        onTabChange={setActiveTab}
        onDrawRound={handleGenerateRound}
        canDraw={Boolean(activeTournament && !isFinished && activePlayersCount >= 2)}
        hasDraftRound={Boolean(draftResult && draftResult.matches.length > 0)}
      />

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 py-6 space-y-6">
        {/* Authenticated Account & Tournament Context Bar */}
        <section className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-900">
                {authUser.displayName}
              </span>
              <span className="mx-1.5 text-slate-300" aria-hidden="true">
                ·
              </span>
              <span>
                {authUser.role === 'super_admin'
                  ? 'Bosh akkaunt'
                  : 'Tashkilotchi'}
              </span>
            </div>

            {tournaments.length > 0 && activeTab !== 'accounts' && (
              <>
                <span className="text-slate-200" aria-hidden="true">
                  |
                </span>
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="tournament-select"
                    className="text-xs font-medium text-slate-500"
                  >
                    Faol turnir:
                  </label>
                  <select
                    id="tournament-select"
                    value={selectedTournamentId ?? ''}
                    onChange={(e) => {
                      setSelectedTournamentId(e.target.value);
                      setConfirmDeleteTournament(false);
                      setConfirmReset(false);
                      setConfirmFinish(false);
                    }}
                    className="px-3 py-1.5 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {tournaments.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} ({t.players.filter((p) => p.active).length}{' '}
                        o‘yinchi)
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab !== 'accounts' && (
              <form
                onSubmit={handleCreateTournament}
                className="flex items-center gap-2"
              >
                <label htmlFor="quick-tournament-name" className="sr-only">
                  Yangi turnir nomi
                </label>
                <input
                  id="quick-tournament-name"
                  type="text"
                  value={newTournamentName}
                  onChange={(e) => setNewTournamentName(e.target.value)}
                  placeholder="Yangi turnir nomi..."
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg w-44 sm:w-52 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
                <button
                  type="submit"
                  disabled={!newTournamentName.trim() || creatingTournament}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <FolderPlus
                    className="w-3.5 h-3.5 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Turnir yaratish</span>
                </button>
              </form>
            )}

            {activeTournament && activeTab !== 'accounts' && (
              <>
                {!confirmDeleteTournament ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTournament(true)}
                    title="Ushbu turnirni o‘chirish"
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={handleDeleteTournament}
                      className="px-2.5 py-1 font-semibold text-white bg-red-600 hover:bg-red-700 rounded"
                    >
                      O‘chirish
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteTournament(false)}
                      className="px-2 py-1 text-slate-600 hover:text-slate-900"
                    >
                      Bekor
                    </button>
                  </div>
                )}
              </>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Chiqish</span>
            </button>
          </div>
        </section>

        {/* Feedback Banners */}
        {toastMessage && (
          <div
            role="status"
            className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium"
          >
            <div className="flex items-center gap-2">
              <CheckCircle2
                className="w-4 h-4 text-emerald-700 shrink-0"
                aria-hidden="true"
              />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-emerald-700 hover:text-emerald-900 font-semibold"
            >
              Yopish
            </button>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 text-red-900 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs font-medium"
          >
            <span>{errorMessage}</span>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-red-700 hover:text-red-900 font-semibold"
            >
              Yopish
            </button>
          </div>
        )}

        {/* Super Admin Accounts Tab */}
        {activeTab === 'accounts' && authUser.role === 'super_admin' ? (
          <AccountsPanel token={authToken} currentUserId={authUser.id} />
        ) : loadingTournaments ? (
          <div className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center text-sm text-slate-500">
            Turnirlar yuklanmoqda...
          </div>
        ) : !activeTournament ? (
          /* Empty State: Creator names a tournament first, then adds players */
          <section className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
            <h1 className="text-xl font-bold text-slate-900">
              Avval turnir nomini yarating
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto">
              Turnir nomini kiriting, so‘ng uning ichiga o‘yinchilar ro‘yxatini
              qo‘shib, tasodifiy qur’a va reytingni boshqaring.
            </p>
            <form
              onSubmit={handleCreateTournament}
              className="mt-6 max-w-md mx-auto flex gap-2"
            >
              <input
                type="text"
                required
                value={newTournamentName}
                onChange={(e) => setNewTournamentName(e.target.value)}
                placeholder="Masalan: Toshkent Bahor Kubogi 2026"
                className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
              <button
                type="submit"
                disabled={!newTournamentName.trim() || creatingTournament}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Yaratish</span>
              </button>
            </form>
          </section>
        ) : (
          <>
            {/* Overview KPI Strip + Workspace Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl">
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500">
                    Faol ishtirokchilar
                  </p>
                  <p className="text-xl font-bold font-mono-tabular text-slate-900 mt-1">
                    {activePlayersCount} nafar
                  </p>
                </div>

                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500">
                    Saqlangan turlar
                  </p>
                  <p className="text-xl font-bold font-mono-tabular text-slate-900 mt-1">
                    {savedRounds.length} / {pairStats.maxTheoreticalRounds}
                  </p>
                </div>

                <div className="px-5 py-4">
                  <p className="text-xs font-medium text-slate-500">
                    O&apos;ynalgan noyob juftliklar
                  </p>
                  <p className="text-xl font-bold font-mono-tabular text-slate-900 mt-1">
                    {pairStats.playedAmongActive} / {pairStats.totalUnique}
                  </p>
                </div>

                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      Qolgan noyob juftliklar
                    </p>
                    <p className="text-xl font-bold font-mono-tabular text-emerald-700 mt-1">
                      {pairStats.remainingUnique} ta
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {!isFinished && activePlayersCount >= 2 && (
                      !confirmFinish ? (
                        <button
                          type="button"
                          onClick={() => setConfirmFinish(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                        >
                          <Flag className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>Musobaqani tugatish</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={handleFinishTournament}
                            className="px-3 py-1.5 font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg whitespace-nowrap"
                          >
                            Ha, tugatish
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmFinish(false)}
                            className="px-2 py-1.5 text-slate-600 hover:text-slate-900"
                          >
                            Bekor
                          </button>
                        </div>
                      )
                    )}

                    <button
                      type="button"
                      onClick={() => setShowSettings((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                    >
                      <SlidersHorizontal
                        className="w-3.5 h-3.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span>Qoidalar</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Expandable Tournament Scoring & Elo Settings */}
              {showSettings && (
                <div className="px-5 py-4 border-t border-slate-200 bg-slate-50/60 flex flex-wrap items-end justify-between gap-4 rounded-b-xl">
                  <div className="flex flex-wrap items-center gap-4">
                    <div>
                      <label
                        htmlFor="setting-win"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        G&apos;alaba ochkosi
                      </label>
                      <select
                        id="setting-win"
                        value={settings.winPoints}
                        onChange={(e) =>
                          handleUpdateSettings((s) => ({
                            ...s,
                            winPoints: Number(e.target.value),
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs font-mono-tabular bg-white border border-slate-300 rounded-md"
                      >
                        <option value={3}>3 ochko</option>
                        <option value={2}>2 ochko</option>
                        <option value={1}>1 ochko</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="setting-draw"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Durang ochkosi
                      </label>
                      <select
                        id="setting-draw"
                        value={settings.drawPoints}
                        onChange={(e) =>
                          handleUpdateSettings((s) => ({
                            ...s,
                            drawPoints: Number(e.target.value),
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs font-mono-tabular bg-white border border-slate-300 rounded-md"
                      >
                        <option value={1}>1 ochko</option>
                        <option value={0.5}>0.5 ochko</option>
                        <option value={0}>0 ochko</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="setting-bye"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Dam olish (Bye)
                      </label>
                      <select
                        id="setting-bye"
                        value={settings.byePoints}
                        onChange={(e) =>
                          handleUpdateSettings((s) => ({
                            ...s,
                            byePoints: Number(e.target.value),
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs font-mono-tabular bg-white border border-slate-300 rounded-md"
                      >
                        <option value={0}>0 ochko</option>
                        <option value={1}>1 ochko</option>
                        <option value={3}>3 ochko</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="setting-k"
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Elo tezligi (K-faktor)
                      </label>
                      <select
                        id="setting-k"
                        value={settings.kFactor}
                        onChange={(e) =>
                          handleUpdateSettings((s) => ({
                            ...s,
                            kFactor: Number(e.target.value),
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs font-mono-tabular bg-white border border-slate-300 rounded-md"
                      >
                        <option value={16}>16 (sekin)</option>
                        <option value={24}>24 (o&apos;rta)</option>
                        <option value={32}>32 (standart)</option>
                        <option value={48}>48 (tezkor)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {!confirmReset ? (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        disabled={savedRounds.length === 0 && !draftResult}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-40 rounded-md transition-colors"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Turnirni nollash</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-red-700 font-medium">
                          Barcha turlar o&apos;chiriladi:
                        </span>
                        <button
                          type="button"
                          onClick={handleResetTournament}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
                        >
                          Tasdiqlash
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
                        >
                          Yo&apos;q
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {isFinished && (activeTab === 'workspace' || activeTab === 'standings') && (
              <TopThreePodium
                tournamentName={activeTournament.name}
                standings={standings}
                finishedAt={activeTournament.finishedAt}
                roundsCount={savedRounds.length}
                onReopenTournament={handleReopenTournament}
              />
            )}

            {activeTab === 'workspace' && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
                <div className="xl:col-span-8 space-y-6">
                  {isFinished ? (
                    <StandingsTable
                      standings={standings}
                      roundsCount={savedRounds.length}
                      onExportCsv={handleExportStandingsCsv}
                    />
                  ) : (
                    <CurrentRoundPanel
                      nextRoundNumber={nextRoundNumber}
                      draftResult={draftResult}
                      playersById={playersById}
                      currentRatings={currentRatings}
                      settings={settings}
                      onGenerateRound={handleGenerateRound}
                      onUpdateMatchScore={handleUpdateMatchScore}
                      onUpdateMatchOutcome={handleUpdateMatchOutcome}
                      onSaveRound={handleSaveRound}
                      onResetTournament={handleResetTournament}
                    />
                  )}

                  {savedRounds.length > 0 && (
                    <section className="bg-white border border-slate-200 rounded-xl">
                      <div className="px-6 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            Oxirgi saqlangan tur (
                            {savedRounds[savedRounds.length - 1].roundNumber}
                            -tur)
                          </h3>
                          <p className="text-xs text-slate-500">
                            Saqlangan natijalar va reyting o&apos;zgarishi
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('history')}
                          className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 whitespace-nowrap"
                        >
                          Barcha turlarni ko&apos;rish
                        </button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-100 bg-slate-50/70 text-slate-500 font-semibold">
                              <th className="py-2.5 pl-6 pr-3">
                                1-o&apos;yinchi
                              </th>
                              <th className="py-2.5 px-3 text-center">
                                Natija
                              </th>
                              <th className="py-2.5 px-3">2-o&apos;yinchi</th>
                              <th className="py-2.5 pl-3 pr-6 text-right">
                                Reyting o&apos;zgarishi
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {savedRounds[savedRounds.length - 1].matches.map(
                              (m) => {
                                const lastR =
                                  savedRounds[savedRounds.length - 1];
                                const p1 = playersById[m.p1Id]?.name ?? '';
                                const p2 = playersById[m.p2Id]?.name ?? '';
                                const d1 = lastR.ratingDeltas[m.p1Id]?.delta;
                                const d2 = lastR.ratingDeltas[m.p2Id]?.delta;
                                const hasScore =
                                  m.score1.trim() !== '' &&
                                  m.score2.trim() !== '';
                                return (
                                  <tr key={m.id}>
                                    <td
                                      className={`py-2.5 pl-6 pr-3 font-medium ${
                                        m.outcome === 'p1'
                                          ? 'text-emerald-700 font-semibold'
                                          : 'text-slate-700'
                                      }`}
                                    >
                                      {p1}
                                    </td>
                                    <td className="py-2.5 px-3 text-center font-mono-tabular font-semibold text-slate-900">
                                      {hasScore
                                        ? `${m.score1} : ${m.score2}`
                                        : m.outcome === 'p1'
                                          ? "1-g'olib"
                                          : m.outcome === 'p2'
                                            ? "2-g'olib"
                                            : 'Durang'}
                                    </td>
                                    <td
                                      className={`py-2.5 px-3 font-medium ${
                                        m.outcome === 'p2'
                                          ? 'text-emerald-700 font-semibold'
                                          : 'text-slate-700'
                                      }`}
                                    >
                                      {p2}
                                    </td>
                                    <td className="py-2.5 pl-3 pr-6 text-right font-mono-tabular">
                                      {d1 !== undefined && d2 !== undefined ? (
                                        <>
                                          <span
                                            className={
                                              d1 > 0
                                                ? 'text-emerald-700 font-semibold'
                                                : d1 < 0
                                                  ? 'text-red-700 font-semibold'
                                                  : 'text-slate-500'
                                            }
                                          >
                                            {d1 > 0 ? `+${d1}` : d1}
                                          </span>
                                          <span className="mx-1 text-slate-300">
                                            /
                                          </span>
                                          <span
                                            className={
                                              d2 > 0
                                                ? 'text-emerald-700 font-semibold'
                                                : d2 < 0
                                                  ? 'text-red-700 font-semibold'
                                                  : 'text-slate-500'
                                            }
                                          >
                                            {d2 > 0 ? `+${d2}` : d2}
                                          </span>
                                        </>
                                      ) : (
                                        '—'
                                      )}
                                    </td>
                                  </tr>
                                );
                              }
                            )}
                          </tbody>
                        </table>
                      </div>
                    </section>
                  )}
                </div>

                <div className="xl:col-span-4 space-y-6">
                  <PlayerInputPanel
                    players={players}
                    currentRatings={currentRatings}
                    hasSavedRounds={savedRounds.length > 0}
                    onAddPlayers={handleAddPlayers}
                    onTogglePlayerActive={handleTogglePlayerActive}
                    onRemovePlayer={handleRemovePlayer}
                    onLoadSampleRoster={handleLoadSampleRoster}
                    onClearAllPlayers={handleClearAllPlayers}
                  />

                  <StandingsTable
                    standings={standings}
                    compact
                    roundsCount={savedRounds.length}
                  />
                </div>
              </div>
            )}

            {activeTab === 'standings' && (
              <StandingsTable
                standings={standings}
                roundsCount={savedRounds.length}
                onExportCsv={handleExportStandingsCsv}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                savedRounds={savedRounds}
                playersById={playersById}
                onUndoLastRound={handleUndoLastRound}
                onExportHistoryCsv={handleExportHistoryCsv}
              />
            )}

            {activeTab === 'matrix' && (
              <MatchupMatrix players={players} savedRounds={savedRounds} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
