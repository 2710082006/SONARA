
import { useEffect,useMemo, useState } from "react";
import {
  Sparkles,
  Brain,
  Headphones,
  Play,
  Pause,
  Music2,
  Heart,
  ListPlus,
} from "lucide-react";
import { motion } from "framer-motion";
import { demoTracks } from "../context/musicData";
import { useMusic } from "../context/useMusic";
import { useLounge } from "../context/useLounge";
import { getTracks, addTrackToQueue } from "../services/loungeService";
import { getTrackFeedback } from "../services/userMusicService";
import { FEEDBACK_EVENT } from "../utils/trackFeedbackEvents";
import { getSegueRecommendations } from "../services/trackService";
import PlaybackQueue from "../components/PlaybackQueue";
import { getTrackSentiment } from "../services/trackService";
import "./AIDJStudio.css";

const moods = [
  { name: "Happy", emoji: "☀️", description: "Bright and uplifting" },
  { name: "Chill", emoji: "🌊", description: "Slow down and relax" },
  { name: "Focus", emoji: "🎯", description: "Get in the zone" },
  { name: "Energetic", emoji: "⚡", description: "Power up your day" },
  { name: "Sad", emoji: "🌧️", description: "Feel every emotion" },
];

const moodPreferences = {
  Happy: {
    genres: ["pop", "dance", "disco"],
    keywords: ["happy", "sun", "good life", "golden", "joy", "love"],
    targetEnergy: 0.8,
    targetValence: 0.9,
  },
  Chill: {
    genres: ["ambient", "chill", "acoustic", "r&b"],
    keywords: ["chill", "calm", "ocean", "soft", "relax", "dream"],
    targetEnergy: 0.3,
    targetValence: 0.6,
  },
  Focus: {
    genres: ["ambient", "classical", "instrumental", "electronic"],
    keywords: ["focus", "deep", "study", "experience", "intro", "piano"],
    targetEnergy: 0.35,
    targetValence: 0.5,
  },
  Energetic: {
    genres: ["electronic", "dance", "pop", "synthwave"],
    keywords: ["energy", "starboy", "midnight", "light", "power", "beat"],
    targetEnergy: 0.95,
    targetValence: 0.75,
  },
  Sad: {
    genres: ["acoustic", "ambient", "r&b"],
    keywords: ["sad", "love", "alone", "rain", "heart", "memory"],
    targetEnergy: 0.25,
    targetValence: 0.2,
  },
};

export default function AIDJStudio() {
  const [selectedMood, setSelectedMood] = useState("Chill");
  const [generated, setGenerated] = useState(false);
  const [refreshSeed, setRefreshSeed] = useState(0);
 const [discoveryMode, setDiscoveryMode] = useState(false); 
const [libraryTracks, setLibraryTracks] = useState([]);
const [tracksLoading, setTracksLoading] = useState(true);
const [tracksLoadError, setTracksLoadError] = useState("");
const [trackFeedback, setTrackFeedback] = useState({});
const [feedbackLoading, setFeedbackLoading] = useState(true);
const [segueTracks, setSegueTracks] = useState([]);
const [segueLoading, setSegueLoading] = useState(false);
const [segueError, setSegueError] = useState("");
const { playNext } = useMusic();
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

  // Load this user's saved likes/dislikes from the backend.
  useEffect(() => {
    let cancelled = false;

    async function loadFeedback() {
      try {
        const savedFeedback = await getTrackFeedback();
        if (cancelled) return;

        const feedbackMap = {};
        (savedFeedback || []).forEach((item) => {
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
        console.error("Could not load AI DJ feedback:", error);
      } finally {
        if (!cancelled) setFeedbackLoading(false);
      }
    }

    loadFeedback();

    return () => {
      cancelled = true;
    };
  }, []);

  const [addingTrackId, setAddingTrackId] = useState(null);
  const [queueMessage, setQueueMessage] = useState("");
  const [queueError, setQueueError] = useState("");
const [isAddingMix, setIsAddingMix] = useState(false);
  const { activeLounge } = useLounge();

  const {
    favorites,
      recentTracks,
    track: currentTrack,
    isPlaying,
    playTrack,
    togglePlay,
     addToQueue,   
  } = useMusic();

const recommendedTracks = useMemo(() => {
  const preferences = moodPreferences[selectedMood];

  const scoredTracks = libraryTracks
    // Disliked tracks recommendations se remove honge
    .filter((track) => {
      const feedback = trackFeedback[String(track._id)];
      return feedback !== "dislike";
    })
    .map((track) => {
      const demoTrack = demoTracks.find(
        (demo) =>
          (demo.title || demo.name || "").toLowerCase() ===
          (track.title || "").toLowerCase()
      );

      const title = (track.title || "").toLowerCase();
      const artist = (track.artist || "").toLowerCase();
      const genre = (track.genre || "").toLowerCase();

      const genreMatch = preferences.genres.some((item) =>
        genre.includes(item)
      );

      const keywordMatch = preferences.keywords.some(
        (keyword) => title.includes(keyword) || artist.includes(keyword)
      );

      const energy =
        track.energy !== null &&
        track.energy !== undefined &&
        track.energy !== "" &&
        Number.isFinite(Number(track.energy))
          ? Number(track.energy)
          : null;

      const valence =
        track.valence !== null &&
        track.valence !== undefined &&
        track.valence !== "" &&
        Number.isFinite(Number(track.valence))
          ? Number(track.valence)
          : null;

      const energySimilarity =
        energy !== null
          ? 1 - Math.min(Math.abs(energy - preferences.targetEnergy), 1)
          : null;

      const valenceSimilarity =
        valence !== null
          ? 1 - Math.min(Math.abs(valence - preferences.targetValence), 1)
          : null;

      const availableSimilarities = [
        energySimilarity,
        valenceSimilarity,
      ].filter((value) => value !== null);

      const moodSimilarity =
        availableSimilarities.length > 0
          ? availableSimilarities.reduce((sum, value) => sum + value, 0) /
            availableSimilarities.length
          : null;

      const isFavorite = favorites.some(
        (favorite) =>
          String(favorite.id ?? favorite._id) === String(track._id)
      );

      const recentlyPlayed = recentTracks.some(
        (recent) =>
          String(recent.id ?? recent._id) === String(track._id)
      );
const userFeedback = trackFeedback[String(track._id)];

const isNewToUser = !recentlyPlayed && !isFavorite;

// Backend sentiment analysis
const detectedMood = track.sentiment?.mood || "Unknown";

const sentimentConfidence = Number(
  track.sentiment?.confidence ?? 0
);

const sentimentMatch = detectedMood === selectedMood;

// Existing recommendation score
let score = 30;

if (genreMatch) score += 20;
if (keywordMatch) score += 10;
if (moodSimilarity !== null) score += moodSimilarity * 35;

// Sentiment-based recommendation boost
if (sentimentMatch && sentimentConfidence >= 50) {
  score += (sentimentConfidence / 100) * 12;
}
      
      if (isFavorite) score += 8;
      if (userFeedback === "like") score += 15;

      // Discovery mode unfamiliar tracks ko boost karega
      if (discoveryMode && isNewToUser) score += 12;

      // Recently played tracks ko lower priority
      if (recentlyPlayed) score -= 15;

      const reasons = [];

      if (genreMatch) reasons.push(`${selectedMood} genre match`);
if (detectedMood !== "Unknown") {
  reasons.push(`Detected mood: ${detectedMood}`);
}
      if (moodSimilarity !== null && moodSimilarity >= 0.75) {
        reasons.push("Energy and mood match");
      } else if (moodSimilarity !== null && moodSimilarity >= 0.5) {
        reasons.push("Similar mood profile");
      }

      if (keywordMatch) reasons.push("Title/artist match");
      if (isFavorite) reasons.push("One of your favorites");
      if (userFeedback === "like") reasons.push("You liked this track");

      if (recentlyPlayed) {
        reasons.push("Recently played — reduced repetition");
      }

      if (discoveryMode && isNewToUser) {
        reasons.push("Discovery pick — new to you");
      }

      if (reasons.length === 0) {
        reasons.push("Suggested for your selected mood");
      }

      // Refresh Mix par ranking mein small variation
      const refreshVariation =
        refreshSeed === 0
          ? 0
          : String(track._id || track.id)
              .split("")
              .reduce(
                (sum, char, index) =>
                  sum +
                  char.charCodeAt(0) * (index + 1) * (refreshSeed + 1),
                0
              ) %
                11 -
              5;

      return {
        ...demoTrack,
        ...track,
        _id: track._id,
        id: track._id,
        audioUrl: track.audioUrl || demoTrack?.audioUrl || "",
        cover: track.coverUrl || demoTrack?.cover || "",
        artwork:
          track.coverUrl ||
          demoTrack?.artwork ||
          demoTrack?.cover ||
          "",
        matchScore: Math.max(
          0,
          Math.min(Math.round(score), 98)
        ),
        refreshVariation,
        isNewToUser,
        recommendationReason: reasons.join(" · "),
      };
    })
    .sort(
      (a, b) =>
        b.matchScore +
        b.refreshVariation -
        (a.matchScore + a.refreshVariation)
    );

  // Top 5 recommendations mein genre diversity prefer karo
  const selected = [];
  const remaining = [...scoredTracks];
  const usedGenres = new Set();

  while (selected.length < 5 && remaining.length > 0) {
    let bestIndex = remaining.findIndex((track) => {
      const trackGenre = String(track.genre || "unknown")
        .trim()
        .toLowerCase();

      return !usedGenres.has(trackGenre);
    });

    // Agar koi new genre available nahi hai, best remaining track lo
    if (bestIndex === -1) {
      bestIndex = 0;
    }

    const [nextTrack] = remaining.splice(bestIndex, 1);

    selected.push(nextTrack);

    usedGenres.add(
      String(nextTrack.genre || "unknown").trim().toLowerCase()
    );
  }

  return selected;
}, [
  libraryTracks,
  selectedMood,
  favorites,
  recentTracks,
  trackFeedback,
  refreshSeed,
  discoveryMode,
]);

const likedTracksCount = Object.values(trackFeedback).filter(
  (rating) => rating === "like"
).length;

const dislikedTracksCount = Object.values(trackFeedback).filter(
  (rating) => rating === "dislike"
).length;

const averageMatchScore =
  recommendedTracks.length > 0
    ? Math.round(
        recommendedTracks.reduce(
          (total, track) => total + (track.matchScore || 0),
          0
        ) / recommendedTracks.length
      )
    : 0;


  
  async function handlePlay(song) {
    if (currentTrack?.id === song.id) {
      await togglePlay();
    } else {
      await playTrack(song);
    }
  }

  async function handlePlayMix() {
    if (recommendedTracks.length === 0) return;

    await handlePlay(recommendedTracks[0]);
  }
async function handleFindCompatibleTracks() {
  const trackId = currentTrack?._id || currentTrack?.id;

  if (
    typeof trackId !== "string" ||
    !/^[a-f\d]{24}$/i.test(trackId)
  ) {
    setSegueError(
      "Please play a track from the SONARA database first."
    );
    setSegueTracks([]);
    return;
  }

  setSegueLoading(true);
  setSegueError("");
  setSegueTracks([]);

  try {
    const response = await getSegueRecommendations(trackId);

    setSegueTracks(response.recommendations || []);

    if (!response.recommendations?.length) {
      setSegueError(
        "No acoustically compatible tracks found. Try another track."
      );
    }
  } catch (error) {
    setSegueError(
      error.response?.data?.message ||
        "Unable to load compatible tracks."
    );
  } finally {
    setSegueLoading(false);
  }
}
async function handleAddToQueue(song) {
  const loungeId = activeLounge?._id || activeLounge?.id;

  if (!loungeId) {
    setQueueError("Please create or join a lounge first.");
    setQueueMessage("");
    return;
  }

  const trackId = String(song._id || song.id || "");

  if (!/^[a-f\d]{24}$/i.test(trackId)) {
    setQueueError("Invalid database track ID. Please reload tracks.");
    setQueueMessage("");
    return;
  }

  setAddingTrackId(trackId);
  setQueueError("");
  setQueueMessage("");

  try {
    // Backend operation first
    await addTrackToQueue(loungeId, trackId);

    // Then add to local PlaybackQueue
    addToQueue(song);

    setQueueMessage(
      `"${song.title || song.name || "Track"}" added to both queues!`
    );
  } catch (err) {
    setQueueError(
      err.response?.data?.message ||
        "Could not add track to queue."
    );
  } finally {
    setAddingTrackId(null);
  }
}
async function handleAddMixToQueue() {
  const loungeId = activeLounge?._id || activeLounge?.id;

  if (!loungeId) {
    setQueueError("Please create or join a lounge first.");
    setQueueMessage("");
    return;
  }

  if (!recommendedTracks.length) {
    setQueueError("No recommended tracks available.");
    setQueueMessage("");
    return;
  }

  setIsAddingMix(true);
  setQueueError("");
  setQueueMessage("");

  let addedCount = 0;
  let failedCount = 0;

  try {
    for (const song of recommendedTracks) {
      const trackId = String(song._id || song.id || "");

      if (!/^[a-f\d]{24}$/i.test(trackId)) {
        failedCount++;
        continue;
      }

      try {
        await addTrackToQueue(loungeId, trackId);

        // Local PlaybackQueue sync
        addToQueue(song);

        addedCount++;
      } catch  {
        failedCount++;
      }
    }

    setQueueMessage(
      `Added ${addedCount} tracks to both queues. ${
        failedCount > 0
          ? `${failedCount} tracks could not be added.`
          : ""
      }`
    );
  } finally {
    setIsAddingMix(false);
  }
}
const testTrackSentiment = async (track) => {
  try {
    const trackId = track._id || track.id;

    const response = await getTrackSentiment(trackId);

    console.log("Sentiment API Response:", response);

    alert(
      `Detected Mood: ${response.sentiment.mood}\nConfidence: ${response.sentiment.confidence}%`
    );
  } catch (error) {
    console.error(
      "Sentiment API Error:",
      error.response?.data || error.message
    );

    alert("Sentiment analysis failed. Check console.");
  }
};


  return (
    <main className="ai-dj-page">
      <section className="ai-dj-hero">
        <div className="ai-dj-hero-content">
          <span className="ai-dj-eyebrow">
            <Sparkles size={15} />
            PERSONALIZED MUSIC INTELLIGENCE
          </span>

          <h1>
            Your mood.
            <br />
            Your music.
          </h1>

          <p>
            Tell SONARA how you feel. Build a music experience
            around your moment.
          </p>

          <div className="ai-dj-status">
            <span />
            {feedbackLoading
              ? "Loading your music preferences..."
              : "Personalized recommendation engine ready"}
          </div>
        </div>

        <div className="ai-dj-hero-art">
          <div className="ai-dj-orbit orbit-one" />
          <div className="ai-dj-orbit orbit-two" />

          <div className="ai-dj-center">
            <Brain size={42} />
          </div>

          <Music2 className="ai-dj-floating-note note-one" size={25} />
          <Headphones className="ai-dj-floating-note note-two" size={29} />
        </div>
      </section>

      <section className="ai-dj-section">
        <div className="ai-dj-section-title">
          <div>
            <span>01 / SELECT YOUR VIBE</span>
            <h2>How are you feeling?</h2>
          </div>

          <span className="ai-dj-step">STEP 01</span>
        </div>

        <div className="ai-dj-moods">
          {moods.map((mood) => (
            <button
              type="button"
              key={mood.name}
              className={
                selectedMood === mood.name
                  ? "ai-dj-mood selected"
                  : "ai-dj-mood"
              }
              onClick={() => {
                setSelectedMood(mood.name);
                setGenerated(false);
                setQueueMessage("");
                setQueueError("");
              }}
            >
              <span className="ai-dj-mood-emoji">{mood.emoji}</span>
              <strong>{mood.name}</strong>
              <small>{mood.description}</small>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="ai-dj-generate"
          onClick={() => {
            setGenerated(true);
            setQueueMessage("");
            setQueueError("");
          }}
        >
          <Sparkles size={18} />
          Generate my mix
        </button>
      </section>

<section className="ai-dj-section acoustic-dj-section">
  <div className="ai-dj-section-title">
    <div>
      <span>03 / ACOUSTIC MATCHING</span>
      <h2>Find your next seamless track</h2>
      <p>
        Discover tracks with compatible BPM and Camelot keys.
      </p>
    </div>
  </div>

  <button
    type="button"
    className="ai-dj-generate"
    onClick={handleFindCompatibleTracks}
    disabled={segueLoading}
  >
    <Sparkles size={18} />
    {segueLoading
      ? "Finding compatible tracks..."
      : "Find Compatible Tracks"}
  </button>

  {segueError && (
    <p className="ai-dj-queue-error" role="alert">
      {segueError}
    </p>
  )}

  {segueTracks.length > 0 && (
    <div className="ai-dj-track-list acoustic-track-list">
      {segueTracks.map((song, index) => {
        const trackId = String(song._id || song.id || index);
        const title = song.title || song.name || "Unknown track";

        return (
          <motion.div
            className="ai-dj-track"
            key={trackId}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className="ai-dj-track-number">
              {String(index + 1).padStart(2, "0")}
            </span>

            <div className="ai-dj-track-art">
              {song.coverUrl || song.cover || song.artwork ? (
                <img
                  src={song.coverUrl || song.cover || song.artwork}
                  alt={`${title} cover`}
                />
              ) : (
                <Music2 size={19} />
              )}
            </div>

            <div className="ai-dj-track-text">
              <strong>{title}</strong>
              <small>{song.artist || "Unknown artist"}</small>
              <p>
                BPM: {song.bpm ?? "N/A"} ·
                {" "}Camelot: {song.camelotKey || "N/A"}
              </p>
            </div>

            <button
              type="button"
              className="ai-dj-track-play"
              onClick={() => handlePlay({
                ...song,
                id: song._id || song.id,
                audioUrl: song.audioUrl || "",
                cover: song.coverUrl || song.cover || "",
              })}
              aria-label={`Play ${title}`}
            >
              <Play size={17} fill="currentColor" />
            </button>
          </motion.div>
        );
      })}
    </div>
  )}
</section>

      {generated && (
        <motion.section
          className="ai-dj-results"
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <div className="ai-dj-section-title">
            <div>
              <span>02 / YOUR PERSONALIZED MIX</span>
              <h2>Made for your {selectedMood.toLowerCase()} mood</h2>
            </div>

            <span className="ai-dj-result-icon">
              <Headphones size={22} />
            </span>
          </div>



          {recommendedTracks.length > 0 ? (
            <>
            
<section className="ai-dj-insights">
  <div className="ai-dj-insights-heading">
    <div>
      <span>YOUR PERSONALIZATION</span>
      <h2>AI DJ Insights</h2>
    </div>

    <span className="ai-dj-mode-badge">
      {discoveryMode ? "Discovery Mode" : "Personalized Mode"}
    </span>
  </div>

  <div className="ai-dj-insights-grid">
    <article className="ai-dj-insight-card">
      <span>Recommended</span>
      <strong>{recommendedTracks.length}</strong>
      <small>Tracks in this mix</small>
    </article>

    <article className="ai-dj-insight-card">
      <span>Average Match</span>
      <strong>{averageMatchScore}%</strong>
      <small>Mood matching score</small>
    </article>

    <article className="ai-dj-insight-card">
      <span>Liked</span>
      <strong>{likedTracksCount}</strong>
      <small>Saved preferences</small>
    </article>

    <article className="ai-dj-insight-card">
      <span>Disliked</span>
      <strong>{dislikedTracksCount}</strong>
      <small>Tracks to avoid</small>
    </article>
  </div>
</section>

              <div className="ai-dj-track-list">
                {recommendedTracks.map((song, index) => {
                  const title = song.title || song.name || "Unknown track";
                  const trackId = song._id || song.id;
                  const trackKey = String(trackId);

                  const isCurrentTrack =
                    currentTrack?.id === song.id;

                  const showPause = isCurrentTrack && isPlaying;

                 
const isLiked = favorites.some(
  (favorite) =>
    String(favorite.id ?? favorite._id) === String(song._id ?? song.id)
);


                  const isAdding =
                    addingTrackId === trackKey;

const insightLabels = (song.recommendationReason || "")
  .split(" · ")
  .filter(Boolean)
  .slice(0, 3);

                  return (
                    <motion.div
                      className="ai-dj-track"
                      key={trackKey}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.06 }}
                    >
                      <span className="ai-dj-track-number">
                        {String(index + 1).padStart(2, "0")}
                      </span>

                      <div className="ai-dj-track-art">
                        {song.cover || song.artwork ? (
                          <img
                            src={song.cover || song.artwork}
                            alt={`${title} cover`}
                          />
                        ) : (
                          <Music2 size={19} />
                        )}
                      </div>

     <div className="ai-dj-track-text">
  <strong>{title}</strong>
  <small>{song.artist || "Unknown artist"}</small>
  {song.recommendationReason && (
    <p className="ai-dj-recommendation-reason">
      {song.recommendationReason}
    </p>
  )}
 
</div>

     <div className="ai-dj-track-insights">
  <div className="ai-dj-match-header">
    <span>SONARA match</span>
    <strong>{song.matchScore}%</strong>
  </div>

  <div
    className="ai-dj-match-bar"
    role="progressbar"
    aria-label={`${title} recommendation match`}
    aria-valuenow={song.matchScore}
    aria-valuemin={0}
    aria-valuemax={100}
  >
    <span style={{ width: `${song.matchScore}%` }} />
  </div>

  <div className="ai-dj-insight-badges">
    {insightLabels.map((reason) => (
      <span className="ai-dj-insight-badge" key={reason}>
        {reason}
      </span>
    ))}
  </div>
</div>
     

                      {isLiked && (
                        <Heart
                          className="ai-dj-liked-icon"
                          size={16}
                          fill="currentColor"
                        />
                      )}
<div className="ai-dj-track-actions">
                      <button
                        type="button"
                        className="ai-dj-track-play"
                        aria-label={`${showPause ? "Pause" : "Play"} ${title}`}
                        onClick={() => handlePlay(song)}
                      >
                        {showPause ? (
                          <Pause size={17} fill="currentColor" />
                        ) : (
                          <Play size={17} fill="currentColor" />
                        )}
                      </button>
 <button
    type="button"
    className="ai-dj-play-next"
    onClick={() =>
      playNext({
        ...song,
        id: song._id || song.id,
        audioUrl: song.audioUrl || song.audio,
        cover: song.coverUrl || song.cover,
      })
    }
    title="Play next"
    aria-label={`Play ${song.title} next`}
  >
    <ListPlus size={17} />
      </button>
      <button
  type="button"
  onClick={() => testTrackSentiment(song)}
>
  Test Sentiment
</button>
                      <button
                        type="button"
                        className="ai-dj-track-play ai-dj-add-queue"
                        disabled={isAdding || addingTrackId !== null}
                        aria-label={`Add ${title} to lounge queue`}
                        onClick={() => handleAddToQueue(song)}
                      >
                        <ListPlus size={17} />
                        {isAdding ? "Adding..." : "Add to Queue"}
                      </button>
                  </div>    
                    </motion.div>
                  );
                })}

              </div>

              {queueMessage && (
                <p
                  role="status"
                  className="ai-dj-queue-success"
                >
                  {queueMessage}
                </p>
              )}

              {queueError && (
                <p
                  role="alert"
                  className="ai-dj-queue-error"
                >
                  {queueError}
                </p>
              )}

              <button
                type="button"
                className="ai-dj-generate ai-dj-play-mix"
                onClick={handlePlayMix}
              >
                <Play size={17} fill="currentColor" />
                Play recommended mix
              </button>
              
<button
  type="button"
  className="ai-dj-generate ai-dj-play-mix"
  onClick={() => {
    setRefreshSeed((previous) => previous + 1);
    setQueueMessage("");
    setQueueError("");
  }}
>
  <Sparkles size={17} />
  Refresh Mix
</button>

              <button
  type="button"
  className="ai-dj-generate ai-dj-play-mix"
  onClick={handleAddMixToQueue}
  disabled={isAddingMix}
>
  <ListPlus size={17} />
  {isAddingMix ? "Adding Mix..." : "Add Entire Mix to Queue"}
</button>
<button
  type="button"
  className="ai-dj-generate ai-dj-play-mix"
  onClick={() => setDiscoveryMode((previous) => !previous)}
>
  <Sparkles size={17} />
  {discoveryMode
    ? "Personalized Mix"
    : "Discover Something New"}
</button>

            </>
          ) : (
            <div className="ai-dj-empty">
              <Music2 size={28} />
              <p>
                No tracks available. Add songs to your music library first.
              </p>
            </div>
          )}

          <p className="ai-dj-demo-note">
            Recommendations use track metadata, your selected mood, favorites,
            saved likes/dislikes, and listening history. Match scores are
            heuristic estimates, not measured AI confidence. This version
            does not use a trained ML model.
          </p>
        </motion.section>
      )}
      {generated && tracksLoading && (
  <p className="ai-dj-demo-note">Loading tracks from SONARA...</p>
)}

{generated && tracksLoadError && (
  <p className="ai-dj-queue-error" role="alert">
    {tracksLoadError}
  </p>
)}
 <PlaybackQueue />
    </main>
  );
}
