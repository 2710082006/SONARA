
import { Heart, Play, Pause, Music2, Trash2 } from "lucide-react";
import { motion } from "framer-motion";
import { useMusic } from "../context/useMusic";
import "./Favorites.css";

export default function Favorites() {
  const {
    favorites,
    
    toggleFavorite,
    track: currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
  } = useMusic();

  async function handlePlay(song) {
    if (currentTrack?.id === song.id) {
      await togglePlay();
    } else {
      await playTrack(song);
    }
  }

  return (
    <main className="favorites-page">
      <section className="favorites-hero">
        <div className="favorites-hero-content">
          <span className="favorites-eyebrow">
            <Heart size={15} fill="currentColor" />
            YOUR PERSONAL COLLECTION
          </span>

          <h1>Your Favorites</h1>
          <p>The songs you love, all in one place.</p>

          <div className="favorites-total">
            <Heart size={16} />
            {favorites.length} {favorites.length === 1 ? "song" : "songs"} saved
          </div>
        </div>

        <div className="favorites-hero-icon">
          <Heart size={54} fill="currentColor" />
        </div>
      </section>

      {favorites.length > 0 ? (
        <section className="favorites-section">
          <div className="favorites-section-heading">
            <div>
              <h2>Your collection</h2>
              <p>Pick a song and enjoy the moment.</p>
            </div>
          </div>

          <div className="favorites-grid">
            {favorites.map((song, index) => {
              const title = song.title || song.name || "Unknown track";
              const image =
                song.image ||
                song.cover ||
                song.artwork ||
                "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500";

              const isCurrentTrack = currentTrack?.id === song.id;
              const showPause = isCurrentTrack && isPlaying;

              return (
                <motion.article
                  key={song.id}
                  className={`favorite-card ${
                    isCurrentTrack ? "is-current-track" : ""
                  }`}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <div className="favorite-artwork">
                    <img src={image} alt={`${title} artwork`} />

                    <button
                      type="button"
                      className="favorite-play"
                      onClick={() => handlePlay(song)}
                      aria-label={`${showPause ? "Pause" : "Play"} ${title}`}
                    >
                      {showPause ? (
                        <Pause size={20} fill="currentColor" />
                      ) : (
                        <Play size={20} fill="currentColor" />
                      )}
                    </button>
                  </div>

                  <div className="favorite-info">
                    <div className="favorite-song-text">
                      <h3>{title}</h3>
                      <p>{song.artist || "Unknown artist"}</p>
                    </div>

                    <button
                      type="button"
                      className="favorite-remove"
                      onClick={() => toggleFavorite(song)}
                      aria-label={`Remove ${title} from favorites`}
                      title="Remove from favorites"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </motion.article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="favorites-empty">
          <div className="favorites-empty-icon">
            <Music2 size={34} />
          </div>
          <h2>Your collection is waiting</h2>
          <p>
            You haven't liked any songs yet. Head to Discover and tap the
            heart on a song you love.
          </p>
        </section>
      )}
    </main>
  );
}
