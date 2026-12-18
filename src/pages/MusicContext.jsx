
import { useRef, useState, useEffect } from "react";
import { demoTracks } from "../context/musicData";
import { MusicContext } from "../context/musicContextObject";
import { getTracks } from "../services/loungeService";
import { getTrackFeedback } from "../services/userMusicService";
import { FEEDBACK_EVENT } from "../utils/trackFeedbackEvents";
import {
  getRecentlyPlayed as fetchRecentFromServer,
  recordRecentlyPlayed as saveRecentToServer,
} from "../services/userMusicService";
const FAVORITES_KEY = "sonara_favorites";

function loadFavorites() {
  try {
    const saved = localStorage.getItem(FAVORITES_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

const RECENT_KEY = "sonara_recently_played";

function loadRecentTracks() {
  try {
    const saved = localStorage.getItem(RECENT_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export function MusicProvider({ children }) {
  const audioRef = useRef(null);
  const currentTrackRef = useRef(null);

const [recentTracks, setRecentTracks] = useState(loadRecentTracks);

  const [currentTrack, setCurrentTrack] = useState(null);
  const [playbackQueue, setPlaybackQueue] = useState([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState("");
  const [volume, setVolume] = useState(0.7);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [smartAutoplay, setSmartAutoplay] = useState(false);
  const [libraryTracks, setLibraryTracks] = useState([]);
const [trackFeedback, setTrackFeedback] = useState({});
const [libraryLoading, setLibraryLoading] = useState(false);

const autoplayHistoryRef = useRef([]);
const listeningStartRef = useRef(null);
const trackedTrackRef = useRef(null);

const [listeningStats, setListeningStats] = useState(() => {
  try {
    return JSON.parse(
      localStorage.getItem("sonara_listening_stats")
    ) || {};
  } catch {
    return {};
  }
});
  // Favorites: browser refresh ke baad bhi saved rahenge.
  const [favorites, setFavorites] = useState(loadFavorites);

  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      console.warn("Favorites browser storage mein save nahi ho paye.");
    }
  }, [favorites]);


useEffect(() => {
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(recentTracks));
  } catch {
    console.warn("Listening history browser storage mein save nahi ho payi.");
  }
}, [recentTracks]);

useEffect(() => {
  try {
    localStorage.setItem(
      "sonara_listening_stats",
      JSON.stringify(listeningStats)
    );
  } catch {
    console.warn("Listening analytics save nahi ho payi.");
  }
}, [listeningStats]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    audio.volume = volume;
    audio.muted = isMuted;
  }, [volume, isMuted]);

  useEffect(() => {
  let cancelled = false;

  async function loadServerHistory() {
    try {
      const history = await fetchRecentFromServer();

      if (cancelled || !Array.isArray(history)) return;

      const serverTracks = history
        .filter((item) => item.track)
        .map((item) => {
          const track = item.track;

          return {
            ...track,
            id: String(track._id),
            audio: track.audioUrl || track.audio || "",
            cover: track.coverUrl || track.cover || "",
          };
        });

      if (serverTracks.length > 0) {
        setRecentTracks((previous) => {
          const combined = [
            ...serverTracks,
            ...previous.filter(
              (localTrack) =>
                !serverTracks.some(
                  (serverTrack) =>
                    String(serverTrack.id) === String(localTrack.id)
                )
            ),
          ];

          return combined.slice(0, 10);
        });
      }
    } catch  {
      // Login na ho ya server unavailable ho,
      // localStorage history phir bhi available rahegi.
      console.warn(
        "Server history unavailable; using local history."
      );
    }
  }

  loadServerHistory();

  return () => {
    cancelled = true;
  };
}, []);
useEffect(() => {
  let cancelled = false;

  async function loadMusicLibrary() {
    try {
      setLibraryLoading(true);

      const response = await getTracks();

      if (cancelled) return;

      const tracks = Array.isArray(response.tracks)
        ? response.tracks
        : [];

      setLibraryTracks(
        tracks.map((track) => ({
          ...track,
          id: String(track._id || track.id),
          audio: track.audioUrl || track.audio || "",
          cover: track.coverUrl || track.cover || track.artwork || "",
        }))
      );
    } catch (error) {
      console.error(
        "Smart Autoplay library loading failed:",
        error.response?.data?.message || error.message
      );
    } finally {
      if (!cancelled) setLibraryLoading(false);
    }
  }

  loadMusicLibrary();

  return () => {
    cancelled = true;
  };
}, []);

useEffect(() => {
  let cancelled = false;

  async function loadSavedFeedback() {
    try {
      const feedback = await getTrackFeedback();

      if (cancelled) return;

      const feedbackMap = {};

      (feedback || []).forEach((item) => {
        const id =
          typeof item.track === "object"
            ? item.track?._id
            : item.track;

        if (id && item.rating) {
          feedbackMap[String(id)] = item.rating;
        }
      });

      setTrackFeedback(feedbackMap);
    } catch (error) {
      console.warn("Autoplay feedback unavailable:", error.message);
    }
  }

  loadSavedFeedback();

  return () => {
    cancelled = true;
  };
}, []);

useEffect(() => {
  function handleFeedbackChange(event) {
    const { trackId, rating } = event.detail || {};

    if (!trackId) return;

    setTrackFeedback((previous) => {
      const updated = { ...previous };

      if (rating) {
        updated[String(trackId)] = rating;
      } else {
        delete updated[String(trackId)];
      }

      return updated;
    });
  }

  window.addEventListener(FEEDBACK_EVENT, handleFeedbackChange);

  return () => {
    window.removeEventListener(
      FEEDBACK_EVENT,
      handleFeedbackChange
    );
  };
}, []);
  function isFavorite(trackId) {
    return favorites.some((item) => item.id === trackId);
  }

  function toggleFavorite(track) {
    if (!track?.id) return;

    setFavorites((previous) => {
      const alreadyFavorite = previous.some(
        (item) => item.id === track.id
      );

      if (alreadyFavorite) {
        return previous.filter((item) => item.id !== track.id);
      }

      return [...previous, track];
    });
  }

function recordRecentlyPlayed(track) {
  if (!track?.id) return;

  setRecentTracks((previous) => {
    const updatedHistory = [
      track,
      ...previous.filter(
        (item) => String(item.id) !== String(track.id)
      ),
    ];

    return updatedHistory.slice(0, 10);
  });
}
async function syncRecentlyPlayed(track) {
  if (!track?.id) return;

  // Backend MongoDB IDs 24 hexadecimal characters ke hote hain.
  // Demo tracks ki non-Mongo IDs ko server par send mat karo.
  if (!/^[a-f\d]{24}$/i.test(String(track.id))) return;

  try {
    await saveRecentToServer(track.id);
  } catch (err) {
    console.error(
      "Recently Played backend sync failed:",
      err.response?.data?.message || err.message
    );
  }
}
function handleAudioPlay() {
  setIsPlaying(true);

  startListeningSession();

  const track = currentTrackRef.current;
  recordRecentlyPlayed(track);
  syncRecentlyPlayed(track);
}

function startListeningSession() {
  const track = currentTrackRef.current;

  if (!track?.id || listeningStartRef.current !== null) return;

  const trackId = String(track.id);

  trackedTrackRef.current = trackId;
  listeningStartRef.current = Date.now();

  setListeningStats((previous) => {
    const oldStats = previous[trackId] || {
      title: track.title || "Unknown Track",
      artist: track.artist || "Unknown Artist",
      playCount: 0,
      listeningSeconds: 0,
    };

    return {
      ...previous,
      [trackId]: {
        ...oldStats,
        title: track.title || oldStats.title,
        artist: track.artist || oldStats.artist,
        playCount: oldStats.playCount + 1,
      },
    };
  });
}

function finishListeningSession() {
  if (listeningStartRef.current === null) return;

  const elapsedSeconds = Math.max(
    0,
    (Date.now() - listeningStartRef.current) / 1000
  );

  const trackId = trackedTrackRef.current;

  listeningStartRef.current = null;
  trackedTrackRef.current = null;

  if (!trackId || elapsedSeconds <= 0) return;

  setListeningStats((previous) => {
    const oldStats = previous[trackId];
    if (!oldStats) return previous;

    return {
      ...previous,
      [trackId]: {
        ...oldStats,
        listeningSeconds:
          oldStats.listeningSeconds + elapsedSeconds,
      },
    };
  });
}
  async function playTrack(track) {
    const audio = audioRef.current;
    
    if (!audio || !track) return;

    setError("");

    try {
     const normalizedTrack = {
  ...track,
  id: String(track._id || track.id),
  audio: track.audioUrl || track.audio || "",
  cover: track.coverUrl || track.cover || track.artwork || "",
};

if (currentTrackRef.current?.id !== normalizedTrack.id) {
  const audioUrl = normalizedTrack.audio;

  if (!audioUrl) {
    setIsPlaying(false);
    setError(
      "Is track ka audio source available nahi hai. Kisi doosre track ko try karo."
    );
    return;
  }

  audio.pause();
  audio.src = audioUrl;
  audio.load();

  currentTrackRef.current = normalizedTrack;
  setCurrentTrack(normalizedTrack);
  setCurrentTime(0);
  setDuration(0);

  setRecentTracks((previousTracks) => [
    normalizedTrack,
    ...previousTracks.filter(
      (item) => String(item.id) !== normalizedTrack.id
    ),
  ].slice(0, 20));
}

      await audio.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
      setError("Audio play nahi ho paya. Dobara try karo.");
    }
  }

  async function togglePlay() {
    const audio = audioRef.current;
    if (!audio) return;

    if (!currentTrackRef.current) {
      if (demoTracks.length > 0) {
        await playTrack(demoTracks[0]);
      }
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
        
        setError("");
      } catch {
        setError("Audio play nahi ho paya. Dobara try karo.");
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }

  function seekTo(value) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;

    audio.currentTime = Math.max(0, Math.min(value, audio.duration));
    setCurrentTime(audio.currentTime);
  }

function previousTrack() {
  const audio = audioRef.current;

  // Agar current song 3 seconds se zyada play ho chuka hai,
  // toh previous song par jaane ke bajay current song restart hoga.
  if (audio && audio.currentTime > 3) {
    seekTo(0);
    return;
  }
const queue =
  playbackQueue.length > 0
    ? playbackQueue
    : libraryTracks.length > 0
      ? libraryTracks
      : demoTracks;
 

  if (queue.length === 0) return;

  const currentId = String(currentTrackRef.current?.id || "");

  const currentIndex = queue.findIndex(
    (item) => String(item._id || item.id) === currentId
  );

  const previousIndex =
    currentIndex < 0
      ? 0
      : (currentIndex - 1 + queue.length) % queue.length;

  playTrack(queue[previousIndex]);
}

function addToQueue(track) {
  if (!track) return;

  const normalizedTrack = {
    ...track,
    id: String(track._id || track.id),
    audio: track.audioUrl || track.audio || "",
    cover: track.coverUrl || track.cover || track.artwork || "",
  };

  if (!normalizedTrack.id || normalizedTrack.id === "undefined") {
    return;
  }
if (
  String(currentTrackRef.current?.id || "") ===
  normalizedTrack.id
) {
  return;
}
  setPlaybackQueue((previous) => {
    const alreadyExists = previous.some(
      (item) =>
        String(item._id || item.id) === normalizedTrack.id
    );

    if (alreadyExists) {
      return previous;
    }

    return [...previous, normalizedTrack];
  });
}
function playNext(track) {
  if (!track) return;

  const normalizedTrack = {
    ...track,
    id: String(track._id || track.id),
    audio: track.audioUrl || track.audio || "",
    cover: track.coverUrl || track.cover || track.artwork || "",
  };

  if (!normalizedTrack.id || normalizedTrack.id === "undefined") return;
if (
  String(currentTrackRef.current?.id || "") ===
  normalizedTrack.id
) {
  return;
}
  setPlaybackQueue((previous) => {
    const withoutTrack = previous.filter(
      (item) => String(item._id || item.id) !== normalizedTrack.id
    );

    return [normalizedTrack, ...withoutTrack];
  });
}
function getSmartAutoplayTrack() {
  const current = currentTrackRef.current;

  if (!current) return null;

  const currentId = String(current._id || current.id || "");

  // Full MongoDB library + demo fallback
  const trackMap = new Map();

  [...libraryTracks, ...demoTracks].forEach((track) => {
    const id = String(track?._id || track?.id || "");

    if (!id || id === "undefined") return;

    trackMap.set(id, {
      ...track,
      id,
      audio: track.audioUrl || track.audio || "",
      cover: track.coverUrl || track.cover || track.artwork || "",
    });
  });

  const queuedIds = new Set(
    playbackQueue.map((item) =>
      String(item._id || item.id)
    )
  );

  const recentIds = new Set(
    recentTracks.map((item) =>
      String(item._id || item.id)
    )
  );

  const favoriteIds = new Set(
    favorites.map((item) =>
      String(item._id || item.id)
    )
  );

  const historyIds = new Set(autoplayHistoryRef.current);

  const normalize = (value) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  };

  const candidates = [...trackMap.values()].filter((track) => {
    const id = String(track.id);

    return (
      id !== currentId &&
      !queuedIds.has(id) &&
      Boolean(track.audio) &&
      trackFeedback[id] !== "dislike"
    );
  });

  if (!candidates.length) return null;

  const currentEnergy = normalize(current.energy);
  const currentValence = normalize(current.valence);
  const currentBpm = normalize(current.bpm);

  const currentGenre = String(current.genre || "").toLowerCase();
  const currentKey = String(current.camelotKey || "").toUpperCase();

  const scored = candidates.map((track) => {
    const id = String(track.id);

    const genre = String(track.genre || "").toLowerCase();
    const energy = normalize(track.energy);
    const valence = normalize(track.valence);
    const bpm = normalize(track.bpm);
    const camelot = String(track.camelotKey || "").toUpperCase();

    let score = 0;
    let availableWeight = 0;

    const reasons = [];

    // Genre similarity: 30 points
    if (currentGenre && genre) {
      availableWeight += 30;

      if (genre === currentGenre) {
        score += 30;
        reasons.push("Same genre");
      }
    }

    // Energy similarity: 25 points
    if (currentEnergy !== null && energy !== null) {
      availableWeight += 25;

      const similarity = Math.max(
        0,
        1 - Math.abs(currentEnergy - energy)
      );

      score += similarity * 25;

      if (similarity >= 0.8) {
        reasons.push("Similar energy");
      }
    }

    // Valence similarity: 20 points
    if (currentValence !== null && valence !== null) {
      availableWeight += 20;

      const similarity = Math.max(
        0,
        1 - Math.abs(currentValence - valence)
      );

      score += similarity * 20;

      if (similarity >= 0.8) {
        reasons.push("Mood compatible");
      }
    }

    // BPM compatibility: 15 points
    if (currentBpm !== null && bpm !== null) {
      availableWeight += 15;

      const bpmDifference = Math.abs(currentBpm - bpm);

      const similarity = Math.max(
        0,
        1 - bpmDifference / Math.max(currentBpm, bpm, 1)
      );

      score += similarity * 15;

      if (bpmDifference <= 8) {
        reasons.push("Compatible BPM");
      }
    }

    // Camelot harmonic compatibility: 10 points
    if (currentKey && camelot) {
      availableWeight += 10;

      const currentNumber = Number(currentKey.slice(0, -1));
      const candidateNumber = Number(camelot.slice(0, -1));

      const currentLetter = currentKey.slice(-1);
      const candidateLetter = camelot.slice(-1);

      const sameKey = currentKey === camelot;

      const adjacentKey =
        currentLetter === candidateLetter &&
        (
          Math.abs(currentNumber - candidateNumber) === 1 ||
          Math.abs(currentNumber - candidateNumber) === 11
        );

      const relativeKey =
        currentNumber === candidateNumber &&
        currentLetter !== candidateLetter;

      if (sameKey) {
        score += 10;
        reasons.push("Exact harmonic match");
      } else if (adjacentKey || relativeKey) {
        score += 8;
        reasons.push("Harmonically compatible");
      }
    }

    // Normalize score when some metadata is missing
    const baseScore =
      availableWeight > 0
        ? (score / availableWeight) * 100
        : 50;

    score = baseScore;

    // User preference signals
    if (favoriteIds.has(id)) {
      score += 6;
      reasons.push("Your favorite");
    }

    if (trackFeedback[id] === "like") {
      score += 8;
      reasons.push("You liked this track");
    }

    // Avoid recent repetition
    if (recentIds.has(id)) {
      score -= 15;
    } else {
      reasons.push("Fresh recommendation");
    }

    // Avoid repeating Autoplay selections in the same session
    if (historyIds.has(id)) {
      score -= 25;
    }

    return {
      track,
      score: Math.max(0, Math.min(100, score)),
      reasons,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // Prefer tracks not played recently.
  let selected = scored.find(
    (item) => !recentIds.has(item.track.id) &&
              !historyIds.has(item.track.id)
  );

  // If every track has been played, allow the best available fallback.
  if (!selected) {
    selected = scored.find(
      (item) => !historyIds.has(item.track.id)
    );
  }

  // Final fallback if session history covers all candidates.
  if (!selected) {
    selected = scored[0];
  }

  if (!selected) return null;

  const recommendedTrack = {
    ...selected.track,
    matchScore: Math.round(selected.score),
    recommendationReason:
      selected.reasons.length > 0
        ? selected.reasons.join(" · ")
        : "Selected from your music library",
  };

  autoplayHistoryRef.current = [
    recommendedTrack.id,
    ...autoplayHistoryRef.current.filter(
      (id) => id !== recommendedTrack.id
    ),
  ].slice(0, 20);

  return recommendedTrack;
}
function moveQueueItem(fromIndex, toIndex) {
  setPlaybackQueue((previous) => {
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= previous.length ||
      toIndex >= previous.length
    ) {
      return previous;
    }

    const updated = [...previous];
    const [movedTrack] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, movedTrack);

    return updated;
  });
}
function playQueuedTrack(track) {
  if (!track) return;

  const trackId = String(track._id || track.id);

  setPlaybackQueue((previous) =>
    previous.filter(
      (item) => String(item._id || item.id) !== trackId
    )
  );

  playTrack(track);
}

function removeFromQueue(trackId) {
  setPlaybackQueue((previous) =>
    previous.filter(
      (track) =>
        String(track._id || track.id) !== String(trackId)
    )
  );
}

function clearQueue() {
  setPlaybackQueue([]);
}
function nextTrack() {
let nextSong = getSmartAutoplayTrack();

if (nextSong) {
  playTrack(nextSong);
  return;
}
  // 1. PlaybackQueue ko first priority
  if (playbackQueue.length > 0) {
    let nextIndex = 0;

    if (shuffle && playbackQueue.length > 1) {
      nextIndex = Math.floor(
        Math.random() * playbackQueue.length
      );
    }

    nextSong = playbackQueue[nextIndex];

    const nextId = String(nextSong._id || nextSong.id);

    setPlaybackQueue((previous) =>
      previous.filter(
        (item) => String(item._id || item.id) !== nextId
      )
    );
  }

  // 2. Queue empty hai toh Smart Autoplay
  else {
    nextSong = getSmartAutoplayTrack();

    // 3. Smart Autoplay se song nahi mila toh library
    if (!nextSong) {
      const currentId = String(
        currentTrackRef.current?._id ||
        currentTrackRef.current?.id ||
        ""
      );

      const pool = [
        ...libraryTracks,
        ...demoTracks,
      ];

      const candidates = pool.filter(
        (item) =>
          String(item._id || item.id) !== currentId &&
          (item.audioUrl || item.audio)
      );

      if (candidates.length === 0) return;

      if (shuffle && candidates.length > 1) {
        nextSong = candidates[
          Math.floor(Math.random() * candidates.length)
        ];
      } else {
        const currentIndex = pool.findIndex(
          (item) =>
            String(item._id || item.id) === currentId
        );

        nextSong =
          pool[(currentIndex + 1 + pool.length) % pool.length];

        if (
          String(nextSong?._id || nextSong?.id) === currentId
        ) {
          nextSong = candidates[0];
        }
      }
    }
  }

  if (nextSong) {
    playTrack(nextSong);
  }
}
function handleTrackEnded() {
  finishListeningSession();

  // First priority: Play Next / Playback Queue
  if (playbackQueue.length > 0) {
    nextTrack();
    return;
  }

  // Second priority: Smart Autoplay
  if (smartAutoplay) {
    const recommendedTrack = getSmartAutoplayTrack();

    if (recommendedTrack) {
      playTrack(recommendedTrack);
      return;
    }
  }

  // Autoplay OFF or no playable recommendation
  setIsPlaying(false);
  setCurrentTime(0);
}

 
  return (
    <MusicContext.Provider
      value={{
        track: currentTrack,
        currentTrack,
        isPlaying,
        currentTime,
        duration,
        error,
        volume,
        isMuted,
        shuffle,
        favorites,
        listeningStats,
        isFavorite,
        toggleFavorite,
        playTrack,
        togglePlay,
        seekTo,
        playNext,
moveQueueItem,
        previousTrack,
        nextTrack,
        setVolume,
        setIsMuted,
        setShuffle,
        smartAutoplay,
setSmartAutoplay,
libraryTracks,
libraryLoading,
trackFeedback,
        recentTracks,
        playbackQueue,
setPlaybackQueue,
addToQueue,
removeFromQueue,
clearQueue,
playQueuedTrack,
      }}
    >
      {children}

      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(event) =>
          setCurrentTime(event.currentTarget.currentTime)
        }
        onLoadedMetadata={(event) =>
          setDuration(event.currentTarget.duration || 0)
        }
        onEnded={handleTrackEnded}
        onPause={() => {
  setIsPlaying(false);
  finishListeningSession();
}}
        onPlay={handleAudioPlay}
        onError={() => {
          setIsPlaying(false);
          setError("Audio load nahi hua. Internet connection check karo.");
        }}
      />
    </MusicContext.Provider>
  );
}
