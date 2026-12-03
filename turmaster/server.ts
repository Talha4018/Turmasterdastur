import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import type {
  Match,
  PairingGenerationResult,
  Player,
  PlayerStanding,
  RatingDelta,
  SavedRound,
  TournamentSettings,
} from './src/types/tournament.ts';

// ---------------------------------------------------------------------------
// Configuration & Data Persistence
// ---------------------------------------------------------------------------

const PORT = 3000;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'store.json');
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

// Session signing key from env or ephemeral in-memory random bytes
const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

const DEFAULT_SETTINGS: TournamentSettings = {
  winPoints: 3,
  drawPoints: 1,
  lossPoints: 0,
  byePoints: 1,
  kFactor: 32,
  defaultRating: 1000,
};

type UserRole = 'super_admin' | 'organizer';

interface StoredUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  passwordHash: string;
  active: boolean;
  createdAt: number;
  createdBy: string | null;
}

interface StoredTournament {
  id: string;
  name: string;
  ownerId: string;
  ownerName: string;
  status?: 'active' | 'finished';
  finishedAt?: number | null;
  players: Player[];
  savedRounds: SavedRound[];
  draftResult: PairingGenerationResult | null;
  settings: TournamentSettings;
  createdAt: number;
  updatedAt: number;
}

interface DataStore {
  users: StoredUser[];
  tournaments: StoredTournament[];
}

interface AuthenticatedUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
}

interface AuthenticatedRequest extends Request {
  authUser?: AuthenticatedUser;
}

function ensureStore(): DataStore {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const samplePlayers: Player[] = [
      'Azizbek',
      'Dilshod',
      'Jasur',
      'Sardor',
      'Bekzod',
      'Otabek',
    ].map((name, idx) => ({
      id: `p-demo-${idx + 1}`,
      name,
      initialRating: 1000,
      active: true,
      createdAt: Date.now() + idx,
    }));

    const sampleRound1Matches: Match[] = [
      {
        id: 'm-demo-1',
        p1Id: 'p-demo-1',
        p2Id: 'p-demo-2',
        score1: '3',
        score2: '1',
        outcome: 'p1',
      },
      {
        id: 'm-demo-2',
        p1Id: 'p-demo-3',
        p2Id: 'p-demo-4',
        score1: '2',
        score2: '2',
        outcome: 'draw',
      },
      {
        id: 'm-demo-3',
        p1Id: 'p-demo-5',
        p2Id: 'p-demo-6',
        score1: '0',
        score2: '2',
        outcome: 'p2',
      },
    ];

    const sampleRound1: SavedRound = {
      roundNumber: 1,
      timestamp: Date.now() - 3600_000,
      matches: sampleRound1Matches,
      byePlayerId: null,
      ratingDeltas: {
        'p-demo-1': { before: 1000, after: 1016, delta: 16 },
        'p-demo-2': { before: 1000, after: 984, delta: -16 },
        'p-demo-3': { before: 1000, after: 1000, delta: 0 },
        'p-demo-4': { before: 1000, after: 1000, delta: 0 },
        'p-demo-5': { before: 1000, after: 984, delta: -16 },
        'p-demo-6': { before: 1000, after: 1016, delta: 16 },
      },
    };

    const initial: DataStore = {
      users: [],
      tournaments: [
        {
          id: 'trn-demo-kubok-2026',
          name: 'Ochiq Kubok 2026',
          ownerId: 'system',
          ownerName: 'Bosh Tashkilotchi',
          players: samplePlayers,
          savedRounds: [sampleRound1],
          draftResult: null,
          settings: DEFAULT_SETTINGS,
          createdAt: Date.now() - 7200_000,
          updatedAt: Date.now() - 3600_000,
        },
      ],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<DataStore>;
    return {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      tournaments: Array.isArray(parsed.tournaments) ? parsed.tournaments : [],
    };
  } catch {
    return { users: [], tournaments: [] };
  }
}

function writeStore(store: DataStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = path.resolve(DATA_DIR, `store.${process.pid}.tmp.json`);
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

// ---------------------------------------------------------------------------
// Cryptographic Auth Helpers
// ---------------------------------------------------------------------------

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeStringCompare(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function signSessionToken(user: AuthenticatedUser): string {
  const payload = Buffer.from(
    JSON.stringify({
      uid: user.id,
      role: user.role,
      exp: Date.now() + SESSION_TTL_MS,
    })
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(
  token: string
): { uid: string; role: UserRole; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');

  if (!timingSafeStringCompare(sigB64, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as { uid?: string; role?: UserRole; exp?: number };
    if (!parsed.uid || !parsed.role || typeof parsed.exp !== 'number') {
      return null;
    }
    if (Date.now() > parsed.exp) return null;
    return { uid: parsed.uid, role: parsed.role, exp: parsed.exp };
  } catch {
    return null;
  }
}

function getEnvSuperAdminConfig(): { username: string; password: string } | null {
  const pass = process.env.SUPER_ADMIN_PASSWORD?.trim();
  if (!pass) return null;
  const username =
    process.env.SUPER_ADMIN_USERNAME?.trim() || 'admin';
  return { username, password: pass };
}

function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Avtorizatsiya talab qilinadi.' });
    return;
  }
  const token = authHeader.slice(7).trim();
  const claims = verifySessionToken(token);
  if (!claims) {
    res.status(401).json({ error: 'Sessiya muddati tugagan yoki yaroqsiz.' });
    return;
  }

  // Env super_admin virtual identity check
  const envAdmin = getEnvSuperAdminConfig();
  if (claims.uid === 'env-super-admin' && envAdmin) {
    req.authUser = {
      id: 'env-super-admin',
      username: envAdmin.username,
      displayName: 'Bosh Akkaunt',
      role: 'super_admin',
    };
    next();
    return;
  }

  const store = ensureStore();
  const user = store.users.find((u) => u.id === claims.uid);
  if (!user || !user.active) {
    res.status(401).json({ error: 'Akkaunt topilmadi yoki faol emas.' });
    return;
  }

  req.authUser = {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
  };
  next();
}

function requireSuperAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.authUser || req.authUser.role !== 'super_admin') {
    res.status(403).json({ error: 'Faqat Bosh akkaunt uchun ruxsat berilgan.' });
    return;
  }
  next();
}

// ---------------------------------------------------------------------------
// Server-side Standings Calculation for Public Demo Read-Only Search
// ---------------------------------------------------------------------------

function canonicalPairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

function computePublicStandings(t: StoredTournament): PlayerStanding[] {
  const settings = { ...DEFAULT_SETTINGS, ...(t.settings || {}) };
  const stats = new Map<
    string,
    {
      played: number;
      wins: number;
      draws: number;
      losses: number;
      byes: number;
      goalsFor: number;
      goalsAgainst: number;
      points: number;
      rating: number;
      lastDelta: number | null;
      form: ('G' | 'D' | 'M')[];
    }
  >();

  for (const p of t.players) {
    stats.set(p.id, {
      played: 0,
      wins: 0,
      draws: 0,
      losses: 0,
      byes: 0,
      goalsFor: 0,
      goalsAgainst: 0,
      points: 0,
      rating: p.initialRating || settings.defaultRating,
      lastDelta: null,
      form: [],
    });
  }

  const orderedRounds = [...t.savedRounds].sort(
    (a, b) => a.roundNumber - b.roundNumber
  );

  for (const round of orderedRounds) {
    const preRatings: Record<string, number> = {};
    for (const [id, st] of stats.entries()) {
      preRatings[id] = st.rating;
    }

    const deltas: Record<string, RatingDelta> = {};
    for (const m of round.matches) {
      if (!m.outcome) continue;
      const r1 = preRatings[m.p1Id] ?? 1000;
      const r2 = preRatings[m.p2Id] ?? 1000;
      const e1 = 1 / (1 + Math.pow(10, (r2 - r1) / 400));
      const s1 = m.outcome === 'p1' ? 1 : m.outcome === 'draw' ? 0.5 : 0;
      const d1 = Math.round(settings.kFactor * (s1 - e1));
      deltas[m.p1Id] = { before: r1, after: r1 + d1, delta: d1 };
      deltas[m.p2Id] = { before: r2, after: r2 - d1, delta: -d1 };
    }

    const isLatest =
      round.roundNumber === orderedRounds[orderedRounds.length - 1]?.roundNumber;

    if (round.byePlayerId && stats.has(round.byePlayerId)) {
      const byeSt = stats.get(round.byePlayerId)!;
      byeSt.byes += 1;
      byeSt.points += settings.byePoints;
      if (isLatest) byeSt.lastDelta = 0;
    }

    for (const m of round.matches) {
      const s1 = stats.get(m.p1Id);
      const s2 = stats.get(m.p2Id);
      if (!s1 || !s2 || !m.outcome) continue;
      s1.played += 1;
      s2.played += 1;

      const n1 = Number(m.score1);
      const n2 = Number(m.score2);
      if (
        m.score1.trim() !== '' &&
        m.score2.trim() !== '' &&
        !Number.isNaN(n1) &&
        !Number.isNaN(n2)
      ) {
        s1.goalsFor += n1;
        s1.goalsAgainst += n2;
        s2.goalsFor += n2;
        s2.goalsAgainst += n1;
      }

      if (m.outcome === 'p1') {
        s1.wins += 1;
        s1.points += settings.winPoints;
        s1.form.push('G');
        s2.losses += 1;
        s2.points += settings.lossPoints;
        s2.form.push('M');
      } else if (m.outcome === 'p2') {
        s2.wins += 1;
        s2.points += settings.winPoints;
        s2.form.push('G');
        s1.losses += 1;
        s1.points += settings.lossPoints;
        s1.form.push('M');
      } else {
        s1.draws += 1;
        s1.points += settings.drawPoints;
        s1.form.push('D');
        s2.draws += 1;
        s2.points += settings.drawPoints;
        s2.form.push('D');
      }

      if (deltas[m.p1Id]) {
        s1.rating = deltas[m.p1Id].after;
        if (isLatest) s1.lastDelta = deltas[m.p1Id].delta;
      }
      if (deltas[m.p2Id]) {
        s2.rating = deltas[m.p2Id].after;
        if (isLatest) s2.lastDelta = deltas[m.p2Id].delta;
      }
    }
  }

  const playedPairs = new Set<string>();
  for (const r of orderedRounds) {
    for (const m of r.matches) {
      playedPairs.add(canonicalPairKey(m.p1Id, m.p2Id));
    }
  }
  const activeIds = t.players.filter((p) => p.active).map((p) => p.id);

  const standings: PlayerStanding[] = t.players.map((player) => {
    const st = stats.get(player.id)!;
    let remainingOpponentsCount = 0;
    if (player.active) {
      for (const otherId of activeIds) {
        if (
          otherId !== player.id &&
          !playedPairs.has(canonicalPairKey(player.id, otherId))
        ) {
          remainingOpponentsCount++;
        }
      }
    }
    return {
      player,
      rank: 0,
      played: st.played,
      wins: st.wins,
      draws: st.draws,
      losses: st.losses,
      byes: st.byes,
      goalsFor: st.goalsFor,
      goalsAgainst: st.goalsAgainst,
      goalDiff: st.goalsFor - st.goalsAgainst,
      points: st.points,
      rating: st.rating,
      lastDelta: st.lastDelta,
      form: st.form.slice(-5),
      remainingOpponentsCount,
    };
  });

  standings.sort((a, b) => {
    if (a.player.active !== b.player.active) return a.player.active ? -1 : 1;
    if (b.points !== a.points) return b.points - a.points;
    if (b.rating !== a.rating) return b.rating - a.rating;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.player.name.localeCompare(b.player.name, 'uz');
  });
  standings.forEach((row, i) => {
    row.rank = i + 1;
  });

  return standings;
}

// ---------------------------------------------------------------------------
// Express App & API Routes
// ---------------------------------------------------------------------------

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. Auth Status & One-Time Guarded Bosh Akkaunt Bootstrap
  app.get('/api/auth/status', (_req, res) => {
    const envAdmin = getEnvSuperAdminConfig();
    const store = ensureStore();
    const hasDbSuperAdmin = store.users.some((u) => u.role === 'super_admin');
    res.json({
      needsBootstrap: !envAdmin && !hasDbSuperAdmin,
      envAdminConfigured: Boolean(envAdmin),
    });
  });

  app.post('/api/auth/bootstrap', (req, res) => {
    const envAdmin = getEnvSuperAdminConfig();
    const store = ensureStore();
    const hasDbSuperAdmin = store.users.some((u) => u.role === 'super_admin');
    if (envAdmin || hasDbSuperAdmin) {
      res.status(403).json({
        error:
          'Bosh akkaunt allaqachon mavjud. Qo‘shimcha bosh akkaunt yaratish yopilgan.',
      });
      return;
    }

    const username =
      typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const displayName =
      typeof req.body?.displayName === 'string'
        ? req.body.displayName.trim()
        : username;
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 3 || username.length > 32) {
      res.status(400).json({
        error: 'Login kamida 3 ta belgidan iborat bo‘lishi kerak.',
      });
      return;
    }
    if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
      res.status(400).json({
        error:
          'Loginda faqat lotin harflari, raqamlar, nuqta va tire ishlatiladi.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak.',
      });
      return;
    }

    const newSuperAdmin: StoredUser = {
      id: `usr-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
      username: username.toLowerCase(),
      displayName: displayName || username,
      role: 'super_admin',
      passwordHash: hashPassword(password),
      active: true,
      createdAt: Date.now(),
      createdBy: null,
    };

    store.users.push(newSuperAdmin);
    writeStore(store);

    const authUser: AuthenticatedUser = {
      id: newSuperAdmin.id,
      username: newSuperAdmin.username,
      displayName: newSuperAdmin.displayName,
      role: newSuperAdmin.role,
    };
    const token = signSessionToken(authUser);
    res.status(201).json({ token, user: authUser });
  });

  app.post('/api/auth/login', (req, res) => {
    const username =
      typeof req.body?.username === 'string'
        ? req.body.username.trim().toLowerCase()
        : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Login va parolni kiriting.' });
      return;
    }

    // Check configured env super admin first (overrides fallback hash per security spec)
    const envAdmin = getEnvSuperAdminConfig();
    if (
      envAdmin &&
      timingSafeStringCompare(username, envAdmin.username.toLowerCase()) &&
      timingSafeStringCompare(password, envAdmin.password)
    ) {
      const authUser: AuthenticatedUser = {
        id: 'env-super-admin',
        username: envAdmin.username,
        displayName: 'Bosh Akkaunt',
        role: 'super_admin',
      };
      res.json({ token: signSessionToken(authUser), user: authUser });
      return;
    }

    const store = ensureStore();
    const user = store.users.find(
      (u) => u.username.toLowerCase() === username
    );
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Login yoki parol noto‘g‘ri.' });
      return;
    }
    if (!user.active) {
      res.status(403).json({
        error: 'Ushbu akkaunt Bosh akkaunt tomonidan nofaol qilingan.',
      });
      return;
    }

    const authUser: AuthenticatedUser = {
      id: user.id,
      username: user.username,
      displayName: user.displayName,
      role: user.role,
    };
    res.json({ token: signSessionToken(authUser), user: authUser });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    res.json({ user: req.authUser });
  });

  // 2. Super Admin Account Creation & Management
  app.get(
    '/api/accounts',
    requireAuth,
    requireSuperAdmin,
    (_req: AuthenticatedRequest, res) => {
      const store = ensureStore();
      const safeUsers = store.users.map((u) => ({
        id: u.id,
        username: u.username,
        displayName: u.displayName,
        role: u.role,
        active: u.active,
        createdAt: u.createdAt,
        tournamentCount: store.tournaments.filter((t) => t.ownerId === u.id)
          .length,
      }));
      res.json({ accounts: safeUsers });
    }
  );

  app.post(
    '/api/accounts',
    requireAuth,
    requireSuperAdmin,
    (req: AuthenticatedRequest, res) => {
      const username =
        typeof req.body?.username === 'string'
          ? req.body.username.trim().toLowerCase()
          : '';
      const displayName =
        typeof req.body?.displayName === 'string'
          ? req.body.displayName.trim()
          : '';
      const password =
        typeof req.body?.password === 'string' ? req.body.password : '';

      if (username.length < 3 || username.length > 32) {
        res.status(400).json({
          error: 'Login kamida 3 ta belgidan iborat bo‘lishi kerak.',
        });
        return;
      }
      if (!/^[a-zA-Z0-9._-]+$/.test(username)) {
        res.status(400).json({
          error:
            'Loginda faqat lotin harflari, raqamlar, nuqta va tire ishlatiladi.',
        });
        return;
      }
      if (password.length < 6 || password.length > 128) {
        res.status(400).json({
          error: 'Parol kamida 6 ta belgidan iborat bo‘lishi kerak.',
        });
        return;
      }

      const store = ensureStore();
      const envAdmin = getEnvSuperAdminConfig();
      if (
        (envAdmin && envAdmin.username.toLowerCase() === username) ||
        store.users.some((u) => u.username.toLowerCase() === username)
      ) {
        res.status(409).json({
          error: `"${username}" logini allaqachon band.`,
        });
        return;
      }

      const newUser: StoredUser = {
        id: `usr-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
        username,
        displayName: displayName || username,
        role: 'organizer',
        passwordHash: hashPassword(password),
        active: true,
        createdAt: Date.now(),
        createdBy: req.authUser!.id,
      };

      store.users.push(newUser);
      writeStore(store);

      res.status(201).json({
        account: {
          id: newUser.id,
          username: newUser.username,
          displayName: newUser.displayName,
          role: newUser.role,
          active: newUser.active,
          createdAt: newUser.createdAt,
          tournamentCount: 0,
        },
      });
    }
  );

  app.patch(
    '/api/accounts/:id',
    requireAuth,
    requireSuperAdmin,
    (req: AuthenticatedRequest, res) => {
      const targetId = req.params.id;
      const store = ensureStore();
      const target = store.users.find((u) => u.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'Akkaunt topilmadi.' });
        return;
      }
      if (target.id === req.authUser!.id && req.body?.active === false) {
        res.status(400).json({
          error: 'O‘zingizning faol Bosh akkauntingizni o‘chira olmaysiz.',
        });
        return;
      }

      if (typeof req.body?.active === 'boolean') {
        target.active = req.body.active;
      }
      if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
        target.displayName = req.body.displayName.trim().slice(0, 60);
      }
      if (typeof req.body?.password === 'string' && req.body.password.length > 0) {
        if (req.body.password.length < 6) {
          res.status(400).json({
            error: 'Yangi parol kamida 6 ta belgidan iborat bo‘lishi kerak.',
          });
          return;
        }
        target.passwordHash = hashPassword(req.body.password);
      }

      writeStore(store);
      res.json({
        account: {
          id: target.id,
          username: target.username,
          displayName: target.displayName,
          role: target.role,
          active: target.active,
          createdAt: target.createdAt,
          tournamentCount: store.tournaments.filter((t) => t.ownerId === target.id)
            .length,
        },
      });
    }
  );

  app.delete(
    '/api/accounts/:id',
    requireAuth,
    requireSuperAdmin,
    (req: AuthenticatedRequest, res) => {
      const targetId = req.params.id;
      const store = ensureStore();
      const target = store.users.find((u) => u.id === targetId);
      if (!target) {
        res.status(404).json({ error: 'Akkaunt topilmadi.' });
        return;
      }
      if (target.role === 'super_admin' || target.id === req.authUser!.id) {
        res.status(400).json({ error: 'Bosh akkauntni o‘chirib bo‘lmaydi.' });
        return;
      }

      store.users = store.users.filter((u) => u.id !== targetId);
      writeStore(store);
      res.json({ deleted: true });
    }
  );

  // 3. Authenticated Tournament Management (Create by Name -> Add Players -> Manage)
  app.get(
    '/api/tournaments',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const store = ensureStore();
      const user = req.authUser!;
      const list =
        user.role === 'super_admin'
          ? store.tournaments
          : store.tournaments.filter((t) => t.ownerId === user.id);

      const sorted = [...list].sort((a, b) => b.updatedAt - a.updatedAt);
      res.json({ tournaments: sorted });
    }
  );

  app.post(
    '/api/tournaments',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const name =
        typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      if (name.length < 2 || name.length > 100) {
        res.status(400).json({
          error: 'Turnir nomi 2 dan 100 ta belgiga qadar bo‘lishi kerak.',
        });
        return;
      }

      const store = ensureStore();
      const user = req.authUser!;

      const duplicate = store.tournaments.some(
        (t) => t.name.toLowerCase() === name.toLowerCase()
      );
      if (duplicate) {
        res.status(409).json({
          error: `"${name}" nomli turnir allaqachon mavjud. Boshqa nom kiriting.`,
        });
        return;
      }

      const now = Date.now();
      const newTournament: StoredTournament = {
        id: `trn-${now}-${crypto.randomBytes(4).toString('hex')}`,
        name,
        ownerId: user.id,
        ownerName: user.displayName,
        status: 'active',
        finishedAt: null,
        players: [],
        savedRounds: [],
        draftResult: null,
        settings: DEFAULT_SETTINGS,
        createdAt: now,
        updatedAt: now,
      };

      store.tournaments.push(newTournament);
      writeStore(store);
      res.status(201).json({ tournament: newTournament });
    }
  );

  app.put(
    '/api/tournaments/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const store = ensureStore();
      const user = req.authUser!;
      const idx = store.tournaments.findIndex((t) => t.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Turnir topilmadi.' });
        return;
      }

      const existing = store.tournaments[idx];
      if (user.role !== 'super_admin' && existing.ownerId !== user.id) {
        res.status(403).json({
          error: 'Sizda ushbu turnirni tahrirlash huquqi yo‘q.',
        });
        return;
      }

      const nextName =
        typeof req.body?.name === 'string' && req.body.name.trim().length >= 2
          ? req.body.name.trim().slice(0, 100)
          : existing.name;

      if (
        nextName.toLowerCase() !== existing.name.toLowerCase() &&
        store.tournaments.some(
          (t) =>
            t.id !== existing.id &&
            t.name.toLowerCase() === nextName.toLowerCase()
        )
      ) {
        res.status(409).json({
          error: `"${nextName}" nomli turnir allaqachon mavjud.`,
        });
        return;
      }

      const nextStatus: 'active' | 'finished' =
        req.body?.status === 'finished'
          ? 'finished'
          : req.body?.status === 'active'
            ? 'active'
            : (existing.status ?? 'active');

      const nextFinishedAt =
        nextStatus === 'finished'
          ? typeof req.body?.finishedAt === 'number'
            ? req.body.finishedAt
            : (existing.finishedAt ?? Date.now())
          : null;

      const updated: StoredTournament = {
        ...existing,
        name: nextName,
        status: nextStatus,
        finishedAt: nextFinishedAt,
        players: Array.isArray(req.body?.players)
          ? req.body.players
          : existing.players,
        savedRounds: Array.isArray(req.body?.savedRounds)
          ? req.body.savedRounds
          : existing.savedRounds,
        draftResult:
          req.body?.draftResult !== undefined
            ? req.body.draftResult
            : existing.draftResult,
        settings:
          req.body?.settings && typeof req.body.settings === 'object'
            ? { ...DEFAULT_SETTINGS, ...req.body.settings }
            : existing.settings,
        updatedAt: Date.now(),
      };

      store.tournaments[idx] = updated;
      writeStore(store);
      res.json({ tournament: updated });
    }
  );

  app.delete(
    '/api/tournaments/:id',
    requireAuth,
    (req: AuthenticatedRequest, res) => {
      const store = ensureStore();
      const user = req.authUser!;
      const existing = store.tournaments.find((t) => t.id === req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'Turnir topilmadi.' });
        return;
      }
      if (user.role !== 'super_admin' && existing.ownerId !== user.id) {
        res.status(403).json({
          error: 'Sizda ushbu turnirni o‘chirish huquqi yo‘q.',
        });
        return;
      }

      store.tournaments = store.tournaments.filter(
        (t) => t.id !== req.params.id
      );
      writeStore(store);
      res.json({ deleted: true });
    }
  );

  // 4. Public Demo Mode Search (Read-Only Standings Only, Search by Tournament Name)
  app.get('/api/public/tournaments', (req, res) => {
    const q =
      typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const store = ensureStore();

    const matched = store.tournaments
      .filter((t) => (!q ? true : t.name.toLowerCase().includes(q)))
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((t) => ({
        id: t.id,
        name: t.name,
        ownerName: t.ownerName,
        status: t.status ?? 'active',
        finishedAt: t.finishedAt ?? null,
        roundsCount: t.savedRounds.length,
        playersCount: t.players.filter((p) => p.active).length,
        updatedAt: t.updatedAt,
        standings: computePublicStandings(t),
      }));

    res.json({ tournaments: matched });
  });

  // Vite Dev Middleware or Static Production Build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TurMaster server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
