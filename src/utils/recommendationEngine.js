
export function getPersonalizedRecommendations({
  tracks = [],
  mood = "",
  favorites = [],
  recentlyPlayed = [],
  currentTrackId = null,
  limit = 5,
}) {
  const favoriteIds = new Set(
    favorites.map((track) => String(track.id ?? track._id))
  );

  const recentIds = new Set(
    recentlyPlayed.map((track) => String(track.id ?? track._id))
  );

  const currentId =
    currentTrackId == null ? null : String(currentTrackId);

  return tracks
    .filter((track) => {
      const id = String(track.id ?? track._id);

      return id !== currentId && !recentIds.has(id);
    })
    .map((track) => {
      let score = 0;
      const reasons = [];

      if (
        mood &&
        track.mood?.toLowerCase() === mood.toLowerCase()
      ) {
        score += 50;
        reasons.push(`Matches your ${mood} mood`);
      }

      const id = String(track.id ?? track._id);

      if (favoriteIds.has(id)) {
        score += 30;
        reasons.push("From your favorites");
      }

      if (track.genre) {
        score += 10;
        reasons.push(`${track.genre} vibes`);
      }

      return {
        ...track,
        recommendationScore: score,
        recommendationReason:
          reasons[0] || "Discover something new",
      };
    })
    .sort(
      (a, b) => b.recommendationScore - a.recommendationScore
    )
    .slice(0, limit);
}
