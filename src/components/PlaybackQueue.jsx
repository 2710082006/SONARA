
import { useEffect, useState } from "react";
import {
  Music2,
  Trash2,
  X,
  ArrowUp,
  ArrowDown,
  Sparkles,
  ListPlus,
  Play,
  LoaderCircle,
} from "lucide-react";

import { useMusic } from "../context/useMusic";
import { getSegueRecommendations } from "../services/trackService";
import "./PlaybackQueue.css";

export default function PlaybackQueue() {
  const {
    playbackQueue,
    currentTrack,
    playQueuedTrack,
    removeFromQueue,
    clearQueue,
    moveQueueItem,
    addToQueue,
    playNext,
  } = useMusic();

  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(false);
  const [suggestionsError, setSuggestionsError] = useState("");

  const currentTrackId = String(
    currentTrack?._id || currentTrack?.id || ""
  );

  useEffect(() => {
    let cancelled = false;

    async function loadSegueRecommendations() {
      setSuggestions([]);
      setSuggestionsError("");

      // Only MongoDB tracks can be requested from backend.
      if (!/^[a-f\d]{24}$/i.test(currentTrackId)) {
        setSuggestionsLoading(false);
        return;
      }

      try {
        setSuggestionsLoading(true);

        const response =
          await getSegueRecommendations(currentTrackId);

        if (cancelled) return;

        const tracks = (response.recommendations || [])
          .filter((item) => item?.track)
          .map((item) => ({
            ...item.track,
            id: String(item.track._id || item.track.id),
            audio:
              item.track.audioUrl || item.track.audio || "",
            cover:
              item.track.coverUrl ||
              item.track.cover ||
              item.track.artwork ||
              "",
            segueScore: item.score,
          }));

        setSuggestions(tracks);
      } catch (error) {
        if (!cancelled) {
          setSuggestionsError(
            error.response?.data?.message ||
            "DJ recommendations could not be loaded."
          );
        }
      } finally {
        if (!cancelled) {
          setSuggestionsLoading(false);
        }
      }
    }

    loadSegueRecommendations();

    return () => {
      cancelled = true;
    };
  }, [currentTrackId]);

  return (
    <section className="playback-queue">

      {/* Queue Header */}
      <div className="playback-queue-header">
        <div>
          <h2>Playback Queue</h2>
          <small>{playbackQueue.length} upcoming songs</small>
        </div>

        <button
          type="button"
          onClick={clearQueue}
          disabled={!playbackQueue.length}
        >
          <Trash2 size={16} />
          Clear
        </button>
      </div>

      {/* Existing Playback Queue */}
      {playbackQueue.length === 0 ? (
        <div className="playback-queue-empty">
          <Music2 size={30} />
          <p>Your queue is empty.</p>
          <small>Add songs from Discover or AI DJ Studio.</small>
        </div>
      ) : (
        playbackQueue.map((track, index) => {
          const trackId = String(track._id || track.id);

          const isCurrent =
            String(currentTrack?._id || currentTrack?.id) ===
            trackId;

          return (
            <div
              className="playback-queue-row"
              key={`${trackId}-${index}`}
            >
              <button
                type="button"
                className="playback-queue-track"
                onClick={() => playQueuedTrack(track)}
              >
                {track.cover ? (
                  <img src={track.cover} alt="" />
                ) : (
                  <Music2 size={20} />
                )}

                <span>
                  <strong>{track.title || "Untitled track"}</strong>
                  <small>{track.artist || "Unknown artist"}</small>
                </span>

                {isCurrent && <span>Playing</span>}
              </button>

              <div className="playback-queue-actions">
                <button
                  type="button"
                  onClick={() => moveQueueItem(index, index - 1)}
                  disabled={index === 0}
                  aria-label="Move song up"
                  title="Move up"
                >
                  <ArrowUp size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => moveQueueItem(index, index + 1)}
                  disabled={index === playbackQueue.length - 1}
                  aria-label="Move song down"
                  title="Move down"
                >
                  <ArrowDown size={16} />
                </button>

                <button
                  type="button"
                  onClick={() => removeFromQueue(trackId)}
                  aria-label="Remove song"
                  title="Remove"
                >
                  <X size={17} />
                </button>
              </div>
            </div>
          );
        })
      )}

      {/* Harmonic DJ Suggestions */}
      <div className="segue-section">

        <div className="segue-header">
          <div className="segue-heading">
            <Sparkles size={19} />
            <div>
              <h3>Harmonic DJ Suggestions</h3>
              <small>
                BPM and Camelot compatible tracks
              </small>
            </div>
          </div>

          {currentTrack?.bpm && currentTrack?.camelotKey && (
            <span className="segue-current-key">
              {currentTrack.bpm} BPM · {currentTrack.camelotKey}
            </span>
          )}
        </div>

        {!currentTrack ? (
          <p className="segue-message">
            Play a track to discover compatible transitions.
          </p>
        ) : suggestionsLoading ? (
          <div className="segue-message">
            <LoaderCircle size={18} className="segue-spinner" />
            Finding harmonic matches...
          </div>
        ) : suggestionsError ? (
          <p className="segue-error">{suggestionsError}</p>
        ) : suggestions.length === 0 ? (
          <p className="segue-message">
            No compatible tracks found for this song.
          </p>
        ) : (
          <div className="segue-list">
            {suggestions.map((track) => {
              const trackId = String(track.id);

              return (
                <div
                  className="segue-track"
                  key={trackId}
                >
                  <div className="segue-track-info">
                    {track.cover ? (
                      <img src={track.cover} alt="" />
                    ) : (
                      <Music2 size={22} />
                    )}

                    <div>
                      <strong>
                        {track.title || "Untitled track"}
                      </strong>

                      <small>
                        {track.artist || "Unknown artist"}
                      </small>

                      <div className="segue-metadata">
                        <span>{track.bpm} BPM</span>
                        <span>{track.camelotKey}</span>
                        <span>
                          {Math.round((track.segueScore || 0) * 100)}% match
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="segue-actions">
                    <button
                      type="button"
                      title="Add to queue"
                      aria-label={`Add ${track.title} to queue`}
                      onClick={() => addToQueue(track)}
                    >
                      <ListPlus size={17} />
                    </button>

                    <button
                      type="button"
                      title="Play next"
                      aria-label={`Play ${track.title} next`}
                      onClick={() => playNext(track)}
                    >
                      <Play size={16} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
