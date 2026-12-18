
const CAMELOT_KEYS = new Set([
  ...Array.from({ length: 12 }, (_, i) => `${i + 1}A`),
  ...Array.from({ length: 12 }, (_, i) => `${i + 1}B`),
]);

export function isBpmCompatible(currentBpm, candidateBpm) {
  if (
    !Number.isFinite(currentBpm) ||
    !Number.isFinite(candidateBpm) ||
    currentBpm <= 0 ||
    candidateBpm <= 0
  ) {
    return false;
  }

  return [0.5, 1, 2].some((factor) => {
    const adjustedBpm = candidateBpm * factor;
    const difference =
      Math.abs(currentBpm - adjustedBpm) / currentBpm;

    return difference <= 0.08 + Number.EPSILON;
  });
}

export function isCamelotCompatible(keyA, keyB) {
  if (
    typeof keyA !== "string" ||
    typeof keyB !== "string" ||
    !CAMELOT_KEYS.has(keyA) ||
    !CAMELOT_KEYS.has(keyB)
  ) {
    return false;
  }

  const numberA = Number(keyA.slice(0, -1));
  const numberB = Number(keyB.slice(0, -1));
  const letterA = keyA.slice(-1);
  const letterB = keyB.slice(-1);

  // Same key.
  if (keyA === keyB) return true;

  // Adjacent numbers, including 12 <-> 1.
  if (letterA === letterB) {
    const distance = Math.abs(numberA - numberB);
    return distance === 1 || distance === 11;
  }

  // Same number, opposite letter.
  return numberA === numberB;
}

export function isSegueCompatible(current, candidate) {
  if (!current || !candidate) return false;

  return (
    isBpmCompatible(current.bpm, candidate.bpm) &&
    isCamelotCompatible(
      current.camelotKey,
      candidate.camelotKey
    )
  );
}

export function rankSegueCandidates(
  current,
  candidates,
  recentTrackIds = []
) {
  if (
    !current ||
    !Array.isArray(candidates) ||
    !Array.isArray(recentTrackIds)
  ) {
    return [];
  }

const recentIndex = new Map(
  recentTrackIds.map((id, index) => [
    String(id),
    index,
  ])
);
  return candidates
    .filter(
      (candidate) =>
        candidate &&
        String(candidate._id) !== String(current._id) &&
        isSegueCompatible(current, candidate)
    )
    .map((candidate) => {
      const sameKey =
        candidate.camelotKey === current.camelotKey;

      const sameLetter =
        candidate.camelotKey.slice(-1) ===
        current.camelotKey.slice(-1);

      // Ranking heuristic: exact key > adjacent same-letter key
      // > compatible opposite-letter key.
      const harmonicScore = sameKey
        ? 1
        : sameLetter
          ? 0.8
          : 0.6;

      // Expected energy range is 0–1.
      // Missing/invalid energy receives a neutral score.
      
      const currentEnergy = Number.isFinite(current.energy)
        ? Math.min(1, Math.max(0, current.energy))
        : null;

      const candidateEnergy = Number.isFinite(candidate.energy)
        ? Math.min(1, Math.max(0, candidate.energy))
        : null;

      const currentValence = Number.isFinite(current.valence)
        ? Math.min(1, Math.max(0, current.valence))
        : null;

      const candidateValence = Number.isFinite(candidate.valence)
        ? Math.min(1, Math.max(0, candidate.valence))
        : null;

      // Energy similarity
      const energyScore =
        currentEnergy === null || candidateEnergy === null
          ? null
          : 1 - Math.abs(currentEnergy - candidateEnergy);

      // Sentiment / mood similarity using valence
      const sentimentScore =
        currentValence === null || candidateValence === null
          ? null
          : 1 - Math.abs(currentValence - candidateValence);

      // Combine available mood signals
      const moodScores = [
        energyScore,
        sentimentScore,
      ].filter((value) => value !== null);

      const moodScore =
        moodScores.length > 0
          ? moodScores.reduce((sum, value) => sum + value, 0) /
            moodScores.length
          : 0.5;

const recentPosition = recentIndex.get(String(candidate._id));
const recencyScore =
  recentPosition === undefined
    ? 1
    : Math.min(
        1,
        recentPosition / recentTrackIds.length
      );
const score =
  0.5 * harmonicScore +
  0.3 * moodScore +
  0.2 * recencyScore;


      return {
        track: candidate,
        score: Number(score.toFixed(4)),
      };
    })
    .sort((a, b) => b.score - a.score);
}
