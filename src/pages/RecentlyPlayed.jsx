import { useEffect, useState } from "react";
import {
  Clock3,
  Music2,
  Play,
  Pause,
  ThumbsUp,
  ThumbsDown,
} from "lucide-react";
import { motion } from "framer-motion";
import { useMusic } from "../context/useMusic";
import {
  getTrackFeedback,
  setTrackFeedback,
  deleteTrackFeedback,
} from "../services/userMusicService";
import "./RecentlyPlayed.css";
import { notifyTrackFeedbackChanged } from "../utils/trackFeedbackEvents";
const isMongoId = (id) => /^[a-f\d]{24}$/i.test(String(id || ""));

export default function RecentlyPlayed() {
  const {
    recentTracks = [],
    track: currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
  } = useMusic();

  const [feedback, setFeedback] = useState({});
  const [feedbackLoading, setFeedbackLoading] = useState({});

  // Load this user's saved likes and dislikes from the backend.
  useEffect(() => {
    let cancelled = false;

    async function loadFeedback() {
      try {
        const savedFeedback = await getTrackFeedback();

        if (cancelled) return;

        const feedbackMap = {};

        (savedFeedback || []).forEach((item) => {
          const trackId =
            typeof item.track === "object"
              ? item.track?._id
              : item.track;

          if (trackId && item.rating) {
            feedbackMap[String(trackId)] = item.rating;
          }
        });

        setFeedback(feedbackMap);
      } catch (error) {
        console.error("Could not load track feedback:", error);
      }
    }

    loadFeedback();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handlePlay(song) {
    if (currentTrack?.id === song.id) {
      await togglePlay();
    } else {
      await playTrack(song);
    }
  }


  async function handleFeedback(song, rating) {
    const trackId = song.id;

    // Backend feedback requires a real MongoDB Track ID.
    if (!isMongoId(trackId)) {
      console.warn(
        "Like/dislike is available for tracks saved in the database."
      );
      return;
    }

    if (feedbackLoading[trackId]) return;

    const previousRating = feedback[trackId];

    setFeedbackLoading((previous) => ({
      ...previous,
      [trackId]: true,
    }));

    try {
      if (previousRating === rating) {
        await deleteTrackFeedback(trackId);

        setFeedback((previous) => {
          const updated = { ...previous };
          delete updated[trackId];
          return updated;
        });
         // Notify other pages that feedback was removed
    notifyTrackFeedbackChanged(trackId, null);
      } else {
        await setTrackFeedback(trackId, rating);

        setFeedback((previous) => ({
          ...previous,
          [trackId]: rating,
        }));
         // Notify other pages about the new feedback
    notifyTrackFeedbackChanged(trackId, rating);
      }
    } catch (error) {
      console.error("Could not save track feedback:", error);
    } finally {
      setFeedbackLoading((previous) => ({
        ...previous,
        [trackId]: false,
      }));
    }
  }

  return (
    <main className="recent-page">
      <section className="recent-hero">
        <div>
          <span className="recent-eyebrow">
            <Clock3 size={15} />
            YOUR LISTENING HISTORY
          </span>

          <h1>Recently Played</h1>

          <p>Pick up where your music journey left off.</p>

          <span className="recent-count">
            {recentTracks.length} of 10 recent tracks
          </span>
        </div>

        <div className="recent-hero-icon">
          <Clock3 size={48} />
        </div>
      </section>

      {recentTracks.length > 0 ? (
        <section className="recent-list-section">
          <h2>Your listening history</h2>

          <div className="recent-list">
            {recentTracks.map((song, index) => {
              const trackId = String(song.id || "");

              const title =
                song.title || song.name || "Unknown track";

              const isCurrent = currentTrack?.id === song.id;
              const showPause = isCurrent && isPlaying;

              const image =
                song.cover ||
                song.artwork ||
                song.image ||
                song.coverUrl ||
                "";

              const currentFeedback = feedback[trackId];
              const isFeedbackLoading = Boolean(
                feedbackLoading[trackId]
              );

              return (
                <motion.article
                  key={trackId || `${title}-${index}`}
                  className={`recent-track ${
                    isCurrent ? "is-current" : ""
                  }`}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.04 }}
                >
                  <span className="recent-number">
                    {String(index + 1).padStart(2, "0")}
                  </span>

                  <div className="recent-artwork">
                    {image ? (
                      <img src={image} alt={`${title} artwork`} />
                    ) : (
                      <Music2 size={21} />
                    )}
                  </div>

                  <div className="recent-track-info">
                    <strong>{title}</strong>
                    <span>{song.artist || "Unknown artist"}</span>
                  </div>

                  <span className="recent-status">
                    {isCurrent ? "Now selected" : "Recently played"}
                  </span>

                  <div className="recent-feedback-actions">
                    <button
                      type="button"
                      className={`recent-feedback-button ${
                        currentFeedback === "like" ? "is-liked" : ""
                      }`}
                      onClick={() => handleFeedback(song, "like")}
                      disabled={
                        isFeedbackLoading || !isMongoId(trackId)
                      }
                      aria-label={`Like ${title}`}
                      aria-pressed={currentFeedback === "like"}
                      title={
                        !isMongoId(trackId)
                          ? "Available for database tracks"
                          : "Like track"
                      }
                    >
                      <ThumbsUp size={17} />
                    </button>

                    <button
                      type="button"
                      className={`recent-feedback-button ${
                        currentFeedback === "dislike"
                          ? "is-disliked"
                          : ""
                      }`}
                      onClick={() => handleFeedback(song, "dislike")}
                      disabled={
                        isFeedbackLoading || !isMongoId(trackId)
                      }
                      aria-label={`Dislike ${title}`}
                      aria-pressed={currentFeedback === "dislike"}
                      title={
                        !isMongoId(trackId)
                          ? "Available for database tracks"
                          : "Dislike track"
                      }
                    >
                      <ThumbsDown size={17} />
                    </button>
                  </div>

                  <button
                    type="button"
                    className="recent-play-button"
                    onClick={() => handlePlay(song)}
                    aria-label={`${showPause ? "Pause" : "Play"} ${title}`}
                    title={showPause ? "Pause" : "Play"}
                  >
                    {showPause ? (
                      <Pause size={18} fill="currentColor" />
                    ) : (
                      <Play size={18} fill="currentColor" />
                    )}
                  </button>
                </motion.article>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="recent-empty">
          <div className="recent-empty-icon">
            <Music2 size={34} />
          </div>

          <h2>Your history starts here</h2>

          <p>
            Play a song from Discover or AI DJ Studio. It will appear
            here after playback starts.
          </p>
        </section>
      )}
    </main>
  );
}