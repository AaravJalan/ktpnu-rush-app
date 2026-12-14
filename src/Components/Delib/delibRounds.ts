/** Fixed rush voting rounds — matches Publish Results progression. */
export const DELIB_ROUNDS = [
  {
    id: "networking",
    name: "Networking",
    publishLabel: "Networking Night",
    /** Everyone who applied (pre-coffee). */
    minStage: 0,
    maxStage: 1,
    /** Stage written to survivors when this round is published. */
    nextStage: 2,
  },
  {
    id: "coffee",
    name: "Coffee Chats",
    publishLabel: "Coffee Chats",
    /** Advanced past networking publish (stage → 2). */
    minStage: 2,
    maxStage: 2,
    nextStage: 3,
  },
  {
    id: "social_group",
    name: "Social + Group",
    publishLabel: "Group Interviews",
    /** Advanced past coffee publish (stage → 3). */
    minStage: 3,
    maxStage: 3,
    nextStage: 4,
  },
  {
    id: "indivs",
    name: "Individual Interviews",
    publishLabel: "Individual Interviews",
    /** Advanced past social/group publish (stage → 4). */
    minStage: 4,
    maxStage: 4,
    nextStage: 5,
  },
] as const;

export type DelibRoundId = (typeof DELIB_ROUNDS)[number]["id"];

export type StarScore = { sum: number; count: number; avg: number };

export function getDelibRound(roundId: string | undefined) {
  return DELIB_ROUNDS.find((r) => r.id === roundId);
}

export function getRoundIndex(roundId: string) {
  return DELIB_ROUNDS.findIndex((r) => r.id === roundId);
}

/** Round N unlocks only after round N-1 has been published. */
export function isRoundUnlocked(
  roundId: string,
  published: Record<string, boolean>
) {
  const idx = getRoundIndex(roundId);
  if (idx < 0) return false;
  if (idx === 0) return true;
  const prev = DELIB_ROUNDS[idx - 1];
  return !!published[prev.id];
}

/** True if this rushee belongs in the given delib round's pool. */
export function isInDelibRound(
  user: {
    admin?: boolean;
    readonly?: boolean;
    completed_application?: boolean;
    fullName?: string;
    dropped?: boolean;
    pending_drop?: boolean;
    stage?: number;
  },
  roundId: string,
  opts?: { includeDropped?: boolean }
) {
  const round = getDelibRound(roundId);
  if (!round) return false;
  if (user.admin || user.readonly) return false;
  if (!user.completed_application || !user.fullName) return false;
  // pending_drop = cut in delibs but not published yet; still exclude from live voting pool.
  if (!opts?.includeDropped && (user.dropped || user.pending_drop)) return false;

  const stage = Number(user.stage);
  const normalized = Number.isFinite(stage) ? stage : 0;
  return opts?.includeDropped
    ? normalized >= round.minStage
    : normalized >= round.minStage && normalized <= round.maxStage;
}

export function emptyStarScore(): StarScore {
  return { sum: 0, count: 0, avg: 0 };
}

/** Aggregate votes from one round's `delib_votes/{roundId}` tree. */
export function scoresFromRoundVotes(byVoter: Record<string, any> | null) {
  const scores: Record<string, StarScore> = {};
  Object.values(byVoter || {}).forEach((voterVotes: any) => {
    Object.entries(voterVotes || {}).forEach(([applicantUid, vote]: any) => {
      const stars = Number(vote?.stars) || 0;
      if (!stars) return;
      if (!scores[applicantUid]) scores[applicantUid] = emptyStarScore();
      scores[applicantUid].sum += stars;
      scores[applicantUid].count += 1;
      scores[applicantUid].avg =
        scores[applicantUid].sum / scores[applicantUid].count;
    });
  });
  return scores;
}

/**
 * Aggregate stars across rounds up to `throughRoundId` (inclusive).
 * Uses every vote cast in those rounds.
 */
export function aggregateScoresThrough(
  votesByRound: Record<string, Record<string, StarScore>>,
  throughRoundId: string
) {
  const through = getRoundIndex(throughRoundId);
  const scores: Record<string, StarScore> = {};
  DELIB_ROUNDS.forEach((round, idx) => {
    if (idx > through) return;
    const roundScores = votesByRound[round.id] || {};
    Object.entries(roundScores).forEach(([uid, s]) => {
      if (!scores[uid]) scores[uid] = emptyStarScore();
      scores[uid].sum += s.sum;
      scores[uid].count += s.count;
      scores[uid].avg = scores[uid].count
        ? scores[uid].sum / scores[uid].count
        : 0;
    });
  });
  return scores;
}
