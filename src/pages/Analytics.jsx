
import { useMemo } from "react";
import {
  BarChart3,
  Heart,
  Music2,
  Disc3,
  Clock3,
} from "lucide-react";
import { useMusic } from "../context/useMusic";
import "./Analytics.css";

export default function Analytics() {
  const { recentTracks = [], favorites = [], currentTrack , listeningStats = {},} = useMusic();
const analyticsTracks = Object.entries(listeningStats)
  .map(([id, stats]) => ({ id, ...stats }))
  .sort((a, b) => b.listeningSeconds - a.listeningSeconds);

const totalListeningSeconds = analyticsTracks.reduce(
  (total, track) => total + track.listeningSeconds,
  0
);

const totalPlays = analyticsTracks.reduce(
  (total, track) => total + track.playCount,
  0
);
const formatListeningTime = (seconds = 0) => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
};
const topTracks = [...analyticsTracks]
  .sort((a, b) => b.playCount - a.playCount)
  .slice(0, 5);
  const topGenres = useMemo(() => {
    const counts = {};

    recentTracks.forEach((track) => {
      const genre = track.genre || "Unknown";
      counts[genre] = (counts[genre] || 0) + 1;
    });

    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [recentTracks]);

  const stats = [
    {
      label: "Recently Played",
      value: recentTracks.length,
      icon: Music2,
    },
    {
      label: "Favorite Tracks",
      value: favorites.length,
      icon: Heart,
    },
    {
      label: "Top Genres",
      value: topGenres.length,
      icon: Disc3,
    },
    {
      label: "Now Playing",
      value: currentTrack?.title || "Nothing playing",
      icon: Clock3,
    },
    {
  label: "Total Listening Time",
  value: formatListeningTime(totalListeningSeconds),
  icon: Clock3,
},
{
  label: "Total Plays",
  value: totalPlays,
  icon: BarChart3,
},
  ];

  return (
    <main className="analytics-page">
      <header className="analytics-hero">
        <div>
          <span className="analytics-eyebrow">
            YOUR MUSIC INSIGHTS
          </span>
          <h1>Music Analytics</h1>
          <p>Discover your listening habits and favorite sounds.</p>
        </div>
        <BarChart3 size={42} />
      </header>

      <section className="analytics-stats">
        {stats.map(({ label, value, icon: Icon }) => (
          <article className="analytics-card" key={label}>
            <div className="analytics-card-icon">
              <Icon size={21} />
            </div>
            <p>{label}</p>
            <h2>{value}</h2>
          </article>
        ))}
      </section>

      <section className="analytics-panel">
        <h2>Top Genres</h2>
        {topGenres.length > 0 ? (
          topGenres.map(([genre, count]) => (
            <div className="genre-row" key={genre}>
              <div className="genre-label">
                <span>{genre}</span>
                <span>{count} recent tracks</span>
              </div>
              <div className="genre-bar">
                <div
                  style={{
                    width: `${(count / topGenres[0][1]) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))
        ) : (
          <p className="analytics-empty">
            Play some music to discover your top genres.
          </p>
        )}
      </section>

      <section className="analytics-panel">
        <h2>Recently Played</h2>
        {recentTracks.length > 0 ? (
          <div className="analytics-track-list">
            {recentTracks.slice(0, 8).map((track, index) => (
              <div
                className="analytics-track"
                key={track.id || track._id || `${track.title}-${index}`}
              >
                <Music2 size={18} />
                <div>
                  <strong>{track.title || "Untitled track"}</strong>
                  <p>{track.artist || "Unknown artist"}</p>
                </div>
                <span>{track.genre || "Unknown genre"}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="analytics-empty">
            Your recently played tracks will appear here.
          </p>
        )}
      </section>
      <section className="top-tracks-section">
  <div className="analytics-section-heading">
    <h2>Most Played Tracks</h2>
    <p>Your personal listening leaderboard</p>
  </div>

  {topTracks.length === 0 ? (
    <p className="analytics-empty">
      Start listening to music to build your leaderboard.
    </p>
  ) : (
    <div className="top-tracks-list">
      {topTracks.map((track, index) => (
        <div className="top-track-item" key={track.id}>
          <span className="top-track-rank">
            #{index + 1}
          </span>

          <div className="top-track-info">
            <h3>{track.title}</h3>
            <p>{track.artist}</p>
          </div>

          <div className="top-track-stats">
            <span>{track.playCount} plays</span>
            <span>
              {formatListeningTime(track.listeningSeconds)}
            </span>
          </div>
        </div>
      ))}
    </div>
  )}
</section>
    </main>
  );
}
