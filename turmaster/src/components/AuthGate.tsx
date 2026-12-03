import { FormEvent, useState } from 'react';
import { Eye, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { AuthUser } from '../types/tournament';

interface AuthGateProps {
  needsBootstrap: boolean;
  onAuthSuccess: (token: string, user: AuthUser) => void;
  onEnterDemo: () => void;
}

export function AuthGate({
  needsBootstrap,
  onAuthSuccess,
  onEnterDemo,
}: AuthGateProps) {
  const [setupMode, setSetupMode] = useState(false);
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isBootstrap = needsBootstrap && setupMode;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const endpoint = isBootstrap ? '/api/auth/bootstrap' : '/api/auth/login';
      const body = isBootstrap
        ? { username, displayName, password }
        : { username, password };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Login yoki parol noto‘g‘ri.');
        setSubmitting(false);
        return;
      }

      onAuthSuccess(data.token, data.user);
    } catch {
      setError('Server bilan bog‘lanib bo‘lmadi.');
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean 3-zone top bar */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 h-16 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            TurMaster
          </span>
          <span className="hidden sm:inline text-sm text-slate-500 whitespace-nowrap">
            Turnir va Reyting Boshqaruv Tizimi
          </span>
          <button
            type="button"
            onClick={onEnterDemo}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Demo kirish</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-4xl w-full mx-auto px-4 sm:px-8 py-12 flex items-center justify-center">
        <div className="w-full grid grid-cols-1 md:grid-cols-12 gap-6 items-stretch">
          {/* Primary Path: Login for Bosh Akkaunt and Organizer Accounts */}
          <section className="md:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold">
                {isBootstrap ? (
                  <ShieldCheck
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  />
                ) : (
                  <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isBootstrap
                    ? 'Bosh akkauntni bir martalik faollashtirish'
                    : 'Bosh akkaunt va tashkilotchilar kirishi'}
                </span>
              </div>

              <h1 className="text-2xl font-bold text-slate-900 mt-2">
                {isBootstrap ? 'Bosh akkauntni faollashtirish' : 'Tizimga kirish'}
              </h1>
              <p className="text-sm text-slate-500 mt-1.5">
                {isBootstrap
                  ? 'Serverda hali Bosh akkaunt saqlanmagan. Quyida Bosh akkaunt login va parolini bir marta kiriting — shundan so‘ng yaratish oynasi butunlay yopiladi.'
                  : 'Bosh akkaunt yoki Bosh akkaunt yaratgan tashkilotchi akkaunt login va parolini kiriting.'}
              </p>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {isBootstrap && (
                  <div>
                    <label
                      htmlFor="auth-display-name"
                      className="block text-xs font-semibold text-slate-700 mb-1.5"
                    >
                      Ism yoki tashkilot nomi
                    </label>
                    <input
                      id="auth-display-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Masalan: Bosh Tashkilotchi"
                      className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="auth-username"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Login
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Loginingizni kiriting"
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label
                    htmlFor="auth-password"
                    className="block text-xs font-semibold text-slate-700 mb-1.5"
                  >
                    Parol
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    minLength={isBootstrap ? 6 : undefined}
                    autoComplete={
                      isBootstrap ? 'new-password' : 'current-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Parolingizni kiriting"
                    className="w-full px-3.5 py-2.5 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                  />
                </div>

                {error && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 rounded-lg transition-colors"
                >
                  <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {submitting
                      ? 'Tekshirilmoqda...'
                      : isBootstrap
                        ? 'Bosh akkauntni saqlash va kirish'
                        : 'Akkauntga kirish'}
                  </span>
                </button>
              </form>

              {needsBootstrap && (
                <div className="mt-4 pt-4 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setSetupMode((prev) => !prev);
                      setError(null);
                    }}
                    className="text-xs font-medium text-slate-500 hover:text-emerald-700 transition-colors"
                  >
                    {setupMode
                      ? 'Mavjud akkaunt bilan kirishga qaytish'
                      : 'Bosh akkauntni birinchi marta faollashtirish'}
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Second Path: Demo Read-Only Entry */}
          <section className="md:col-span-5 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-slate-600 text-xs font-semibold">
                <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Ikkinchi kirish yo‘li · Tomoshabin</span>
              </div>

              <h2 className="text-xl font-bold text-slate-900 mt-2">
                Demo rejim
              </h2>
              <p className="text-sm text-slate-600 mt-2 leading-relaxed">
                Parolsiz kirib, turnirlarni nomi bo‘yicha qidirish va faqat{' '}
                <strong className="text-slate-900">reyting jadvalini</strong>{' '}
                ko‘rish uchun mo‘ljallangan.
              </p>

              <ul className="mt-5 space-y-2.5 text-xs text-slate-600 border-t border-slate-100 pt-4">
                <li>1. Turnir nomi orqali tezkor qidiruv</li>
                <li>2. Faqat o‘yinchilar reyting jadvali va ochkolar</li>
                <li>3. O‘zgartirish va qur’a tashlash yopiq (faqat ko‘rish)</li>
              </ul>
            </div>

            <button
              type="button"
              onClick={onEnterDemo}
              className="mt-6 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Demo orqali kirish</span>
            </button>
          </section>
        </div>
      </main>
    </div>
  );
}
