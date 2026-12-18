import Track from "../models/Track.js";

const STOP_WORDS = new Set([
  "the", "a", "an", "is", "are", "was", "for", "to", "of",
  "in", "on", "with", "and", "or", "me", "my", "i", "we",
  "you", "suggest", "recommend", "please", "track", "song",
  "music", "something", "like", "what", "which", "can",
]);

const MOOD_RULES = [
  {
    keywords: ["energetic", "energy", "workout", "party", "dance"],
    test: (track) => track.energy >= 0.7,
  },
  {
    keywords: ["chill", "relax", "calm", "peaceful"],
    test: (track) => track.energy <= 0.45,
  },
  {
    keywords: ["focus", "study", "concentration"],
    test: (track) => track.energy >= 0.25 && track.energy <= 0.65,
  },
  {
    keywords: ["happy", "joy", "uplifting"],
    test: (track) => track.valence >= 0.65,
  },
  {
    keywords: ["sad", "melancholy", "emotional"],
    test: (track) => track.valence <= 0.35,
  },
];

function getTokens(value = "") {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word));
}

export async function retrieveRelevantTracks(question, limit = 6) {
  const tracks = await Track.find()
    .select("title artist genre bpm camelotKey energy valence")
      .sort({ createdAt: -1 })
    .limit(300)
    .lean();
console.log("Total tracks fetched:", tracks.length);

console.log(
  "Track energy data:",
  tracks.map((track) => ({
    title: track.title,
    energy: track.energy,
    genre: track.genre,
  }))
);
  const questionTokens = new Set(getTokens(question));

  const matchedMoodRules = MOOD_RULES.filter((rule) =>
    rule.keywords.some((keyword) =>
      question.toLowerCase().includes(keyword)
    )
  );

  const rankedTracks = tracks.map((track) => {
    const trackTokens = getTokens(
      `${track.title} ${track.artist} ${track.genre}`
    );

    const matchedWords = trackTokens.filter((token) =>
      questionTokens.has(token)
    ).length;

    const moodMatch = matchedMoodRules.some((rule) =>
      rule.test(track)
    );

    return {
      ...track,
      retrievalScore: matchedWords * 2 + (moodMatch ? 3 : 0),
      retrievalReason: [
        matchedWords > 0 ? "Keyword match" : null,
        moodMatch ? "Mood match" : null,
      ].filter(Boolean),
    };
  });

  const relevantTracks = rankedTracks
    .filter((track) => track.retrievalScore > 0)
    .sort((a, b) => b.retrievalScore - a.retrievalScore)
    .slice(0, limit);

  // For general questions, provide a small library sample.
  if (relevantTracks.length === 0 && matchedMoodRules.length === 0) {
    return rankedTracks.slice(0, Math.min(3, limit));
  }

  return relevantTracks;
}