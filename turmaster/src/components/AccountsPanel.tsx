import { FormEvent, useEffect, useState } from 'react';
import { UserPlus, Trash2, Check, X, KeyRound } from 'lucide-react';
import { AccountSummary } from '../types/tournament';

interface AccountsPanelProps {
  token: string;
  currentUserId: string;
}

export function AccountsPanel({ token, currentUserId }: AccountsPanelProps) {
  const [accounts, setAccounts] = useState<AccountSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [creating, setCreating] = useState(false);

  const [resetTargetId, setResetTargetId] = useState<string | null>(null);
  const [newPassword, setNewPassword] = useState('');

  const fetchAccounts = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/accounts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Akkauntlarni yuklab bo‘lmadi.');
      } else {
        setAccounts(data.accounts);
      }
    } catch {
      setError('Server bilan bog‘lanishda xatolik.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAccounts();
  }, [token]);

  const handleCreateAccount = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    setCreating(true);

    try {
      const res = await fetch('/api/accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ displayName, username, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Akkaunt yaratishda xatolik.');
      } else {
        setAccounts((prev) => [...prev, data.account]);
        setDisplayName('');
        setUsername('');
        setPassword('');
        setFeedback(`"${data.account.username}" akkaunti muvaffaqiyatli yaratildi.`);
      }
    } catch {
      setError('Server bilan bog‘lanishda xatolik.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (acc: AccountSummary) => {
    setError(null);
    try {
      const res = await fetch(`/api/accounts/${acc.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ active: !acc.active }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Holatni o‘zgartirib bo‘lmadi.');
      } else {
        setAccounts((prev) =>
          prev.map((a) => (a.id === acc.id ? data.account : a))
        );
      }
    } catch {
      setError('Server bilan bog‘lanishda xatolik.');
    }
  };

  const handleResetPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!resetTargetId || newPassword.length < 6) return;
    setError(null);
    try {
      const res = await fetch(`/api/accounts/${resetTargetId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Parolni yangilab bo‘lmadi.');
      } else {
        setFeedback(`"${data.account.username}" paroli yangilandi.`);
        setResetTargetId(null);
        setNewPassword('');
      }
    } catch {
      setError('Server bilan bog‘lanishda xatolik.');
    }
  };

  const handleDeleteAccount = async (acc: AccountSummary) => {
    setError(null);
    try {
      const res = await fetch(`/api/accounts/${acc.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Akkauntni o‘chirib bo‘lmadi.');
      } else {
        setAccounts((prev) => prev.filter((a) => a.id !== acc.id));
        setFeedback(`"${acc.username}" akkaunti o‘chirildi.`);
      }
    } catch {
      setError('Server bilan bog‘lanishda xatolik.');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Create Organizer Account Form */}
      <section className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-bold text-slate-900">
          Yangi akkaunt yaratish
        </h2>
        <p className="text-xs text-slate-500 mt-1">
          Yaratilgan akkauntlar turnir ochib, o‘z o‘yinchilar ro‘yxatini
          qo‘sha oladi.
        </p>

        <form onSubmit={handleCreateAccount} className="mt-5 space-y-3.5">
          <div>
            <label
              htmlFor="new-acc-name"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Ism / Mas’ul shaxs
            </label>
            <input
              id="new-acc-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Masalan: Hakam Alisher"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="new-acc-username"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Login
            </label>
            <input
              id="new-acc-username"
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masalan: alisher_01"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
          </div>

          <div>
            <label
              htmlFor="new-acc-password"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Parol
            </label>
            <input
              id="new-acc-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Kamida 6 ta belgi"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}
          {feedback && (
            <p className="text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              {feedback}
            </p>
          )}

          <button
            type="submit"
            disabled={creating}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 rounded-lg transition-colors"
          >
            <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{creating ? 'Yaratilmoqda...' : 'Akkaunt yaratish'}</span>
          </button>
        </form>
      </section>

      {/* Accounts Table */}
      <section className="lg:col-span-8 bg-white border border-slate-200 rounded-xl">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-slate-900">
            Tizimdagi akkauntlar
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Bosh akkaunt tomonidan yaratilgan tashkilotchi akkauntlar ro‘yxati
          </p>
        </div>

        {loading ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Yuklanmoqda...
          </div>
        ) : accounts.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            Hozircha qo‘shimcha akkauntlar yaratilmagan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-500">
                  <th className="py-3 pl-6 pr-3">Ism</th>
                  <th className="py-3 px-3">Login</th>
                  <th className="py-3 px-3">Huquq</th>
                  <th className="py-3 px-3 text-right">Turnirlar</th>
                  <th className="py-3 px-3">Holat</th>
                  <th className="py-3 pl-3 pr-6 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {accounts.map((acc) => {
                  const isSelf = acc.id === currentUserId;
                  const isSuper = acc.role === 'super_admin';
                  return (
                    <tr key={acc.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pl-6 pr-3 font-semibold text-slate-900">
                        {acc.displayName}
                      </td>
                      <td className="py-3 px-3 font-mono-tabular text-xs text-slate-600">
                        {acc.username}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">
                        {isSuper ? 'Bosh akkaunt' : 'Tashkilotchi'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-tabular text-xs text-slate-700">
                        {acc.tournamentCount}
                      </td>
                      <td className="py-3 px-3 text-xs font-medium">
                        <span
                          className={
                            acc.active ? 'text-emerald-700' : 'text-red-700'
                          }
                        >
                          {acc.active ? 'Faol' : 'Bloklangan'}
                        </span>
                      </td>
                      <td className="py-3 pl-3 pr-6 text-right">
                        {!isSuper && !isSelf ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleToggleActive(acc)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium border border-slate-200 rounded hover:bg-slate-100 text-slate-700"
                            >
                              {acc.active ? (
                                <>
                                  <X className="w-3 h-3" />
                                  <span>Bloklash</span>
                                </>
                              ) : (
                                <>
                                  <Check className="w-3 h-3" />
                                  <span>Faollashtirish</span>
                                </>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setResetTargetId(
                                  resetTargetId === acc.id ? null : acc.id
                                );
                                setNewPassword('');
                              }}
                              title="Parolni yangilash"
                              className="p-1.5 text-slate-500 hover:text-slate-900 rounded hover:bg-slate-100"
                            >
                              <KeyRound className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteAccount(acc)}
                              title="Akkauntni o‘chirish"
                              className="p-1.5 text-slate-400 hover:text-red-600 rounded hover:bg-red-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">Asosiy</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Inline password reset bar */}
        {resetTargetId && (
          <form
            onSubmit={handleResetPassword}
            className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-3"
          >
            <span className="text-xs font-medium text-slate-700">
              Yangi parol o‘rnatish (
              {accounts.find((a) => a.id === resetTargetId)?.username}):
            </span>
            <div className="flex items-center gap-2">
              <input
                type="password"
                minLength={6}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Yangi parol (kamida 6 belgi)"
                className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
              />
              <button
                type="submit"
                className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md"
              >
                Saqlash
              </button>
              <button
                type="button"
                onClick={() => setResetTargetId(null)}
                className="px-2.5 py-1.5 text-xs text-slate-600 hover:text-slate-900"
              >
                Bekor
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
