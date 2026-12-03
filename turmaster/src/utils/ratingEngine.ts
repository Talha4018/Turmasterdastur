import {
  Match,
  Player,
  PlayerStanding,
  RatingDelta,
  SavedRound,
  TournamentSettings,
} from '../types/tournament';
import { canonicalPairKey, extractTournamentHistory } from './pairingEngine';

export const DEFAULT_SETTINGS: TournamentSettings = {
  winPoints: 3,
  drawPoints: 1,
  lossPoints: 0,
  byePoints: 1,
  kFactor: 32,
  defaultRating: 1000,
};

/**
 * Standard Elo expected score formula.
 */
export function expectedEloScore(ratingA: number, ratingB: number): number {
  return 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
}

/**
 * Computes Elo rating changes for a single round given current player ratings.
 */
export function computeRoundRatingDeltas(
  matches: Match[],
  currentRatings: Record<string, number>,
  kFactor: number
): Record<string, RatingDelta> {
  const deltas: Record<string, RatingDelta> = {};

  for (const match of matches) {
    const r1 = currentRatings[match.p1Id] ?? 1000;
    const r2 = currentRatings[match.p2Id] ?? 1000;

    if (!match.outcome) continue;

    const e1 = expectedEloScore(r1, r2);
    const s1 = match.outcome === 'p1' ? 1 : match.outcome === 'draw' ? 0.5 : 0;
    const delta1 = Math.round(kFactor * (s1 - e1));
    const delta2 = -delta1;

    deltas[match.p1Id] = {
      before: r1,
      after: r1 + delta1,
      delta: delta1,
    };
    deltas[match.p2Id] = {
      before: r2,
      after: r2 + delta2,
      delta: delta2,
    };
  }

  return deltas;
}

/**
 * Deterministically recomputes all player standings, stats, and Elo ratings
 * from the saved rounds history so everything stays consistent even after undo/edit.
 */
export function recalculateStandings(
  players: Player[],
  savedRounds: SavedRound[],
  settings: TournamentSettings
): {
  standings: PlayerStanding[];
  currentRatings: Record<string, number>;
} {
  const statsMap = new Map<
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

  for (const p of players) {
    statsMap.set(p.id, {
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

  const orderedRounds = [...savedRounds].sort(
    (a, b) => a.roundNumber - b.roundNumber
  );

  for (const round of orderedRounds) {
    // Snapshot current ratings before applying this round
    const preRoundRatings: Record<string, number> = {};
    for (const [id, st] of statsMap.entries()) {
      preRoundRatings[id] = st.rating;
    }

    const roundDeltas = computeRoundRatingDeltas(
      round.matches,
      preRoundRatings,
      settings.kFactor
    );

    // Clear previous lastDelta only if this is the latest round
    const isLatestRound =
      round.roundNumber === orderedRounds[orderedRounds.length - 1]?.roundNumber;

    if (round.byePlayerId && statsMap.has(round.byePlayerId)) {
      const byeStat = statsMap.get(round.byePlayerId)!;
      byeStat.byes += 1;
      byeStat.points += settings.byePoints;
      if (isLatestRound) {
        byeStat.lastDelta = 0;
      }
    }

    for (const match of round.matches) {
      const s1 = statsMap.get(match.p1Id);
      const s2 = statsMap.get(match.p2Id);
      if (!s1 || !s2 || !match.outcome) continue;

      s1.played += 1;
      s2.played += 1;

      const n1 = Number(match.score1);
      const n2 = Number(match.score2);
      if (
        match.score1.trim() !== '' &&
        match.score2.trim() !== '' &&
        !Number.isNaN(n1) &&
        !Number.isNaN(n2)
      ) {
        s1.goalsFor += n1;
        s1.goalsAgainst += n2;
        s2.goalsFor += n2;
        s2.goalsAgainst += n1;
      }

      if (match.outcome === 'p1') {
        s1.wins += 1;
        s1.points += settings.winPoints;
        s1.form.push('G');

        s2.losses += 1;
        s2.points += settings.lossPoints;
        s2.form.push('M');
      } else if (match.outcome === 'p2') {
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

      const d1 = roundDeltas[match.p1Id];
      const d2 = roundDeltas[match.p2Id];
      if (d1) {
        s1.rating = d1.after;
        if (isLatestRound) s1.lastDelta = d1.delta;
      }
      if (d2) {
        s2.rating = d2.after;
        if (isLatestRound) s2.lastDelta = d2.delta;
      }
    }
  }

  const { playedPairs } = extractTournamentHistory(savedRounds);
  const activeIds = players.filter((p) => p.active).map((p) => p.id);

  const standings: PlayerStanding[] = players.map((player) => {
    const st = statsMap.get(player.id)!;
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

  // Sort by Points desc -> Rating desc -> GoalDiff desc -> Wins desc -> Name asc
  standings.sort((a, b) => {
    if (a.player.active !== b.player.active) return a.player.active ? -1 : 1;
    if (b.points !== a.points) return b.points - a.points;
    if (b.rating !== a.rating) return b.rating - a.rating;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.player.name.localeCompare(b.player.name, 'uz');
  });

  standings.forEach((row, idx) => {
    row.rank = idx + 1;
  });

  const currentRatings: Record<string, number> = {};
  for (const row of standings) {
    currentRatings[row.player.id] = row.rating;
  }

  return { standings, currentRatings };
}
