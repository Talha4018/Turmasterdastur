import {
  Match,
  PairingGenerationResult,
  Player,
  SavedRound,
} from '../types/tournament';

/**
 * Canonical unordered pair key so (A, B) and (B, A) map identically.
 */
export function canonicalPairKey(idA: string, idB: string): string {
  return idA < idB ? `${idA}::${idB}` : `${idB}::${idA}`;
}

/**
 * Extracts all previously played pairs and bye counts from saved rounds.
 */
export function extractTournamentHistory(rounds: SavedRound[]): {
  playedPairs: Set<string>;
  byeCounts: Record<string, number>;
  matchHistoryMap: Map<string, { roundNumber: number; match: Match }>;
} {
  const playedPairs = new Set<string>();
  const byeCounts: Record<string, number> = {};
  const matchHistoryMap = new Map<string, { roundNumber: number; match: Match }>();

  for (const round of rounds) {
    if (round.byePlayerId) {
      byeCounts[round.byePlayerId] = (byeCounts[round.byePlayerId] || 0) + 1;
    }
    for (const m of round.matches) {
      const key = canonicalPairKey(m.p1Id, m.p2Id);
      playedPairs.add(key);
      matchHistoryMap.set(key, { roundNumber: round.roundNumber, match: m });
    }
  }

  return { playedPairs, byeCounts, matchHistoryMap };
}

/**
 * Strict verification algorithm ensuring:
 * 1. No pair in candidate matches has ever played in previous rounds.
 * 2. No player appears more than once in the same round.
 * 3. No player is paired against themselves.
 */
export function verifyNoRepeatMatchups(
  matches: Match[],
  byePlayerId: string | null,
  playedPairs: Set<string>
): { valid: boolean; reason?: string } {
  const seenPlayers = new Set<string>();

  if (byePlayerId) {
    seenPlayers.add(byePlayerId);
  }

  for (const match of matches) {
    if (match.p1Id === match.p2Id) {
      return { valid: false, reason: "O'yinchi o'zi bilan juftlashtirilgan." };
    }
    if (seenPlayers.has(match.p1Id) || seenPlayers.has(match.p2Id)) {
      return { valid: false, reason: "Bir o'yinchi bir turda ikki marta tushgan." };
    }
    seenPlayers.add(match.p1Id);
    seenPlayers.add(match.p2Id);

    const key = canonicalPairKey(match.p1Id, match.p2Id);
    if (playedPairs.has(key)) {
      return {
        valid: false,
        reason: "Avvalgi turlarda o'ynagan juftlik takrorlandi.",
      };
    }
  }

  return { valid: true };
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds adjacency list of unplayed opponents for a given subset of player IDs.
 */
function buildUnplayedAdjacency(
  playerIds: string[],
  playedPairs: Set<string>
): Map<string, string[]> {
  const adj = new Map<string, string[]>();
  for (const id of playerIds) {
    adj.set(id, []);
  }
  for (let i = 0; i < playerIds.length; i++) {
    for (let j = i + 1; j < playerIds.length; j++) {
      const a = playerIds[i];
      const b = playerIds[j];
      if (!playedPairs.has(canonicalPairKey(a, b))) {
        adj.get(a)!.push(b);
        adj.get(b)!.push(a);
      }
    }
  }
  return adj;
}

/**
 * Randomized backtracking solver with Minimum Remaining Values (MRV) heuristic
 * to find a perfect matching on the unplayed edges graph.
 */
function findRandomPerfectMatching(
  playerIds: string[],
  playedPairs: Set<string>,
  avoidPairs?: Set<string>,
  maxSteps = 40000
): Array<[string, string]> | null {
  if (playerIds.length === 0) return [];
  if (playerIds.length % 2 !== 0) return null;

  const adj = buildUnplayedAdjacency(playerIds, playedPairs);

  // Quick degree-0 failure check
  for (const id of playerIds) {
    if ((adj.get(id)?.length ?? 0) === 0) {
      return null;
    }
  }

  const remaining = new Set<string>(playerIds);
  const result: Array<[string, string]> = [];
  let steps = 0;

  function solve(): boolean {
    if (remaining.size === 0) return true;
    steps++;
    if (steps > maxSteps) return false;

    // Pick unmatched vertex with fewest available unmatched neighbors (MRV)
    let minDegree = Infinity;
    let candidates: string[] = [];

    for (const u of remaining) {
      let deg = 0;
      const neighbors = adj.get(u)!;
      for (const v of neighbors) {
        if (remaining.has(v)) deg++;
      }
      if (deg === 0) return false;
      if (deg < minDegree) {
        minDegree = deg;
        candidates = [u];
      } else if (deg === minDegree) {
        candidates.push(u);
      }
    }

    const u = candidates[Math.floor(Math.random() * candidates.length)];
    let availableNeighbors = adj.get(u)!.filter((v) => remaining.has(v));
    availableNeighbors = shuffleArray(availableNeighbors);

    // If re-rolling a draft, prefer pairs not in previousDraft
    if (avoidPairs && avoidPairs.size > 0) {
      availableNeighbors.sort((a, b) => {
        const aAvoid = avoidPairs.has(canonicalPairKey(u, a)) ? 1 : 0;
        const bAvoid = avoidPairs.has(canonicalPairKey(u, b)) ? 1 : 0;
        return aAvoid - bAvoid;
      });
    }

    remaining.delete(u);
    for (const v of availableNeighbors) {
      remaining.delete(v);
      result.push([u, v]);
      if (solve()) return true;
      result.pop();
      remaining.add(v);
    }
    remaining.add(u);

    return false;
  }

  return solve() ? result : null;
}

/**
 * Checks whether at least one further perfect matching exists after removing
 * the candidate pairs (1-step lookahead to prevent splitting K_n into odd islands like K_3 + K_3).
 */
function hasNextRoundFeasibility(
  allActiveIds: string[],
  candidatePairs: Array<[string, string]>,
  playedPairs: Set<string>,
  byeCounts: Record<string, number>,
  currentByeId: string | null
): boolean {
  const nextPlayed = new Set(playedPairs);
  for (const [a, b] of candidatePairs) {
    nextPlayed.add(canonicalPairKey(a, b));
  }

  // Check if any unplayed edges even remain
  let unplayedEdgesLeft = 0;
  for (let i = 0; i < allActiveIds.length; i++) {
    for (let j = i + 1; j < allActiveIds.length; j++) {
      if (!nextPlayed.has(canonicalPairKey(allActiveIds[i], allActiveIds[j]))) {
        unplayedEdgesLeft++;
      }
    }
  }
  if (unplayedEdgesLeft === 0) return true;

  if (allActiveIds.length % 2 === 0) {
    // Next round should have a perfect matching
    return findRandomPerfectMatching(allActiveIds, nextPlayed, undefined, 8000) !== null;
  } else {
    // Next round should have at least one fair bye choice leaving a perfect matching
    const nextByeCounts = { ...byeCounts };
    if (currentByeId) {
      nextByeCounts[currentByeId] = (nextByeCounts[currentByeId] || 0) + 1;
    }
    const sortedByBye = [...allActiveIds].sort(
      (a, b) => (nextByeCounts[a] || 0) - (nextByeCounts[b] || 0)
    );
    for (const candidateBye of sortedByBye.slice(0, 6)) {
      const subset = allActiveIds.filter((id) => id !== candidateBye);
      if (findRandomPerfectMatching(subset, nextPlayed, undefined, 5000) !== null) {
        return true;
      }
    }
    return false;
  }
}

/**
 * Fallback maximum-cardinality randomized matching when roster was modified mid-tournament
 * and a full round matching no longer exists without repeats.
 */
function findMaximalUnplayedMatching(
  playerIds: string[],
  playedPairs: Set<string>
): Array<[string, string]> {
  const adj = buildUnplayedAdjacency(playerIds, playedPairs);
  const shuffled = shuffleArray(playerIds);
  const used = new Set<string>();
  const pairs: Array<[string, string]> = [];

  // Process lowest-degree nodes first to maximize pairing count
  shuffled.sort((a, b) => (adj.get(a)?.length ?? 0) - (adj.get(b)?.length ?? 0));

  for (const u of shuffled) {
    if (used.has(u)) continue;
    const avail = shuffleArray(adj.get(u)!.filter((v) => !used.has(v)));
    if (avail.length > 0) {
      // Pick neighbor with smallest remaining degree
      avail.sort((a, b) => {
        const degA = adj.get(a)!.filter((x) => !used.has(x)).length;
        const degB = adj.get(b)!.filter((x) => !used.has(x)).length;
        return degA - degB;
      });
      const v = avail[0];
      used.add(u);
      used.add(v);
      pairs.push([u, v]);
    }
  }

  return pairs;
}

/**
 * Generates a random non-repeating round of matchups for active players.
 */
export function generateRandomNonRepeatingRound(
  players: Player[],
  savedRounds: SavedRound[],
  previousDraftMatches?: Match[]
): PairingGenerationResult {
  const activePlayers = players.filter((p) => p.active);
  const activeIds = activePlayers.map((p) => p.id);
  const { playedPairs, byeCounts } = extractTournamentHistory(savedRounds);

  // Count unique pairs among currently active players
  let totalUniquePairsCount = 0;
  let playedUniquePairsCount = 0;
  for (let i = 0; i < activeIds.length; i++) {
    for (let j = i + 1; j < activeIds.length; j++) {
      totalUniquePairsCount++;
      if (playedPairs.has(canonicalPairKey(activeIds[i], activeIds[j]))) {
        playedUniquePairsCount++;
      }
    }
  }

  if (activePlayers.length < 2) {
    return {
      matches: [],
      byePlayerId: null,
      exhausted: false,
      isPartial: false,
      verificationPassed: true,
      playedUniquePairsCount,
      totalUniquePairsCount,
      message: "Qur'a tashlash uchun kamida 2 ta faol o'yinchi kerak.",
    };
  }

  if (playedUniquePairsCount >= totalUniquePairsCount) {
    return {
      matches: [],
      byePlayerId: null,
      exhausted: true,
      isPartial: false,
      verificationPassed: true,
      playedUniquePairsCount,
      totalUniquePairsCount,
      message:
        "Barcha mumkin bo'lgan noyob juftliklar avvalgi turlarda o'ynab bo'lindi. Hech kim qayta tushmasligi uchun yangi tur yaratilmadi.",
    };
  }

  const avoidPairs = new Set<string>();
  if (previousDraftMatches) {
    for (const m of previousDraftMatches) {
      avoidPairs.add(canonicalPairKey(m.p1Id, m.p2Id));
    }
  }

  let chosenPairs: Array<[string, string]> | null = null;
  let chosenByeId: string | null = null;

  if (activeIds.length % 2 === 0) {
    // Even number of players: try up to 20 randomized attempts with 1-step lookahead
    let fallbackMatching: Array<[string, string]> | null = null;

    for (let attempt = 0; attempt < 20; attempt++) {
      const candidate = findRandomPerfectMatching(
        activeIds,
        playedPairs,
        attempt < 10 ? avoidPairs : undefined
      );
      if (!candidate) break;
      if (!fallbackMatching) fallbackMatching = candidate;

      if (hasNextRoundFeasibility(activeIds, candidate, playedPairs, byeCounts, null)) {
        chosenPairs = candidate;
        break;
      }
    }

    if (!chosenPairs && fallbackMatching) {
      chosenPairs = fallbackMatching;
    }
  } else {
    // Odd number of players: group by byeCounts ascending and shuffle within each tier
    const byeGroups = new Map<number, string[]>();
    for (const id of activeIds) {
      const c = byeCounts[id] || 0;
      if (!byeGroups.has(c)) byeGroups.set(c, []);
      byeGroups.get(c)!.push(id);
    }
    const orderedByeCandidates: string[] = [];
    for (const count of [...byeGroups.keys()].sort((a, b) => a - b)) {
      orderedByeCandidates.push(...shuffleArray(byeGroups.get(count)!));
    }

    let fallbackResult: { pairs: Array<[string, string]>; byeId: string } | null = null;

    for (const byeCandidate of orderedByeCandidates) {
      const subset = activeIds.filter((id) => id !== byeCandidate);
      for (let attempt = 0; attempt < 6; attempt++) {
        const candidate = findRandomPerfectMatching(
          subset,
          playedPairs,
          attempt < 3 ? avoidPairs : undefined
        );
        if (!candidate) break;

        if (!fallbackResult) {
          fallbackResult = { pairs: candidate, byeId: byeCandidate };
        }

        if (
          hasNextRoundFeasibility(
            activeIds,
            candidate,
            playedPairs,
            byeCounts,
            byeCandidate
          )
        ) {
          chosenPairs = candidate;
          chosenByeId = byeCandidate;
          break;
        }
      }
      if (chosenPairs) break;
    }

    if (!chosenPairs && fallbackResult) {
      chosenPairs = fallbackResult.pairs;
      chosenByeId = fallbackResult.byeId;
    }
  }

  let isPartial = false;
  if (!chosenPairs) {
    // Fallback to maximal non-repeating matching if full round is impossible due to roster edits
    chosenPairs = findMaximalUnplayedMatching(activeIds, playedPairs);
    isPartial = true;
    const pairedSet = new Set(chosenPairs.flat());
    const leftover = activeIds.filter((id) => !pairedSet.has(id));
    if (leftover.length === 1) {
      chosenByeId = leftover[0];
    } else {
      chosenByeId = null;
    }
  }

  // Randomize side (P1 vs P2) and match display order
  const matches: Match[] = shuffleArray(chosenPairs).map(([a, b], idx) => {
    const flip = Math.random() < 0.5;
    const p1Id = flip ? a : b;
    const p2Id = flip ? b : a;
    return {
      id: `m-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      p1Id,
      p2Id,
      score1: '',
      score2: '',
      outcome: null,
    };
  });

  const verification = verifyNoRepeatMatchups(matches, chosenByeId, playedPairs);

  return {
    matches,
    byePlayerId: chosenByeId,
    exhausted: matches.length === 0,
    isPartial,
    verificationPassed: verification.valid,
    playedUniquePairsCount,
    totalUniquePairsCount,
    message: !verification.valid
      ? verification.reason
      : isPartial
        ? "Ba'zi o'yinchilar allaqachon barcha raqiblar bilan o'ynagani sababli qolgan noyob juftliklar tuzildi."
        : undefined,
  };
}
