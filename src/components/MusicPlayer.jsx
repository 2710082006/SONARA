import { useState } from "react";
import PlaybackQueue from "./PlaybackQueue";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Heart,
  Volume2,
  VolumeX,
  ListMusic,
  Shuffle,
    Sparkles,
} from "lucide-react";

import { useMusic } from "../context/useMusic";
import "./MusicPlayer.css";

export default function MusicPlayer() {
  const [showQueue, setShowQueue] = useState(false);
  const {
    track,
    currentTime,
    duration,
    error,
    isPlaying,
    togglePlay,
    seekTo,
    nextTrack,
    previousTrack,
    volume,
    isMuted,
    setVolume,
    setIsMuted,
    shuffle,
    setShuffle,
    smartAutoplay,
setSmartAutoplay,
      isFavorite, toggleFavorite,
  } = useMusic();


  const formatTime = (seconds = 0) => {
    if (!Number.isFinite(seconds) || seconds < 0) {
      return "0:00";
    }

    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = Math.floor(seconds % 60);

    return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
  };

  const trackTitle =
    track?.title || track?.name || "Choose a track";

  const artist = track?.artist || "SONARA Library";

  const artwork =
    track?.cover ||
    track?.artwork ||
    "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=160&h=160&fit=crop";

  const progress =
    duration > 0
      ? Math.min((currentTime / duration) * 100, 100)
      : 0;

  const handleProgressChange = (event) => {
    seekTo(Number(event.target.value));
  };

  const handleVolumeChange = (event) => {
    const value = Number(event.target.value) / 100;

    setVolume(value);
    setIsMuted(value === 0);
  };

  const handleMute = () => {
    setIsMuted((previous) => !previous);
  };

  return (
    <footer className="music-player">
      {/* Track Information */}
      <div className="player-track">
        <img
          className="player-artwork"
          src={artwork}
          alt={`${trackTitle} artwork`}
        />

        <div className="player-track-info">
          <strong title={trackTitle}>{trackTitle}</strong>
          <span title={artist}>{artist}</span>
        </div>

       <button
  type="button"
  className={`player-icon ${
    track && isFavorite(track.id) ? "liked" : ""
  }`}
  onClick={() => track && toggleFavorite(track)}
  disabled={!track}
  aria-label={
    track && isFavorite(track.id)
      ? "Remove from favorites"
      : "Add to favorites"
  }
  title={
    track && isFavorite(track.id)
      ? "Remove from favorites"
      : "Add to favorites"
  }
>
  <Heart
    size={18}
    fill={track && isFavorite(track.id) ? "currentColor" : "none"}
  />
</button>
      </div>

      {/* Playback Controls */}
      <div className="player-center">
        <div className="player-controls">
          <button
            type="button"
            className={`player-icon ${shuffle ? "active" : ""}`}
            onClick={() => setShuffle((previous) => !previous)}
            aria-label="Toggle shuffle"
            aria-pressed={shuffle}
            title={shuffle ? "Shuffle on" : "Shuffle off"}
          >
            <Shuffle size={17} />
          </button>

          <button
            type="button"
            className="player-icon"
            onClick={previousTrack}
            aria-label="Previous track"
            title="Previous track"
          >
            <SkipBack size={19} fill="currentColor" />
          </button>

          <button
            type="button"
            className="play-button"
            onClick={togglePlay}
            aria-label={isPlaying ? "Pause music" : "Play music"}
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause size={20} fill="currentColor" />
            ) : (
              <Play size={20} fill="currentColor" />
            )}
          </button>

          <button
            type="button"
            className="player-icon"
            onClick={nextTrack}
            aria-label="Next track"
            title="Next track"
          >
            <SkipForward size={19} fill="currentColor" />
          </button>

          <span className="player-shuffle-spacer" />
        </div>

        {/* Progress Bar */}
        <div className="progress-row">
          <span>{formatTime(currentTime)}</span>

          <input
            className="progress-input"
            type="range"
            min="0"
            max={duration || 0}
            step="1"
            value={Math.min(currentTime, duration || 0)}
            onChange={handleProgressChange}
            style={{ "--progress": `${progress}%` }}
            aria-label="Track progress"
            disabled={!duration}
          />

          <span>{formatTime(duration)}</span>
        </div>

        {error && (
          <span className="player-error" role="status">
            {error}
          </span>
        )}
      </div>

      {/* Volume and Queue */}
      <div className="player-extras">
        <button
  type="button"
  className={`player-icon ${smartAutoplay ? "active" : ""}`}
  onClick={() => setSmartAutoplay((previous) => !previous)}
  aria-label={smartAutoplay ? "Turn AI Autoplay off" : "Turn AI Autoplay on"}
  aria-pressed={smartAutoplay}
  title={smartAutoplay ? "AI Autoplay ON" : "AI Autoplay OFF"}
>
  <Sparkles size={18} />
</button>
        <button
  type="button"
  className={`player-icon ${showQueue ? "active" : ""}`}
  onClick={() => setShowQueue((previous) => !previous)}
  aria-label="Music queue"
  aria-expanded={showQueue}
  title="Music queue"
>
  <ListMusic size={19} />
</button>

        <button
          type="button"
          className="player-icon"
          onClick={handleMute}
          aria-label={isMuted ? "Unmute" : "Mute"}
          title={isMuted ? "Unmute" : "Mute"}
        >
          {isMuted || volume === 0 ? (
            <VolumeX size={19} />
          ) : (
            <Volume2 size={19} />
          )}
        </button>

        <input
          className="volume-input"
          type="range"
          min="0"
          max="100"
          value={isMuted ? 0 : Math.round(volume * 100)}
          onChange={handleVolumeChange}
          aria-label="Volume"
        />
      </div>
      {showQueue && (
  <div className="player-queue-panel">
    <div className="player-queue-panel-header">
      <strong>Now Playing Queue</strong>

      <button
        type="button"
        onClick={() => setShowQueue(false)}
        aria-label="Close queue"
      >
        ×
      </button>
    </div>

    <PlaybackQueue />
  </div>
)}
    </footer>
  );
}
