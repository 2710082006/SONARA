
const MOOD_PROFILES = {
  Happy: {
    energy: 0.8,
    valence: 0.9,
    description: "Bright and uplifting",
  },
  Chill: {
    energy: 0.3,
    valence: 0.6,
    description: "Calm and relaxing",
  },
  Focus: {
    energy: 0.35,
    valence: 0.5,
    description: "Balanced and focused",
  },
  Energetic: {
    energy: 0.95,
    valence: 0.75,
    description: "High energy and intensity",
  },
  Sad: {
    energy: 0.25,
    valence: 0.2,
    description: "Melancholic and emotional",
  },
};
function normalize(value) {
  if (
    value === null ||
    value === undefined ||
    (typeof value === "string" && value.trim() === "")
  ) {
    return null;
  }

  const number = Number(value);

  if (!Number.isFinite(number)) return null;

  return Math.min(1, Math.max(0, number));
}

export function classifyTrackSentiment(track) {
  if (!track) {
    return {
      mood: "Unknown",
      confidence: 0,
      description: "Track metadata unavailable",
      scores: {},
    };
  }

  const energy = normalize(track.energy);
  const valence = normalize(track.valence);

  if (energy === null || valence === null) {
    return {
      mood: "Unknown",
      confidence: 0,
      description: "Insufficient energy or valence metadata",
      scores: {},
    };
  }

  const distances = Object.entries(MOOD_PROFILES).map(
    ([mood, profile]) => {
      const distance = Math.sqrt(
        Math.pow(energy - profile.energy, 2) +
        Math.pow(valence - profile.valence, 2)
      );

      return {
        mood,
        distance,
        description: profile.description,
      };
    }
  );

  distances.sort((a, b) => a.distance - b.distance);

  const bestMatch = distances[0];

  const scores = Object.fromEntries(
    distances.map((item) => [
      item.mood,
      Math.round(
        Math.max(0, 1 - item.distance / Math.sqrt(2)) * 100
      ),
    ])
  );

  return {
    mood: bestMatch.mood,
    confidence: scores[bestMatch.mood],
    description: bestMatch.description,
    scores,
  };
}
