import { useEffect, useState } from "react";
import { Music2, Disc3, LoaderCircle, AlertCircle } from "lucide-react";
import { getSharedPlaylist } from "../services/playlistService";
import "./SharedPlaylist.css";

export default function SharedPlaylist({ shareId }) {
  const [playlist, setPlaylist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    async function loadPlaylist() {
      try {
        setLoading(true);
        setError("");

        const data = await getSharedPlaylist(shareId);

        if (!cancelled) {
          setPlaylist(data);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "This playlist could not be loaded."
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    if (shareId) loadPlaylist();

    return () => {
      cancelled = true;
    };
  }, [shareId]);

  if (loading) {
    return (
      <main className="shared-playlist-page">
        <LoaderCircle className="shared-spinner" size={34} />
        <p>Loading shared playlist...</p>
      </main>
    );
  }

  if (error || !playlist) {
    return (
      <main className="shared-playlist-page">
        <AlertCircle size={36} />
        <h2>Playlist unavailable</h2>
        <p>{error || "This playlist is not available."}</p>
      </main>
    );
  }

  return (
    <main className="shared-playlist-page">
      <header className="shared-brand">
        <Disc3 size={25} />
        <span>SONARA</span>
      </header>

      <section className="shared-playlist-hero">
        <div className="shared-cover">
          {playlist.coverImage ? (
            <img
              src={playlist.coverImage}
              alt={playlist.name}
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
            />
          ) : (
            <Music2 size={65} />
          )}
        </div>

        <div>
          <span className="shared-eyebrow">PUBLIC PLAYLIST</span>
          <h1>{playlist.name}</h1>
          <p>{playlist.description || "A playlist shared on SONARA."}</p>
          <span>{playlist.tracks?.length || 0} songs</span>
        </div>
      </section>

      <section className="shared-track-list">
        <h2>Tracks</h2>

        {!playlist.tracks?.length ? (
          <p>This playlist has no songs yet.</p>
        ) : (
          playlist.tracks.map((track, index) => (
            <article
              className="shared-track"
              key={track._id || track.id || index}
            >
              <span className="shared-track-number">{index + 1}</span>

              {track.coverUrl ? (
                <img
                  src={track.coverUrl}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              ) : (
                <div className="shared-track-fallback">
                  <Music2 size={19} />
                </div>
              )}

              <div className="shared-track-info">
                <strong>{track.title || track.name || "Unknown track"}</strong>
                <span>{track.artist || "Unknown artist"}</span>
              </div>

              <span className="shared-track-genre">
                {track.genre || "Music"}
              </span>
            </article>
          ))
        )}
      </section>

      <footer className="shared-footer">
        Shared with SONARA AI DJ
      </footer>
    </main>
  );
}