
import {  Fragment,useEffect, useRef,  useState } from "react";
import {
  UsersRound,
  Plus,
  LogIn,
  Headphones,
  Copy,
  Music2,
  Play,
  ThumbsUp,
  Trash2,
  RefreshCw,
  ListMusic,
  Send,
  MessageCircle,
   Sparkles,
    Swords,
  Trophy,
  Clock3,
} from "lucide-react";

import {
  getLounge,
  createLounge,
  joinLounge,
  getTracks,
  getLoungeQueue,
  addTrackToQueue,
  removeTrackFromQueue,
  playNextTrack,
  voteForTrack,
  getQueueVotes,
  reorderQueueByVotes,
  removeVote,
   updateParticipantRole,
    createSoundclash,
  getSoundclash,
  voteSoundclash,
} from "../services/loungeService";

import { socket, connectSocket } from "../services/socket";
import { useLounge } from "../context/useLounge";
import "./Lounge.css";

const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:5000"
).replace(/\/$/, "");

export default function Lounge() {
  const [loungeName, setLoungeName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [lounge, setLounge] = useState(null);
const [copiedInviteCode, setCopiedInviteCode] = useState(false);
  const [tracks, setTracks] = useState([]);
  const [currentTrack, setCurrentTrack] = useState(null);
  const [queue, setQueue] = useState([]);
  const [voteCounts, setVoteCounts] = useState({});
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueActionLoading, setQueueActionLoading] = useState(false);
  const [myVotedTracks, setMyVotedTracks] = useState([]);

  // Chat and participant presence
  const [chatMessages, setChatMessages] = useState([]);
  const [chatDraft, setChatDraft] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const [onlineParticipants, setOnlineParticipants] = useState([]);
  const [isSocketConnected, setIsSocketConnected] = useState(
  socket.connected
);
// AI DJ Assistant
const [aiQuestion, setAiQuestion] = useState("");
const [aiMessages, setAiMessages] = useState([]);
const [aiLoading, setAiLoading] = useState(false);
const [aiHistoryReadyFor, setAiHistoryReadyFor] = useState("");
const [aiError, setAiError] = useState("");
// Soundclash state
const [soundclash, setSoundclash] = useState(null);
const [selectedSoundclashTracks, setSelectedSoundclashTracks] =
  useState([]);
const [soundclashVoteCounts, setSoundclashVoteCounts] =
  useState({});
const [mySoundclashVote, setMySoundclashVote] = useState(null);
const [soundclashDuration, setSoundclashDuration] = useState(60);
const [soundclashSecondsLeft, setSoundclashSecondsLeft] = useState(0);
const [soundclashLoading, setSoundclashLoading] = useState(false);
const [soundclashActionLoading, setSoundclashActionLoading] =
  useState(false);
const chatMessagesEndRef = useRef(null);
  const { setActiveLounge } = useLounge();
  const currentLoungeId = lounge?._id || lounge?.id;
const currentUser = (() => {
  try {
    const savedUser = JSON.parse(
      localStorage.getItem("sonara_user") || "null"
    );

    return savedUser?.user || savedUser?.data?.user || savedUser;
  } catch {
    return null;
  }
})();

const currentUserId =
  currentUser?._id ||
  currentUser?.id ||
  currentUser?.userId ||
  null;
  const myLoungeParticipant = lounge?.participants?.find(
  (participant) => {
    const participantId =
      participant.userId?._id ||
      participant.userId ||
      participant._id;

    return String(participantId) === String(currentUserId);
  }
);

const myLoungeRole =
  myLoungeParticipant?.role ||
  (
    String(lounge?.hostId?._id || lounge?.hostId) ===
    String(currentUserId)
      ? "Host"
      : "Listener"
  );

const canManageSoundclash =
  myLoungeRole === "Host" || myLoungeRole === "Co-DJ";
  const syncVoteData = (result) => {
    setVoteCounts(result?.voteCounts || {});
    setMyVotedTracks(
      Array.isArray(result?.myVotedTrackIds)
        ? result.myVotedTrackIds.map(String)
        : []
    );
  };
const syncSoundclashData = (result) => {
  const battle = result?.soundclash || null;

  setSoundclash(battle);
  setSoundclashVoteCounts(result?.voteCounts || {});

  const vote = result?.myVote;

  setMySoundclashVote(
    vote?.trackId?._id ||
    vote?.trackId ||
    vote ||
    null
  );
};

const loadSoundclash = async () => {
  if (!currentLoungeId) return;

  try {
    setSoundclashLoading(true);

    const result = await getSoundclash(currentLoungeId);

    syncSoundclashData(result);
  } catch (err) {
    console.error(
      "Could not load Soundclash:",
      err.response?.data?.message || err.message
    );
  } finally {
    setSoundclashLoading(false);
  }
};

const toggleSoundclashTrack = (trackId) => {
  const id = String(trackId);

  setSelectedSoundclashTracks((previous) => {
    if (previous.includes(id)) {
      return previous.filter((item) => item !== id);
    }

    if (previous.length >= 4) {
      setError("You can select maximum 4 tracks.");
      return previous;
    }

    setError("");
    return [...previous, id];
  });
};

const handleCreateSoundclash = async () => {
  if (!currentLoungeId) return;
const uniqueTrackIds = [
  ...new Set(selectedSoundclashTracks.map(String))
];

if (uniqueTrackIds.length < 2 || uniqueTrackIds.length > 4) {
  setError("Select 2–4 unique tracks for Soundclash.");
  return;
}

  setSoundclashActionLoading(true);
  setError("");
  setMessage("");

  try {
    await createSoundclash(
      currentLoungeId,
       uniqueTrackIds,
      //selectedSoundclashTracks,
      soundclashDuration
    );

    setSelectedSoundclashTracks([]);
    setMessage("Soundclash started!");

    await loadSoundclash();
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Could not start Soundclash."
    );
  } finally {
    setSoundclashActionLoading(false);
  }
};

const handleSoundclashVote = async (trackId) => {
  if (!currentLoungeId || !soundclash?._id) return;

  if (mySoundclashVote) {
    setError("You have already voted in this Soundclash.");
    return;
  }

  setSoundclashActionLoading(true);
  setError("");

  try {
    await voteSoundclash(
      currentLoungeId,
      soundclash._id,
      trackId
    );

    await loadSoundclash();
    setMessage("Your Soundclash vote has been recorded!");
  } catch (err) {
    setError(
      err.response?.data?.message ||
      "Could not submit your Soundclash vote."
    );
  } finally {
    setSoundclashActionLoading(false);
  }
};
  // Connect to the lounge's Socket.IO room and listen for live updates.
  useEffect(() => {
    if (!currentLoungeId) return;

  

    const handleQueueUpdate = (payload) => {
      if (String(payload?.loungeId) !== String(currentLoungeId)) {
        return;
      }

      setCurrentTrack(payload.currentTrack || null);
      setQueue(Array.isArray(payload.queue) ? payload.queue : []);
    };

    const handleVotesUpdate = async (payload) => {
      if (String(payload?.loungeId) !== String(currentLoungeId)) {
        return;
      }

      try {
        const result = await getQueueVotes(currentLoungeId);
        syncVoteData(result);
      } catch (err) {
        console.error("Could not sync lounge votes:", err);
      }
    };

    const handleChatMessage = (chatMessage) => {
      if (
        String(chatMessage?.loungeId) !== String(currentLoungeId) ||
        !chatMessage?._id
      ) {
        return;
      }

      setChatMessages((previous) => {
        if (previous.some((item) => item._id === chatMessage._id)) {
          return previous;
        }

        return [...previous, chatMessage].slice(-100);
      });
    };

    const handlePresenceUpdate = (payload) => {
      if (String(payload?.loungeId) !== String(currentLoungeId)) {
        return;
      }

      setOnlineParticipants(
        Array.isArray(payload.participants) ? payload.participants : []
      );
    };
    const refreshSoundclashFromServer = async () => {
  try {
    const result = await getSoundclash(currentLoungeId);

    syncSoundclashData(result);
  } catch (err) {
    console.error("Soundclash sync error:", err);
  }
};

const handleSoundclashUpdate = (payload) => {
  if (String(payload?.loungeId) !== String(currentLoungeId)) {
    return;
  }

  refreshSoundclashFromServer();
};
const joinRoom = () => {
  if (!socket.connected) {
    console.log("Socket is not connected yet.");
    return;
  }

  socket.emit("lounge:join", String(currentLoungeId), (result) => {
    if (!result?.success) {
      console.error(
        "Could not join Socket.IO lounge room:",
        result?.message
      );
      return;
    }

    console.log(
      "Joined Socket.IO lounge room:",
      currentLoungeId
    );
  });
};
   
    socket.on("lounge.queue.update", handleQueueUpdate);
    socket.on("lounge.votes.update", handleVotesUpdate);
    socket.on("lounge.chat.message", handleChatMessage);
    socket.on("lounge.presence.update", handlePresenceUpdate);
socket.on("soundclash.started", handleSoundclashUpdate);
socket.on("soundclash.votes.update", handleSoundclashUpdate);
socket.on("soundclash.completed", handleSoundclashUpdate);
  socket.on("connect", joinRoom);

if (socket.connected) {
  joinRoom();
} else {
  connectSocket();
}


    return () => {
      socket.off("lounge.queue.update", handleQueueUpdate);
      socket.off("lounge.votes.update", handleVotesUpdate);
      socket.off("lounge.chat.message", handleChatMessage);
      socket.off("lounge.presence.update", handlePresenceUpdate);
      socket.off("connect", joinRoom);
socket.off("soundclash.started", handleSoundclashUpdate);
socket.off("soundclash.votes.update", handleSoundclashUpdate);
socket.off("soundclash.completed", handleSoundclashUpdate);
      if (socket.connected) {
        socket.emit("lounge:leave", String(currentLoungeId));
      }
    };
  }, [currentLoungeId]);

  // Load available tracks.
  useEffect(() => {
    let cancelled = false;

    const loadTracks = async () => {
      try {
        const result = await getTracks();

        if (!cancelled) {
          setTracks(Array.isArray(result.tracks) ? result.tracks : []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Could not load available tracks."
          );
        }
      }
    };

    loadTracks();

    return () => {
      cancelled = true;
    };
  }, []);

  // Load the queue and vote counts when a lounge opens.
  useEffect(() => {
    if (!currentLoungeId) return;

    let cancelled = false;

    const loadQueueData = async () => {
      setQueueLoading(true);
      setError("");

      try {
        const [queueResult, votesResult] = await Promise.all([
          getLoungeQueue(currentLoungeId),
          getQueueVotes(currentLoungeId),
        ]);

        if (cancelled) return;

        setCurrentTrack(queueResult.currentTrack || null);
        setQueue(
          Array.isArray(queueResult.queue) ? queueResult.queue : []
        );
        syncVoteData(votesResult);
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Could not load lounge queue."
          );
        }
      } finally {
        if (!cancelled) setQueueLoading(false);
      }
    };

    loadQueueData();

    return () => {
      cancelled = true;
    };
  }, [currentLoungeId]);

  // Load saved chat history from the backend.

useEffect(() => {
  if (!currentLoungeId) {
    return;
  }

  let cancelled = false;

  const loadChatHistory = async () => {
    try {
      const token = localStorage.getItem("sonara_token");

      if (!token) {
        throw new Error("Please log in to access lounge chat.");
      }

      const response = await fetch(
        `${API_URL}/lounges/${currentLoungeId}/messages?limit=50`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          credentials: "include",
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Could not load chat history."
        );
      }

      if (!cancelled) {
        const history = Array.isArray(result.messages)
          ? result.messages
          : [];

        setChatMessages((previous) => {
          const merged = new Map();

          [...history, ...previous].forEach((item) => {
            if (item?._id) {
              merged.set(String(item._id), item);
            }
          });

          return [...merged.values()]
            .sort(
              (a, b) =>
                new Date(a.createdAt || 0).getTime() -
                new Date(b.createdAt || 0).getTime()
            )
            .slice(-100);
        });
      }
    } catch (err) {
      if (!cancelled) {
        console.error("Chat history error:", err.message);
        setError(err.message || "Could not load chat history.");
      }
    }
  };

  loadChatHistory();

  return () => {
    cancelled = true;
  };
}, [currentLoungeId]);


// Load AI conversation separately for each lounge and user.
useEffect(() => {
  let cancelled = false;

  const storageKey = `sonara_ai_history_${currentUserId || "guest"}_${currentLoungeId || "none"}`;

  const loadAIHistory = async () => {
    // Move state updates outside the synchronous effect body.
    await Promise.resolve();

    if (cancelled) return;

    if (!currentLoungeId) {
      setAiMessages([]);
      setAiHistoryReadyFor("");
      return;
    }

    try {
      const savedHistory = localStorage.getItem(storageKey);
      const parsedHistory = savedHistory
        ? JSON.parse(savedHistory)
        : [];

      if (cancelled) return;

      setAiMessages(
        Array.isArray(parsedHistory) ? parsedHistory : []
      );

      setAiHistoryReadyFor(storageKey);
    } catch (err) {
      console.error("Could not load AI history:", err);

      if (!cancelled) {
        setAiMessages([]);
        setAiHistoryReadyFor(storageKey);
      }
    }
  };

  loadAIHistory();

  return () => {
    cancelled = true;
  };
}, [currentLoungeId, currentUserId]);

// Automatically save AI conversation.
useEffect(() => {
  if (!currentLoungeId) return;

  const storageKey = `sonara_ai_history_${currentUserId || "guest"}_${currentLoungeId}`;

  // Prevent old lounge messages from overwriting new lounge history.
  if (aiHistoryReadyFor !== storageKey) return;

  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify(aiMessages.slice(-100))
    );
  } catch (err) {
    console.error("Could not save AI history:", err);
  }
}, [
  aiMessages,
  currentLoungeId,
  currentUserId,
  aiHistoryReadyFor,
]);
  useEffect(() => {
  chatMessagesEndRef.current?.scrollIntoView({
    behavior: "smooth",
    block: "end",
  });
}, [chatMessages]);

useEffect(() => {
  const handleConnect = () => setIsSocketConnected(true);
  const handleDisconnect = () => setIsSocketConnected(false);

  socket.on("connect", handleConnect);
  socket.on("disconnect", handleDisconnect);


  return () => {
    socket.off("connect", handleConnect);
    socket.off("disconnect", handleDisconnect);
  };
}, []);

function getChatDateLabel(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "Earlier";

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  const sameDay = (a, b) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(date, today)) return "Today";
  if (sameDay(date, yesterday)) return "Yesterday";

  return date.toLocaleDateString([], {
    day: "numeric",
    month: "short",
    year: date.getFullYear() !== today.getFullYear()
      ? "numeric"
      : undefined,
  });
}

function getChatTime(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

const handleCopyInviteCode = async () => {
  const code = lounge?.inviteCode;

  if (!code) {
    setError("Invite code is not available.");
    return;
  }

  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(code);
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = code;
      textArea.setAttribute("readonly", "");
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";

      document.body.appendChild(textArea);
      textArea.select();

      const copied = document.execCommand("copy");
      document.body.removeChild(textArea);

      if (!copied) {
        throw new Error("Clipboard copy failed.");
      }
    }

    setCopiedInviteCode(true);
    setMessage("Invite code copied!");
    setError("");
  } catch {
    setCopiedInviteCode(false);
    setError("Could not copy the invite code. Please copy it manually.");
    setMessage("");
  }
};
  // Create a lounge.
  const handleCreate = async (event) => {
    event.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await createLounge(loungeName.trim());
      const createdLounge =
        result.lounge || result.data?.lounge || result.data;

      if (!createdLounge?._id && !createdLounge?.id) {
        throw new Error(
          "Lounge created, but its details were not returned."
        );
      }

      setLounge(createdLounge);
      setCopiedInviteCode(false);
      setActiveLounge(createdLounge);
      setLoungeName("");
      setMessage("Your lounge is ready!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not create lounge."
      );
    } finally {
      setLoading(false);
    }
  };


  // Join a lounge using an invite code.
  const handleJoin = async (event) => {
    event.preventDefault();

    setLoading(true);
    setError("");
    setMessage("");

    try {
      const result = await joinLounge(
        inviteCode.trim().toUpperCase()
      );

      const joinedLounge =
        result.lounge || result.data?.lounge || result.data;

      if (!joinedLounge?._id && !joinedLounge?.id) {
        throw new Error(
          "Joined, but lounge details were not returned."
        );
      }

      setLounge(joinedLounge);
      setCopiedInviteCode(false);
      setActiveLounge(joinedLounge);
      setInviteCode("");
      setMessage("You joined the lounge!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Could not join lounge."
      );
    } finally {
      setLoading(false);
    }
  };

  // Fetch the latest queue and votes.
  const handleRefreshQueue = async () => {
    if (!currentLoungeId) return false;

    setQueueLoading(true);
    setError("");

    try {
      const [queueResult, votesResult] = await Promise.all([
        getLoungeQueue(currentLoungeId),
        getQueueVotes(currentLoungeId),
      ]);

      setCurrentTrack(queueResult.currentTrack || null);
      setQueue(
        Array.isArray(queueResult.queue) ? queueResult.queue : []
      );
      syncVoteData(votesResult);

      return true;
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not refresh the queue."
      );

      return false;
    } finally {
      setQueueLoading(false);
    }
  };

  // Add a track to the queue.
  const handleAddTrack = async (trackId) => {
    if (!currentLoungeId) {
      setError("Create or join a lounge first.");
      return;
    }

    setQueueActionLoading(true);
    setError("");
    setMessage("");

    try {
      await addTrackToQueue(currentLoungeId, trackId);

      const refreshed = await handleRefreshQueue();

      if (refreshed) {
        setMessage("Track added to the queue!");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not add track to queue."
      );
    } finally {
      setQueueActionLoading(false);
    }
  };

  // Existing voting feature — preserved without changing its logic.
  const handleVote = async (trackId) => {
    if (!currentLoungeId) return;

    const normalizedTrackId = String(trackId);
    const alreadyVoted = myVotedTracks
      .map(String)
      .includes(normalizedTrackId);

    setQueueActionLoading(true);
    setError("");
    setMessage("");

    try {
      if (alreadyVoted) {
        await removeVote(currentLoungeId, trackId);
        setMessage("Your vote has been removed.");
      } else {
        await voteForTrack(currentLoungeId, trackId);
        setMessage("Your vote has been recorded!");
      }

      const result = await getQueueVotes(currentLoungeId);
      syncVoteData(result);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not update your vote."
      );
    } finally {
      setQueueActionLoading(false);
    }
  };

  // Reorder tracks based on vote counts.
  const handleReorderQueue = async () => {
    if (!currentLoungeId) return;

    setQueueActionLoading(true);
    setError("");
    setMessage("");

    try {
      await reorderQueueByVotes(currentLoungeId);

      const refreshed = await handleRefreshQueue();

      if (refreshed) {
        setMessage("Queue reordered by votes!");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not reorder the queue."
      );
    } finally {
      setQueueActionLoading(false);
    }
  };

  // Remove a queued track.
  const handleRemoveTrack = async (trackId) => {
    if (!currentLoungeId) return;

    setQueueActionLoading(true);
    setError("");
    setMessage("");

    try {
      await removeTrackFromQueue(currentLoungeId, trackId);

      const refreshed = await handleRefreshQueue();

      if (refreshed) {
        setMessage("Track removed from the queue.");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not remove this track."
      );
    } finally {
      setQueueActionLoading(false);
    }
  };

  // Move to the next queued track.
  const handlePlayNext = async () => {
    if (!currentLoungeId) return;

    setQueueActionLoading(true);
    setError("");
    setMessage("");

    try {
      await playNextTrack(currentLoungeId);

      const refreshed = await handleRefreshQueue();

      if (refreshed) {
        setMessage("Next track is now playing!");
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not play the next track."
      );
    } finally {
      setQueueActionLoading(false);
    }
  };

  // Send a chat message through Socket.IO.
  const handleSendChat = (event) => {
    event.preventDefault();

    const chatMessage = chatDraft.trim();

    if (!currentLoungeId) {
      setError("Create or join a lounge first.");
      return;
    }

    if (!socket.connected) {
      setError("Chat is disconnected. Please wait and try again.");
      return;
    }

    if (chatSending || !chatMessage) return;

    if (chatMessage.length > 1000) {
      setError("Message must be 1000 characters or fewer.");
      return;
    }

    setChatSending(true);
    setError("");

    socket.emit(
      "lounge:chat:send",
      {
        loungeId: String(currentLoungeId),
        message: chatMessage,
      },
      (result) => {
        setChatSending(false);

        if (!result?.success) {
          setError(
            result?.message || "Could not send your message."
          );
          return;
        }

        setChatDraft("");
      }
    );
  };
// Ask SONARA AI DJ Assistant
const handleAskAI = async (event) => {
  event.preventDefault();

  const question = aiQuestion.trim();

  if (!currentLoungeId) {
    setAiError("Create or join a lounge first.");
    return;
  }

  if (!question || aiLoading) return;

  if (question.length > 1000) {
    setAiError("Question must be 1000 characters or fewer.");
    return;
  }

  const token = localStorage.getItem("sonara_token");

  if (!token) {
    setAiError("Please log in to use the AI Assistant.");
    return;
  }

  setAiMessages((previous) => [
    ...previous,
    {
      id: `user-${Date.now()}`,
      role: "user",
      text: question,
    },
  ]);

  setAiQuestion("");
  setAiLoading(true);
  setAiError("");

  try {
    const response = await fetch(
      `${API_URL}/lounges/${currentLoungeId}/ai-assistant`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({
  question,
  history: aiMessages.slice(-8).map((message) => ({
    role: message.role,
    text: message.text,
  })),
}),
      }
    );

    const result = await response.json();

console.log("AI Assistant Full Response:", result);
console.log("AI Assistant Sources:", result.sources);
    if (!response.ok) {
      throw new Error(
        result.message || "AI Assistant could not respond."
      );
    }
setAiMessages((previous) => [
  ...previous,
  {
    id: `ai-${Date.now()}`,
    role: "assistant",
    text: result.answer,
    sources: result.sources,
  },
]);
 
  } catch (err) {
    setAiError(
      err.message || "Something went wrong. Please try again."
    );
  } finally {
    setAiLoading(false);
  }
};
  // Return to the lounge home screen.
  const handleBackToHome = () => {
    if (currentLoungeId && socket.connected) {
      socket.emit("lounge:leave", String(currentLoungeId));
    }

    setLounge(null);
    setActiveLounge(null);
    setCurrentTrack(null);
    setQueue([]);
    setVoteCounts({});
    setMyVotedTracks([]);
    setChatMessages([]);
    setChatDraft("");
    setOnlineParticipants([]);
    setMessage("");
    setError("");
    setAiMessages([]);
setAiQuestion("");
setAiError("");
setAiHistoryReadyFor("");
  };
const handleParticipantRoleChange = async (
  participantId,
  role
) => {
  if (!currentLoungeId || !participantId) return;

  try {
    setError("");
    setMessage("");

    await updateParticipantRole(
      currentLoungeId,
      participantId,
      role
    );

    // Update the visible participant role immediately
    setOnlineParticipants((previousParticipants) =>
      previousParticipants.map((participant) => {
        const id =
          participant.userId ||
          participant._id ||
          participant.id;

        return String(id) === String(participantId)
          ? { ...participant, role }
          : participant;
      })
    );

    // Refresh saved lounge details
    const response = await getLounge(currentLoungeId);
    const updatedLounge =
      response.lounge ||
      response.data?.lounge ||
      response.data;

    if (updatedLounge) {
      setLounge(updatedLounge);
    }

    setMessage(`Participant role updated to ${role}.`);
  } catch (err) {
    setError(
      err.response?.data?.message ||
        "Could not update participant role."
    );
  }
};

// Load the latest Soundclash whenever a lounge opens.
useEffect(() => {
  let cancelled = false;

  const load = async () => {
    if (!currentLoungeId) {
      await Promise.resolve();

      if (!cancelled) {
        setSoundclash(null);
        setSoundclashLoading(false);
      }

      return;
    }

    try {
      setSoundclashLoading(true);

      const result = await getSoundclash(currentLoungeId);

      if (!cancelled) {
        syncSoundclashData(result);
      }
    } catch (err) {
      console.error("Soundclash loading error:", err);
    } finally {
      if (!cancelled) {
        setSoundclashLoading(false);
      }
    }
  };

  load();

  return () => {
    cancelled = true;
  };
}, [currentLoungeId]);



// Live Soundclash countdown.
const soundclashStatus = soundclash?.status;
const soundclashEndsAt = soundclash?.endsAt;

useEffect(() => {
  let timer;
  let resetTimer;

  if (
    soundclashStatus !== "active" ||
    !soundclashEndsAt
  ) {
    // Reset asynchronously instead of updating state
    // directly inside the effect.
    resetTimer = setTimeout(() => {
      setSoundclashSecondsLeft(0);
    }, 0);

    return () => clearTimeout(resetTimer);
  }

  const updateCountdown = () => {
    const remaining = Math.max(
      0,
      Math.ceil(
        (new Date(soundclashEndsAt).getTime() - Date.now()) / 1000
      )
    );

    setSoundclashSecondsLeft(remaining);

    if (remaining === 0) {
      clearInterval(timer);

      getSoundclash(currentLoungeId)
        .then(syncSoundclashData)
        .catch((err) =>
          console.error("Soundclash final refresh error:", err)
        );
    }
  };

  updateCountdown();
  timer = setInterval(updateCountdown, 1000);

  return () => {
    clearInterval(timer);
    clearTimeout(resetTimer);
  };
}, [
  soundclash?._id,
  soundclashStatus,
  soundclashEndsAt,
  currentLoungeId,
]);


  return (
    <main className="lounge-page">
      <header className="lounge-header">
        <div className="lounge-heading-icon">
          <UsersRound size={25} />
        </div>

        <div>
          <p className="lounge-eyebrow">LISTEN TOGETHER</p>
          <h1>Music Lounge</h1>
          <p className="lounge-subtitle">
            Create a shared space, invite your friends, and shape
            the queue together.
          </p>
        </div>
      </header>

      {error && (
        <div
          className="lounge-alert lounge-alert-error"
          role="alert"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          className="lounge-alert lounge-alert-success"
          role="status"
        >
          {message}
        </div>
      )}

      {lounge ? (
        <section className="lounge-room-card">
          <div className="lounge-room-top">
            <div className="lounge-room-icon">
              <Headphones size={26} />
            </div>

            <div>
              <p className="lounge-eyebrow">YOUR ACTIVE ROOM</p>
              <h2>{lounge.name || "Music Lounge"}</h2>
            </div>
          </div>

          <div className="lounge-code-box">
            <div>
              <span>INVITE CODE</span>
              <strong>{lounge.inviteCode || "Not provided"}</strong>
            </div>

            {lounge.inviteCode && (
           <button
  type="button"
  className={`lounge-copy-button ${
    copiedInviteCode ? "is-copied" : ""
  }`}
  onClick={handleCopyInviteCode}
  aria-label={copiedInviteCode ? "Invite code copied" : "Copy invite code"}
>
  {copiedInviteCode ? (
    <span aria-hidden="true">✓</span>
  ) : (
    <Copy size={17} />
  )}
  {copiedInviteCode ? "Copied!" : "Copy"}
</button>
            )}
          </div>

          <p className="lounge-room-note">
            Share this code with friends so they can join your lounge.
          </p>

          <button
            type="button"
            className="lounge-secondary-button"
            onClick={handleBackToHome}
          >
            Back to Lounge Home
          </button>
<p style={{ color: "red", fontSize: "18px" }}>
  DEBUG LOUNGE ID: {String(currentLoungeId)}
</p>
          {currentLoungeId && (
            <p className="lounge-room-note">
              Room ID: {currentLoungeId}
            </p>
          )}
        </section>
      ) : (
        <section className="lounge-action-grid">
          <article className="lounge-action-card">
            <div className="lounge-card-icon">
              <Plus size={22} />
            </div>

            <h2>Create a Lounge</h2>
            <p>
              Start a room and get an invite code for your friends.
            </p>

            <form onSubmit={handleCreate}>
              <label htmlFor="lounge-name">Lounge name</label>
              <input
                id="lounge-name"
                value={loungeName}
                onChange={(event) =>
                  setLoungeName(event.target.value)
                }
                placeholder="e.g. Late Night Sessions"
                minLength={3}
                maxLength={60}
                required
              />

              <button
                type="submit"
                className="lounge-primary-button"
                disabled={loading}
              >
                <Plus size={17} />
                {loading ? "Please wait..." : "Create Lounge"}
              </button>
            </form>
          </article>

          <article className="lounge-action-card">
            <div className="lounge-card-icon lounge-card-icon-alt">
              <LogIn size={22} />
            </div>

            <h2>Join a Lounge</h2>
            <p>
              Enter an invite code and join a shared listening session.
            </p>

            <form onSubmit={handleJoin}>
              <label htmlFor="invite-code">Invite code</label>
              <input
                id="invite-code"
                value={inviteCode}
                onChange={(event) =>
                  setInviteCode(event.target.value)
                }
                placeholder="Enter your code"
                maxLength={20}
                required
              />

              <button
                type="submit"
                className="lounge-primary-button"
                disabled={loading}
              >
                <LogIn size={17} />
                {loading ? "Please wait..." : "Join Lounge"}
              </button>
            </form>
          </article>
        </section>
      )}

      {currentLoungeId && (
        <>
        {/* SONARA SOUNCLASH */}
     {/* SONARA SOUNCLASH */}
<section
  className="soundclash-section"
  style={{
    display: "block",
    visibility: "visible",
    opacity: 1,
    minHeight: "200px",
    position: "relative",
    zIndex: 5,
    color: "#ffffff",
    background: "#171127",
    border: "2px solid #a855f7",
    padding: "26px",
  }}
>
  <h2 style={{ color: "#ffffff", fontSize: "28px" }}>
    SOUNDCLASH TEST
  </h2>   
  <div className="soundclash-heading">
    <div>
      <p className="lounge-eyebrow">COMMUNITY MUSIC BATTLE</p>
      <h2>
        <Swords size={23} />
        Soundclash
      </h2>
      <p>
        Let the lounge decide which track deserves the win.
      </p>
    </div>

    {soundclash?.status === "active" && (
      <div className="soundclash-timer">
        <Clock3 size={18} />
        {Math.floor(soundclashSecondsLeft / 60)
          .toString()
          .padStart(2, "0")}
        :
        {(soundclashSecondsLeft % 60)
          .toString()
          .padStart(2, "0")}
      </div>
    )}
  </div>

  {soundclashLoading ? (
    <p>Loading Soundclash...</p>
  ) : soundclash?.status === "active" ||
    soundclash?.status === "completing" ? (
    <div className="soundclash-battle">
      <div className="soundclash-live-label">
        <span />
        {soundclash.status === "active"
          ? "LIVE BATTLE"
          : "FINALIZING RESULTS"}
      </div>

      <div className="soundclash-candidates">
        {(soundclash.candidateTracks || []).map((track) => {
          const trackId = String(track._id || track.id);
          const votes = soundclashVoteCounts[trackId] || 0;
          const totalVotes = Object.values(
            soundclashVoteCounts
          ).reduce((sum, count) => sum + count, 0);

          const percentage = totalVotes
            ? Math.round((votes / totalVotes) * 100)
            : 0;

          const hasVoted =
            String(mySoundclashVote || "") === trackId;

          return (
            <article
              className="soundclash-track-card"
              key={trackId}
            >
              <div className="soundclash-track-art">
                {track.coverUrl || track.cover || track.artwork ? (
                  <img
                    src={
                      track.coverUrl ||
                      track.cover ||
                      track.artwork
                    }
                    alt={track.title}
                  />
                ) : (
                  <Music2 size={32} />
                )}
              </div>

              <div className="soundclash-track-details">
                <h3>{track.title}</h3>
                <p>{track.artist}</p>

                <div className="soundclash-vote-meta">
                  <strong>{votes} votes</strong>
                  <span>{percentage}%</span>
                </div>

                <div className="soundclash-progress">
                  <span
                    style={{ width: `${percentage}%` }}
                  />
                </div>

                <button
                  type="button"
                  className={`soundclash-vote-button ${
                    hasVoted ? "voted" : ""
                  }`}
                  disabled={
                    soundclash.status !== "active" ||
                    Boolean(mySoundclashVote) ||
                    soundclashActionLoading
                  }
                  onClick={() => handleSoundclashVote(trackId)}
                >
                  <ThumbsUp size={16} />
                  {hasVoted
                    ? "Your Vote"
                    : mySoundclashVote
                    ? "Vote Submitted"
                    : "Vote for this Track"}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      <p className="soundclash-footer">
        {mySoundclashVote
          ? "Your vote is locked. Enjoy the battle!"
          : "Choose your favourite track. You get one vote."}
      </p>
    </div>
  
) : soundclash?.status === "completed" ? (
  <div className="soundclash-result">
    {soundclash.winnerTrack ? (
      <>
        <Trophy size={36} />
        <p className="lounge-eyebrow">SOUNDCLASH WINNER</p>

        <h3>{soundclash.winnerTrack.title}</h3>
        <p>{soundclash.winnerTrack.artist}</p>

        <span>
          {soundclashVoteCounts[
            String(
              soundclash.winnerTrack._id ||
              soundclash.winnerTrack.id
            )
          ] || 0}{" "}
          votes
        </span>
      </>
    ) : (
      <>
        <Swords size={34} />
        <h3>It's a tie!</h3>
        <p>No single track received the highest votes.</p>
      </>
    )}

    {canManageSoundclash && (
      <button
        type="button"
        className="soundclash-start-button"
        onClick={() => {
          setSoundclash(null);
          setSelectedSoundclashTracks([]);
        }}
      >
        <Swords size={17} />
        Start Another Soundclash
      </button>
    )}
  </div>

  ) : (
    <div className="soundclash-create">
      {canManageSoundclash ? (
        <>
          <h3>Create a new Soundclash</h3>
          <p>
            Select 2–4 tracks from the SONARA library below.
          </p>

          <div className="soundclash-selection-info">
            {selectedSoundclashTracks.length} / 4 tracks selected
          </div>

          <label htmlFor="soundclash-duration">
            Battle duration
          </label>

          <select
            id="soundclash-duration"
            value={soundclashDuration}
            onChange={(event) =>
              setSoundclashDuration(Number(event.target.value))
            }
          >
            <option value={30}>30 seconds</option>
            <option value={60}>1 minute</option>
            <option value={120}>2 minutes</option>
            <option value={180}>3 minutes</option>
            <option value={300}>5 minutes</option>
          </select>

          <button
            type="button"
            className="soundclash-start-button"
            disabled={
              selectedSoundclashTracks.length < 2 ||
              soundclashActionLoading
            }
            onClick={handleCreateSoundclash}
          >
            <Swords size={17} />
            {soundclashActionLoading
              ? "Starting..."
              : "Start Soundclash"}
          </button>
        </>
      ) : (
        <p>
          Waiting for the Host or Co-DJ to start the next Soundclash.
        </p>
      )}
    </div>
  )}
</section>
          {/* Available tracks */}
          <section className="lounge-tracks-section">
            <div className="lounge-section-heading">
              <div>
                <p className="lounge-eyebrow">SONARA LIBRARY</p>
                <h2>Available Tracks</h2>
              </div>

              <span>{tracks.length} tracks</span>
            </div>

            {tracks.length === 0 ? (
              <p>No tracks available yet.</p>
            ) : (
              <div className="lounge-track-list">
                {tracks.map((track) => {
                  const trackId = track._id || track.id;

                  return (
                    <article
                      className="lounge-track-card"
                      key={trackId}
                    >
                      <div className="lounge-track-icon">
                        <Music2 size={22} />
                      </div>

                      <div className="lounge-track-info">
                        <h3>{track.title}</h3>
                        <p>{track.artist}</p>
                        <span>
                          {track.bpm
                            ? `${track.bpm} BPM`
                            : "BPM unavailable"}
                          {track.camelotKey
                            ? ` · ${track.camelotKey}`
                            : ""}
                        </span>
                      </div>
            {canManageSoundclash && (          
          <label className="soundclash-select-track">
  <input
    type="checkbox"
    checked={selectedSoundclashTracks.includes(
      String(trackId)
    )}
    onChange={() => toggleSoundclashTrack(trackId)}
    disabled={
      soundclash?.status === "active" ||
        soundclash?.status === "completing" ||
      (
        selectedSoundclashTracks.length >= 4 &&
        !selectedSoundclashTracks.includes(String(trackId))
      )
    }
  />
  <span>Select for Battle</span>
</label>            
            )}
                      <button
                        type="button"
                        disabled={queueActionLoading}
                        onClick={() => handleAddTrack(trackId)}
                      >
                        <Plus size={16} />
                        Add to Queue
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Lounge queue */}
          <section className="lounge-queue-section">
            <div className="lounge-section-heading">
              <div>
                <p className="lounge-eyebrow">UP NEXT</p>
                <h2>Lounge Queue</h2>
              </div>

              <button
                type="button"
                onClick={handleRefreshQueue}
                disabled={queueLoading || queueActionLoading}
              >
                <RefreshCw size={16} />
                Refresh
              </button>
            </div>

            {currentTrack && (
              <div className="lounge-now-playing">
                <span>NOW PLAYING</span>
                <h3>{currentTrack.title}</h3>
                <p>{currentTrack.artist}</p>
              </div>
            )}

            {queueLoading ? (
              <p>Loading queue...</p>
            ) : queue.length === 0 ? (
              <p className="lounge-empty-queue">
                No upcoming tracks. Add a track from the library above.
              </p>
            ) : (
              <div className="lounge-track-list">
                {queue.map((track, index) => {
                  const trackId = track._id || track.id;

                  const hasVoted = myVotedTracks
                    .map(String)
                    .includes(String(trackId));

                  return (
                    <article
                      className="lounge-track-card"
                      key={trackId}
                    >
                      <div className="lounge-queue-position">
                        {index + 1}
                      </div>

                      <div className="lounge-track-info">
                        <h3>{track.title}</h3>
                        <p>{track.artist}</p>
                        <span>
                          {voteCounts[trackId] || 0} votes
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={queueActionLoading}
                        onClick={() => handleVote(trackId)}
                      >
                        <ThumbsUp size={16} />
                        {hasVoted ? "Remove Vote" : "Vote"}
                      </button>

                      <button
                        type="button"
                        disabled={queueActionLoading}
                        onClick={() => handleRemoveTrack(trackId)}
                        title="Remove track from queue"
                      >
                        <Trash2 size={16} />
                        Remove
                      </button>
                    </article>
                  );
                })}
              </div>
            )}

            <div className="lounge-queue-actions">
              <button
                type="button"
                className="lounge-reorder-button"
                disabled={queueActionLoading || queue.length < 2}
                onClick={handleReorderQueue}
              >
                <ListMusic size={17} />
                Reorder by Votes
              </button>

              <button
                type="button"
                className="lounge-reorder-button"
                disabled={queueActionLoading || queue.length === 0}
                onClick={handlePlayNext}
              >
                <Play size={17} />
                Play Next
              </button>
            </div>
          </section>
{/* SONARA AI DJ Assistant */}
<section className="lounge-ai-section">
  <div className="lounge-section-heading">
    <div>
      <p className="lounge-eyebrow">YOUR PERSONAL AI DJ</p>
      <h2>
        <Sparkles
          size={21}
          style={{
            display: "inline",
            verticalAlign: "middle",
            marginRight: 8,
          }}
        />
        SONARA AI Assistant
      </h2>
    </div>

    <span className="lounge-ai-badge">AI POWERED</span>
  </div>

  <p className="lounge-ai-description">
    Ask for music recommendations, mood-based tracks,
    queue suggestions, or information about your current session.
  </p>

  <div className="lounge-ai-messages" aria-live="polite">
    {aiMessages.length === 0 ? (
      <div className="lounge-ai-empty">
        <Sparkles size={30} />
        <h3>Hey DJ! What are we listening to?</h3>
        <p>
          Try asking: "Suggest some chill tracks for tonight."
        </p>
      </div>
    ) : (
      aiMessages.map((item) => (
        <article
          key={item.id}
          className={`lounge-ai-message ${
            item.role === "user"
              ? "lounge-ai-user-message"
              : "lounge-ai-response"
          }`}
        >
          <div className="lounge-ai-message-label">
            {item.role === "user" ? "YOU" : "SONARA AI"}
          </div>

          <p>{item.text}</p>

          {item.sources && (
  <div className="lounge-ai-sources">
    <div className="lounge-ai-context">
      {item.sources.queue?.length || 0} queued ·{" "}
      {item.sources.relevantTracks?.length || 0} library matches
    </div>

    {item.sources.relevantTracks?.length > 0 && (
      <div className="lounge-ai-recommendations">
        <h4>
          <Music2 size={16} />
          Recommended from SONARA Library
        </h4>

        {item.sources.relevantTracks.map((track) => (
          <article
            className="lounge-ai-track-card"
            key={track.id}
          >
            <div className="lounge-track-icon">
              <Music2 size={19} />
            </div>

            <div className="lounge-ai-track-info">
              <strong>{track.title}</strong>
              <span>{track.artist}</span>

              <small>
                {track.bpm
                  ? `${track.bpm} BPM`
                  : "BPM unavailable"}
                {track.camelotKey
                  ? ` · ${track.camelotKey}`
                  : ""}
              </small>
            </div>

            <button
              type="button"
              disabled={queueActionLoading}
              onClick={() => handleAddTrack(track.id)}
            >
              <Plus size={15} />
              Add
            </button>
          </article>
        ))}
      </div>
    )}
  </div>
)}
        </article>
      ))
    )}

    {aiLoading && (
      <div className="lounge-ai-typing">
        <Sparkles size={16} />
        SONARA is thinking... Gemini server is busy, please wait.
      </div>
    )}
  </div>

  {aiError && (
    <p className="lounge-ai-error" role="alert">
      {aiError}
    </p>
  )}
<div className="lounge-ai-quick-prompts">
  <p>TRY ASKING</p>

  <div className="lounge-ai-prompt-list">
    <button
      type="button"
      disabled={aiLoading}
      onClick={() =>
        setAiQuestion("Suggest chill tracks from our library")
      }
    >
      <Headphones size={14} /> Chill music
    </button>

    <button
      type="button"
      disabled={aiLoading}
      onClick={() =>
        setAiQuestion("Create an energetic workout music mix")
      }
    >
      <Sparkles size={14} /> Workout mix
    </button>

    <button
      type="button"
      disabled={aiLoading}
      onClick={() =>
        setAiQuestion("Find tracks with compatible BPM and Camelot keys")
      }
    >
      <Music2 size={14} /> BPM matching
    </button>

    <button
      type="button"
      disabled={aiLoading}
      onClick={() =>
        setAiQuestion("Suggest smooth DJ transitions for our current track")
      }
    >
      <Play size={14} /> DJ transition
    </button>
  </div>
</div>
  <form className="lounge-ai-form" onSubmit={handleAskAI}>
    <textarea
      value={aiQuestion}
      onChange={(event) =>
        setAiQuestion(event.target.value.slice(0, 1000))
      }
      placeholder="Ask SONARA anything about music..."
      rows={2}
      maxLength={1000}
      disabled={aiLoading}
    />

    <button
      type="submit"
      disabled={aiLoading || !aiQuestion.trim()}
    >
      <Sparkles size={17} />
      {aiLoading ? "Thinking..." : "Ask AI"}
    </button>
  </form>
</section>
          {/* Live chat and online participants */}
          <section className="lounge-chat-section">
            <div className="lounge-section-heading">
              <div>
                <p className="lounge-eyebrow">COMMUNITY</p>
                <h2>
                  <MessageCircle
                    size={21}
                    style={{
                      display: "inline",
                      verticalAlign: "middle",
                      marginRight: 8,
                    }}
                  />
                  Lounge Chat
                </h2>
              </div>

           
<div className="lounge-chat-status-group">
  <span
    className={`lounge-connection-status ${
      isSocketConnected ? "is-connected" : "is-disconnected"
    }`}
    role="status"
  >
    <span className="lounge-connection-dot" />
    {isSocketConnected ? "Connected" : "Reconnecting"}
  </span>

  <span className="lounge-online-badge">
    <span className="lounge-online-dot" />
    {onlineParticipants.length} online
  </span>
</div>

            </div>

            <div className="lounge-presence-list">
              <span className="lounge-presence-label">
                LISTENING NOW
              </span>

              {onlineParticipants.length === 0 ? (
                <p className="lounge-chat-muted">
                  Waiting for participants...
                </p>
              ) : (
              <div className="lounge-presence-avatars">
  {onlineParticipants.map((participant) => {
    const participantName =
      participant.username || "Listener";

    const participantId =
      participant.userId ||
      participant._id ||
      participant.id;

    const isCurrentUserHost =
      String(lounge?.hostId?._id || lounge?.hostId) ===
      String(currentUserId);

    return (
      <div
        className="lounge-presence-user"
        key={participantId || participantName}
        title={participantName}
      >
        <span className="lounge-avatar">
          {participantName.charAt(0).toUpperCase()}
        </span>

        <span className="lounge-presence-details">
          <span className="lounge-presence-name">
            {participantName}
          </span>

          <span className="lounge-presence-role">
            {participant.role ||
              (participant.isHost ? "Host" : "Listener")}
          </span>
        </span>

        {isCurrentUserHost &&
          String(participantId) !== String(currentUserId) && (
            <div className="lounge-role-controls">
              <button
                type="button"
                onClick={() =>
                  handleParticipantRoleChange(
                    participantId,
                    participant.role === "Co-DJ"
                      ? "Listener"
                      : "Co-DJ"
                  )
                }
              >
                {participant.role === "Co-DJ"
                  ? "Make Listener"
                  : "Promote to Co-DJ"}
              </button>
            </div>
          )}
      </div>
    );
  })}
</div>
              )}
            </div>

            <div
              className="lounge-chat-messages"
              aria-live="polite"
              aria-label="Lounge chat messages"
            >
              {chatMessages.length === 0 ? (
                <div className="lounge-chat-empty">
                  <span className="lounge-chat-empty-icon">
                    <UsersRound size={24} />
                  </span>

                  <h3>Start the conversation</h3>

                  <p>
                    Say hello, share a track, or talk about the music.
                  </p>
                  
                </div>
              ) : (
  chatMessages.map((chatMessage, index) => {
    const currentDateLabel = getChatDateLabel(
      chatMessage.createdAt
    );

    const previousDateLabel =
      index > 0
        ? getChatDateLabel(chatMessages[index - 1].createdAt)
        : null;

    const showDateSeparator =
      currentDateLabel !== previousDateLabel;

    const senderId =
      chatMessage.senderId ||
      chatMessage.userId ||
      chatMessage.sender?._id ||
      chatMessage.sender?.id ||
      chatMessage.user?._id ||
      chatMessage.user?.id ||
      "";

    const isOwnMessage =
      Boolean(currentUserId) &&
      String(senderId) === String(currentUserId);

    return (
      <Fragment key={chatMessage._id}>
        {showDateSeparator && (
          <div
            className="lounge-chat-date-separator"
            role="separator"
            aria-label={currentDateLabel}
          >
            <span>{currentDateLabel}</span>
          </div>
        )}

        <article
          className={`lounge-chat-message ${
            isOwnMessage ? "is-own" : "is-other"
          }`}
        >
          <span className="lounge-avatar">
            {(chatMessage.senderName || "L")
              .charAt(0)
              .toUpperCase()}
          </span>

          <div className="lounge-chat-message-content">
            <div className="lounge-chat-message-meta">
              <strong>
                {chatMessage.senderName || "Listener"}
              </strong>

              <time dateTime={chatMessage.createdAt || undefined}>
                {getChatTime(chatMessage.createdAt)}
              </time>
            </div>

            <p>{chatMessage.message}</p>
          </div>
        </article>
      </Fragment>
    );
  })
)}
             
          <div ref={chatMessagesEndRef} />
            </div>


<form
  className="lounge-chat-form"
  onSubmit={handleSendChat}
>
  <textarea
    aria-label="Chat message"
    placeholder={
      socket.connected
        ? "Message your lounge..."
        : "Connecting to chat..."
    }
    value={chatDraft}
    onChange={(event) =>
      setChatDraft(event.target.value.slice(0, 1000))
    }
    onKeyDown={(event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();

        if (
          chatDraft.trim() &&
          !chatSending &&
          socket.connected
        ) {
          event.currentTarget.form?.requestSubmit();
        }
      }
    }}
    maxLength={1000}
    rows={1}
    autoComplete="off"
    disabled={!socket.connected || chatSending}
  />

  <button
    type="submit"
    disabled={
      !socket.connected ||
      chatSending ||
      !chatDraft.trim()
    }
  >
    <Send size={16} />
    {chatSending ? "Sending..." : "Send"}
  </button>
</form>


            <p className="lounge-chat-footer">
              Messages are visible to members of this lounge.
            </p>
          </section>
        </>
      )}
    </main>
  );
}
