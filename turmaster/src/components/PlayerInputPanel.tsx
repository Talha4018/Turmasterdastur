import { useState, FormEvent } from 'react';
import { UserPlus, Users, Trash2, Check, X } from 'lucide-react';
import { Player } from '../types/tournament';

interface PlayerInputPanelProps {
  players: Player[];
  currentRatings: Record<string, number>;
  hasSavedRounds: boolean;
  onAddPlayers: (names: string[]) => void;
  onTogglePlayerActive: (playerId: string) => void;
  onRemovePlayer: (playerId: string) => void;
  onLoadSampleRoster: () => void;
  onClearAllPlayers: () => void;
}

export function PlayerInputPanel({
  players,
  currentRatings,
  hasSavedRounds,
  onAddPlayers,
  onTogglePlayerActive,
  onRemovePlayer,
  onLoadSampleRoster,
  onClearAllPlayers,
}: PlayerInputPanelProps) {
  const [singleName, setSingleName] = useState('');
  const [bulkMode, setBulkMode] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSingleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = singleName.trim();
    if (!trimmed) return;
    const exists = players.some(
      (p) => p.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setFeedback(`"${trimmed}" ro'yxatda allaqachon mavjud.`);
      return;
    }
    onAddPlayers([trimmed]);
    setSingleName('');
    setFeedback(null);
  };

  const handleBulkSubmit = (e: FormEvent) => {
    e.preventDefault();
    const rawNames = bulkText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (rawNames.length === 0) return;

    const existingLower = new Set(players.map((p) => p.name.toLowerCase()));
    const uniqueNew: string[] = [];
    for (const name of rawNames) {
      const low = name.toLowerCase();
      if (!existingLower.has(low)) {
        existingLower.add(low);
        uniqueNew.push(name);
      }
    }

    if (uniqueNew.length === 0) {
      setFeedback("Kiritilgan barcha ismlar allaqachon ro'yxatda bor.");
      return;
    }

    onAddPlayers(uniqueNew);
    setBulkText('');
    setBulkMode(false);
    setFeedback(`${uniqueNew.length} ta yangi o'yinchi qo'shildi.`);
  };

  const activeCount = players.filter((p) => p.active).length;

  return (
    <section className="bg-white border border-slate-200 rounded-xl">
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            O&apos;yinchilar ro&apos;yxati
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            <span>Jami {players.length} nafar</span>
            <span className="mx-1.5" aria-hidden="true">
              ·
            </span>
            <span>Faol {activeCount} nafar</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setBulkMode((prev) => !prev);
              setFeedback(null);
            }}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {bulkMode ? 'Bittalab kiritish' : "Ro'yxat bilan kiritish"}
          </button>
          {players.length === 0 && (
            <button
              type="button"
              onClick={onLoadSampleRoster}
              className="px-3 py-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Namuna (8 kishi)
            </button>
          )}
        </div>
      </div>

      <div className="p-5 border-b border-slate-100">
        {!bulkMode ? (
          <form onSubmit={handleSingleSubmit} className="flex gap-2">
            <label htmlFor="single-player-input" className="sr-only">
              O&apos;yinchi ismi
            </label>
            <input
              id="single-player-input"
              type="text"
              value={singleName}
              onChange={(e) => {
                setSingleName(e.target.value);
                if (feedback) setFeedback(null);
              }}
              placeholder="O'yinchi ismini kiriting (masalan: Azizbek)"
              className="flex-1 min-w-0 px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={!singleName.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Qo&apos;shish</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleBulkSubmit} className="space-y-3">
            <label
              htmlFor="bulk-player-input"
              className="block text-xs font-medium text-slate-700"
            >
              Har bir qatorga bittadan ism yoki vergul bilan ajratib yozing:
            </label>
            <textarea
              id="bulk-player-input"
              rows={5}
              value={bulkText}
              onChange={(e) => {
                setBulkText(e.target.value);
                if (feedback) setFeedback(null);
              }}
              placeholder={'Jasur\nSardor\nDilshod\nMurod\nBekzod\nOtabek'}
              className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkMode(false)}
                className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 rounded-lg transition-colors"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={!bulkText.trim()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 rounded-lg transition-colors"
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Ro&apos;yxatni saqlash</span>
              </button>
            </div>
          </form>
        )}

        {feedback && (
          <p className="mt-2.5 text-xs font-medium text-amber-700">
            {feedback}
          </p>
        )}
      </div>

      {/* Player Roster List */}
      {players.length === 0 ? (
        <div className="px-5 py-8 text-center">
          <p className="text-sm font-medium text-slate-700">
            Ro&apos;yxat hozircha bo&apos;sh
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Kamida 2 ta o&apos;yinchi kiriting yoki namuna ro&apos;yxatdan
            foydalaning.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto">
          {players.map((player, index) => {
            const rating = currentRatings[player.id] ?? player.initialRating;
            return (
              <div
                key={player.id}
                className={`px-5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                  player.active ? 'hover:bg-slate-50' : 'bg-slate-50/70 opacity-65'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-5 text-xs font-mono-tabular text-slate-400 text-right shrink-0">
                    {index + 1}.
                  </span>
                  <span
                    className={`text-sm font-medium truncate ${
                      player.active
                        ? 'text-slate-900'
                        : 'text-slate-500 line-through'
                    }`}
                  >
                    {player.name}
                  </span>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-mono-tabular text-slate-500">
                    {rating} Elo
                  </span>

                  <button
                    type="button"
                    onClick={() => onTogglePlayerActive(player.id)}
                    title={
                      player.active
                        ? "Turnirdan vaqtincha chetlatish"
                        : "Turnirga qaytarish"
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-medium rounded border transition-colors ${
                      player.active
                        ? 'border-slate-200 text-slate-600 hover:bg-slate-100'
                        : 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                    }`}
                  >
                    {player.active ? (
                      <>
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>Faol</span>
                      </>
                    ) : (
                      <>
                        <X className="w-3 h-3" aria-hidden="true" />
                        <span>Nofaol</span>
                      </>
                    )}
                  </button>

                  {!hasSavedRounds && (
                    <button
                      type="button"
                      onClick={() => onRemovePlayer(player.id)}
                      aria-label={`${player.name} o'chirish`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {players.length > 0 && !hasSavedRounds && (
        <div className="px-5 py-3 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClearAllPlayers}
            className="text-xs font-medium text-slate-500 hover:text-red-600 transition-colors"
          >
            Ro&apos;yxatni tozalash
          </button>
        </div>
      )}
    </section>
  );
}
