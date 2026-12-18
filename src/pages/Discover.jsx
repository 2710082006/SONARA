
import { useEffect,useMemo, useState } from "react";
import {
  Search,
  Play,
  TrendingUp,
  Sparkles,
  Music2,
  Pause,
  RotateCcw,
  Heart,
} from "lucide-react";
import { motion } from "framer-motion";
import { getTracks } from "../services/trackService";
import { useMusic } from "../context/useMusic";
import { demoTracks } from "../context/musicData";
import { ListPlus } from "lucide-react";
import "./Discover.css";
const genres = ["All", "Pop", "Electronic", "Synthwave", "Ambient", "R&B"];

const genreForIndex = ["Electronic", "Pop", "Synthwave", "Pop", "Ambient", "R&B"];
const moodForIndex = ["Energetic", "Calm", "Chill", "Happy", "Calm", "Energetic"];

export default function Discover() {
  const [search, setSearch] = useState("");
  const [activeGenre, setActiveGenre] = useState("All");
const [libraryTracks, setLibraryTracks] = useState([]);
const [tracksLoading, setTracksLoading] = useState(true);
const [tracksLoadError, setTracksLoadError] = useState("");

const {
  track: currentTrack,
  isPlaying,
  playTrack,
  togglePlay,
  isFavorite,
  toggleFavorite,
    playNext,
} = useMusic();
useEffect(() => {
  let cancelled = false;

  async function loadTracks() {
    try {
      setTracksLoading(true);
      setTracksLoadError("");

      const response = await getTracks();

      if (!cancelled) {
        setLibraryTracks(response.tracks || []);
      }
    } catch (error) {
      if (!cancelled) {
        setTracksLoadError(
          error.response?.data?.message ||
            "Unable to load tracks from the server."
        );
      }
    } finally {
      if (!cancelled) {
        setTracksLoading(false);
      }
    }
  }

  loadTracks();

  return () => {
    cancelled = true;
  };
}, []);
  // Playable tracks MusicContext se aate hain.
 const tracks = useMemo(() => {
  const sourceTracks =
    libraryTracks.length > 0 ? libraryTracks : demoTracks;

  return sourceTracks.map((track, index) => {
    const demoTrack = demoTracks.find(
      (demo) =>
        (demo.title || demo.name || "").toLowerCase() ===
        (track.title || track.name || "").toLowerCase()
    );

    return {
      ...demoTrack,
      ...track,

      // Database ID ko preserve karo; demo ID se replace mat karo.
      id: track._id || track.id,

      genre:
        track.genre ||
        demoTrack?.genre ||
        genreForIndex[index % genreForIndex.length],

      mood:
        demoTrack?.mood ||
        moodForIndex[index % moodForIndex.length],

      image:
        track.coverUrl ||
        track.cover ||
        track.artwork ||
        demoTrack?.cover ||
        demoTrack?.artwork ||
        "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500",
    };
  });
}, [libraryTracks]);

  const filteredTracks = tracks.filter((track) => {
    const title = track.title || track.name || "";
    const artist = track.artist || "";

    const matchesSearch =
      title.toLowerCase().includes(search.toLowerCase()) ||
      artist.toLowerCase().includes(search.toLowerCase());

    const matchesGenre =
      activeGenre === "All" || track.genre === activeGenre;

    return matchesSearch && matchesGenre;
  });

  const handlePlay = async (selectedTrack) => {
    if (currentTrack?.id === selectedTrack.id) {
      await togglePlay();
    } else {
      await playTrack(selectedTrack);
    }
  };

  return (
    <main className="discover-page">
      <section className="discover-heading">
        <div>
          <span className="discover-eyebrow">
            <Sparkles size={15} /> YOUR MUSIC UNIVERSE
          </span>
          <h1>Discover</h1>
          <p>Find your next favorite sound.</p>
        </div>

        <div className="discover-heading-icon">
          <Music2 size={30} />
        </div>
      </section>

      <section className="discover-search">
        <Search size={20} />
        <input
          type="text"
          placeholder="Search songs or artists..."
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          aria-label="Search songs or artists"
        />

        {search && (
          <button type="button" onClick={() => setSearch("")}>
            Clear
          </button>
        )}
      </section>
{tracksLoading && (
  <p className="discover-status" role="status">
    Loading your music library...
  </p>
)}

{!tracksLoading && tracksLoadError && (
  <p className="discover-status discover-error" role="alert">
    {tracksLoadError} Showing demo tracks instead.
  </p>
)}

{!tracksLoading && !tracksLoadError && libraryTracks.length > 0 && (
  <p className="discover-status" role="status">
    {libraryTracks.length} tracks loaded from your music library.
  </p>
)}
      <section className="discover-genres">
        {genres.map((genre) => (
          <button
            type="button"
            key={genre}
            className={
              activeGenre === genre ? "genre-chip active" : "genre-chip"
            }
            onClick={() => setActiveGenre(genre)}
          >
            {genre}
          </button>
        ))}
      </section>

      <section className="discover-section-heading">
        <div>
          <span className="discover-section-icon">
            <TrendingUp size={18} />
          </span>
          <h2>Trending for you</h2>
        </div>

        <span className="discover-count">
          {filteredTracks.length} tracks
        </span>
      </section>

      {filteredTracks.length > 0 ? (
        <section className="discover-grid">
          {filteredTracks.map((item, index) => {
            const title = item.title || item.name || "Unknown track";
            const isCurrentTrack = currentTrack?.id === item.id;
            const showPause = isCurrentTrack && isPlaying;

            return (
              <motion.article
                className={`discover-track-card ${
                  isCurrentTrack ? "is-current-track" : ""
                }`}
                key={item.id}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05 }}
              >
                <div className="discover-artwork">
                  <img src={item.image} alt={`${title} artwork`} />

<button
  type="button"
  className={`discover-favorite ${
    isFavorite(item.id) ? "active" : ""
  }`}
  onClick={() => toggleFavorite(item)}
  aria-label={
    isFavorite(item.id)
      ? `Remove ${title} from favorites`
      : `Add ${title} to favorites`
  }
  title={isFavorite(item.id) ? "Remove favorite" : "Add favorite"}
>
  <Heart
    size={18}
    fill={isFavorite(item.id) ? "currentColor" : "none"}
  />
</button>

      <span className="discover-mood">{item.mood}</span>

                  <button
                    type="button"
                    className="discover-play"
                    aria-label={`${showPause ? "Pause" : "Play"} ${title}`}
                    title={showPause ? "Pause track" : "Play track"}
                    onClick={() => handlePlay(item)}
                  >
                    {showPause ? (
                      <Pause size={19} fill="currentColor" />
                    ) : (
                      <Play size={19} fill="currentColor" />
                    )}
                  </button>
                  <button
  type="button"
  className="discover-play-next"
  onClick={() => playNext(item)}
  title="Play next"
  aria-label={`Play ${item.title} next`}
>
  <ListPlus size={18} />
</button>
                </div>

                <div className="discover-track-info">
                  <div>
                    <h3>{title}</h3>
                    <p>{item.artist || "Unknown artist"}</p>
                  </div>

                  <span className="discover-genre">{item.genre}</span>
                </div>
              </motion.article>
            );
          })}
        </section>
      ) : (
        <div className="discover-empty">
          <Search size={30} />
          <h3>No tracks found</h3>
          <p>
            {demoTracks.length === 0
              ? "Abhi music library mein tracks add nahi kiye gaye hain."
              : "Try another song, artist, or genre."}
          </p>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setActiveGenre("All");
            }}
          >
            <RotateCcw size={15} /> Reset filters
          </button>
        </div>
      )}
    </main>
  );
}
