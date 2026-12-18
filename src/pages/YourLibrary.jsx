
import { useEffect, useMemo, useState } from "react";
import {
  Search,
  Music2,
  Play,
  Pause,
  Heart,
 
  Disc3,
  Mic2,
  Clock3,
  Plus,
  LoaderCircle,
  
  Library,
} from "lucide-react";
import { getTracks } from "../services/trackService";
import { useMusic } from "../context/useMusic";
import "./YourLibrary.css";

const tabs = ["Overview", "All Songs", "Albums", "Artists"];

function normalizeTrack(track, index) {
  return {
    ...track,
    id: String(track._id || track.id || `track-${index}`),
    title: track.title || track.name || "Untitled Track",
    artist: track.artist || "Unknown Artist",
    album: track.album || track.albumName || "",
    genre: track.genre || "Uncategorized",
    audio: track.audioUrl || track.audio || "",
    cover:
      track.coverUrl ||
      track.cover ||
      track.artwork ||
      track.image ||
      "",
  };
}

export default function YourLibrary() {
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("Overview");
  const [search, setSearch] = useState("");
  const [genreFilter, setGenreFilter] = useState("All");
  const [sortBy, setSortBy] = useState("title");

  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
    favorites = [],
    recentTracks = [],
    isFavorite,
    toggleFavorite,
    addToQueue,
  } = useMusic();

  useEffect(() => {
    let cancelled = false;

    async function loadLibrary() {
      try {
        setLoading(true);
        setError("");

        const response = await getTracks();
        const serverTracks = Array.isArray(response?.tracks)
          ? response.tracks
          : [];

        if (!cancelled) {
          setTracks(
            serverTracks.map((track, index) =>
              normalizeTrack(track, index)
            )
          );
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Unable to load your music library."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadLibrary();

    return () => {
      cancelled = true;
    };
  }, []);

  const genres = useMemo(
    () => [
      "All",
      ...new Set(tracks.map((track) => track.genre).filter(Boolean)),
    ],
    [tracks]
  );

  const filteredTracks = useMemo(() => {
    const query = search.trim().toLowerCase();

    return tracks
      .filter((track) => {
        const matchesSearch =
          track.title.toLowerCase().includes(query) ||
          track.artist.toLowerCase().includes(query) ||
          track.album.toLowerCase().includes(query) ||
          track.genre.toLowerCase().includes(query);

        const matchesGenre =
          genreFilter === "All" || track.genre === genreFilter;

        return matchesSearch && matchesGenre;
      })
      .sort((a, b) => {
        if (sortBy === "artist") {
          return a.artist.localeCompare(b.artist);
        }
        if (sortBy === "genre") {
          return a.genre.localeCompare(b.genre);
        }
        return a.title.localeCompare(b.title);
      });
  }, [tracks, search, genreFilter, sortBy]);

  const albums = useMemo(() => {
    const grouped = new Map();

    tracks.forEach((track) => {
      if (!track.album) return;

      if (!grouped.has(track.album)) {
        grouped.set(track.album, {
          name: track.album,
          artist: track.artist,
          cover: track.cover,
          tracks: [],
        });
      }

      grouped.get(track.album).tracks.push(track);
    });

    return Array.from(grouped.values());
  }, [tracks]);

  const artists = useMemo(() => {
    const grouped = new Map();

    tracks.forEach((track) => {
      if (!grouped.has(track.artist)) {
        grouped.set(track.artist, {
          name: track.artist,
          tracks: [],
          cover: track.cover,
        });
      }

      grouped.get(track.artist).tracks.push(track);
    });

    return Array.from(grouped.values());
  }, [tracks]);

  const favoriteIds = useMemo(
    () => new Set(favorites.map((track) => String(track.id || track._id))),
    [favorites]
  );

//   const recentIds = useMemo(
//     () => new Set(recentTracks.map((track) => String(track.id || track._id))),
//     [recentTracks]
//   );

  const isCurrent = (track) =>
    String(currentTrack?.id || currentTrack?._id) === String(track.id);

  async function handlePlay(track) {
    if (isCurrent(track)) {
      await togglePlay();
    } else {
      await playTrack(track);
    }
  }

  function renderTrackRow(track, index) {
    const playing = isCurrent(track) && isPlaying;
    const favorite =
      typeof isFavorite === "function"
        ? isFavorite(track.id)
        : favoriteIds.has(track.id);

    return (
      <article className="yl-track-row" key={track.id}>
        <span className="yl-track-index">{index + 1}</span>

        <button
          type="button"
          className="yl-track-art"
          onClick={() => handlePlay(track)}
          aria-label={`Play ${track.title}`}
        >
          {track.cover ? (
            <img src={track.cover} alt="" />
          ) : (
            <Music2 size={20} />
          )}
          <span className="yl-track-art-overlay">
            {playing ? <Pause size={17} /> : <Play size={17} />}
          </span>
        </button>

        <button
          type="button"
          className="yl-track-main"
          onClick={() => handlePlay(track)}
        >
          <strong>{track.title}</strong>
          <span>{track.artist}</span>
        </button>

        <span className="yl-track-album">
          {track.album || "Single"}
        </span>

        <span className="yl-track-genre">{track.genre}</span>

        <button
          type="button"
          className={`yl-icon-button ${favorite ? "is-favorite" : ""}`}
          onClick={() => toggleFavorite?.(track)}
          aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
          title={favorite ? "Remove favorite" : "Add to favorites"}
        >
          <Heart size={17} fill={favorite ? "currentColor" : "none"} />
        </button>

        <button
          type="button"
          className="yl-icon-button"
          onClick={() => addToQueue?.(track)}
          aria-label={`Add ${track.title} to queue`}
          title="Add to queue"
        >
          <Plus size={18} />
        </button>
      </article>
    );
  }

  function renderTrackList(list) {
    if (!list.length) {
      return (
        <div className="yl-empty">
          <Music2 size={32} />
          <h3>No songs found</h3>
          <p>Try changing your search or genre filter.</p>
        </div>
      );
    }

    return (
      <div className="yl-track-list">
        <div className="yl-track-header">
          <span>#</span>
          <span>Title</span>
          <span>Album</span>
          <span>Genre</span>
          <span>Actions</span>
        </div>
        {list.map(renderTrackRow)}
      </div>
    );
  }

  function renderCollectionCards(items, type) {
    if (!items.length) {
      return (
        <div className="yl-empty">
          {type === "Albums" ? <Disc3 size={32} /> : <Mic2 size={32} />}
          <h3>No {type.toLowerCase()} available</h3>
          <p>
            {type === "Albums"
              ? "Album information will appear when your tracks include album details."
              : "Your artists will appear here when tracks are available."}
          </p>
        </div>
      );
    }

    return (
      <div className="yl-collection-grid">
        {items.map((item) => (
          <article className="yl-collection-card" key={item.name}>
            <div className="yl-collection-cover">
              {item.cover ? (
                <img src={item.cover} alt="" />
              ) : (
                type === "Albums" ? <Disc3 size={38} /> : <Mic2 size={38} />
              )}
            </div>
            <h3>{item.name}</h3>
            <p>
              {type === "Albums"
                ? `${item.artist} · ${item.tracks.length} tracks`
                : `${item.tracks.length} tracks`}
            </p>
            <button
              type="button"
              className="yl-small-play"
              onClick={() => handlePlay(item.tracks[0])}
              disabled={!item.tracks.length}
            >
              <Play size={15} fill="currentColor" /> Play
            </button>
          </article>
        ))}
      </div>
    );
  }

  const favoriteTracks = tracks.filter((track) =>
    favoriteIds.has(track.id)
  );

  const recentTracksInLibrary = recentTracks
    .map((recent) =>
      tracks.find(
        (track) =>
          track.id === String(recent.id || recent._id)
      )
    )
    .filter(Boolean);

  if (loading) {
    return (
      <main className="your-library-page">
        <div className="yl-loading">
          <LoaderCircle className="yl-spinner" size={28} />
          <p>Loading your music library...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="your-library-page">
      <header className="yl-heading">
        <div>
          <span className="yl-eyebrow">
            <Library size={15} /> YOUR MUSIC COLLECTION
          </span>
          <h1>Your Library</h1>
          <p>Your music, your collections, all in one place.</p>
        </div>
        <div className="yl-heading-icon">
          <Music2 size={30} />
        </div>
      </header>

      {error && (
        <div className="yl-error" role="alert">
          {error}
          <button type="button" onClick={() => window.location.reload()}>
            Retry
          </button>
        </div>
      )}

      <section className="yl-stats">
        <div className="yl-stat-card">
          <Music2 size={20} />
          <strong>{tracks.length}</strong>
          <span>Total songs</span>
        </div>
        <div className="yl-stat-card">
          <Disc3 size={20} />
          <strong>{albums.length}</strong>
          <span>Albums</span>
        </div>
        <div className="yl-stat-card">
          <Mic2 size={20} />
          <strong>{artists.length}</strong>
          <span>Artists</span>
        </div>
        <div className="yl-stat-card">
          <Heart size={20} />
          <strong>{favorites.length}</strong>
          <span>Favorites</span>
        </div>
      </section>

      <nav className="yl-tabs" aria-label="Library sections">
        {tabs.map((tab) => (
          <button
            type="button"
            key={tab}
            className={activeTab === tab ? "active" : ""}
            onClick={() => setActiveTab(tab)}
          >
            {tab}
          </button>
        ))}
      </nav>

      {activeTab === "Overview" && (
        <div className="yl-overview">
          <section className="yl-section">
            <div className="yl-section-heading">
              <div>
                <h2>Recently added to your library</h2>
                <p>Your available music collection</p>
              </div>
              <button type="button" onClick={() => setActiveTab("All Songs")}>
                View all
              </button>
            </div>
            {renderTrackList(tracks.slice(0, 5))}
          </section>

          <section className="yl-section">
            <div className="yl-section-heading">
              <div>
                <h2>Your favorite songs</h2>
                <p>Songs you have liked</p>
              </div>
            </div>
            {renderTrackList(favoriteTracks.slice(0, 5))}
          </section>

          <section className="yl-section">
            <div className="yl-section-heading">
              <div>
                <h2>Recently played</h2>
                <p>Pick up where you left off</p>
              </div>
              <Clock3 size={19} />
            </div>
            {renderTrackList(recentTracksInLibrary.slice(0, 5))}
          </section>
        </div>
      )}

      {activeTab === "All Songs" && (
        <section className="yl-section">
          <div className="yl-toolbar">
            <div className="yl-search">
              <Search size={18} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search songs, artists, albums..."
              />
            </div>

            <select
              value={genreFilter}
              onChange={(event) => setGenreFilter(event.target.value)}
              aria-label="Filter by genre"
            >
              {genres.map((genre) => (
                <option key={genre} value={genre}>
                  {genre === "All" ? "All genres" : genre}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value)}
              aria-label="Sort songs"
            >
              <option value="title">Sort: Title</option>
              <option value="artist">Sort: Artist</option>
              <option value="genre">Sort: Genre</option>
            </select>
          </div>

          <p className="yl-results-count">
            {filteredTracks.length} songs in your collection
          </p>
          {renderTrackList(filteredTracks)}
        </section>
      )}

      {activeTab === "Albums" && (
        <section className="yl-section">
          <div className="yl-section-heading">
            <div>
              <h2>Your Albums</h2>
              <p>Albums identified from your music metadata</p>
            </div>
          </div>
          {renderCollectionCards(albums, "Albums")}
        </section>
      )}

      {activeTab === "Artists" && (
        <section className="yl-section">
          <div className="yl-section-heading">
            <div>
              <h2>Your Artists</h2>
              <p>Artists in your music collection</p>
            </div>
          </div>
          {renderCollectionCards(artists, "Artists")}
        </section>
      )}
    </main>
  );
}
