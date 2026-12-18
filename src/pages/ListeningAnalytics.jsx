
import { useMemo } from "react";
import { Activity, Clock3, Heart, Music2 } from "lucide-react";
import { useMusic } from "../context/useMusic";
import "./ListeningAnalytics.css";

export default function ListeningAnalytics() {
  const { recentTracks = [], favorites = [] } = useMusic();

  const genreStats = useMemo(() => {
    const counts = {};

    recentTracks.forEach((track) => {
      const genre = track.genre || "Unknown";
      counts[genre] = (counts[genre] || 0) + 1;
    });

    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1]);
  }, [recentTracks]);

  const topGenre = genreStats[0]?.[0] || "Not enough data";

  const stats = [
    {
      label: "Recent Tracks",
      value: recentTracks.length,
      icon: Music2,
    },
    {
      label: "Favorite Tracks",
      value: favorites.length,
      icon: Heart,
    },
    {
      label: "Genres Explored",
      value: genreStats.length,
      icon: Activity,
    },
    {
      label: "Top Recent Genre",
      value: topGenre,
      icon: Clock3,
    },
  ];

  return (
    <main className="analytics-page">
      <header className="analytics-header">
        <span className="analytics-eyebrow">
          <Activity size={16} />
          YOUR MUSIC INSIGHTS
        </span>
        <h1>Listening Analytics</h1>
        <p>Explore your recent listening activity and favorites.</p>
      </header>

      <section className="analytics-grid">
        {stats.map(({ label, value, icon: Icon }) => (
          <article className="analytics-card" key={label}>
            <div className="analytics-icon">
              <Icon size={21} />
            </div>
            <p>{label}</p>
            <h2>{value}</h2>
          </article>
        ))}
      </section>

      <section className="analytics-genres">
        <h2>Recently explored genres</h2>

        {genreStats.length === 0 ? (
          <p className="analytics-empty">
            Play some music to see your genre insights here.
          </p>
        ) : (
          genreStats.map(([genre, count]) => (
            <div className="analytics-genre" key={genre}>
              <div className="analytics-genre-label">
                <span>{genre}</span>
                <span>{count} track{count === 1 ? "" : "s"}</span>
              </div>
              <div className="analytics-bar">
                <div
                  className="analytics-bar-fill"
                  style={{
                    width: `${(count / recentTracks.length) * 100}%`,
                  }}
                />
              </div>
            </div>
          ))
        )}
      </section>

      <p className="analytics-note">
        Insights are based on your saved recent tracks and favorites.
        They are not total listening-time statistics.
      </p>
    </main>
  );
}
