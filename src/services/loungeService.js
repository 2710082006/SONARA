
import api from "./api";


// Create a new lounge
export const createLounge = async (name) => {
  const response = await api.post("/lounges", { name });
  return response.data;
};

// Join an existing lounge using its invite code
export const joinLounge = async (inviteCode) => {
  const response = await api.post("/lounges/join", {
    inviteCode,
  });
  return response.data;
};

// Get lounge details
export const getLounge = async (loungeId) => {
  const response = await api.get(`/lounges/${loungeId}`);
  return response.data;
};

// Get the lounge queue
export const getLoungeQueue = async (loungeId) => {
  const response = await api.get(
    `/lounges/${loungeId}/queue`
  );
  return response.data;
};

// Add a track to the queue
export const addTrackToQueue = async (loungeId, trackId) => {
  const response = await api.post(
    `/lounges/${loungeId}/queue`,
    { trackId }
  );
  return response.data;
};

// Remove a track from the queue
export const removeTrackFromQueue = async (loungeId, trackId) => {
  const response = await api.delete(
    `/lounges/${loungeId}/queue/${trackId}`
  );
  return response.data;
};

// Play the next track (host only)
export const playNextTrack = async (loungeId) => {
  const response = await api.post(
    `/lounges/${loungeId}/play-next`
  );
  return response.data;
};

// Vote for a queued track
export const voteForTrack = async (loungeId, trackId) => {
  const response = await api.post(
    `/lounges/${loungeId}/votes`,
    { trackId }
  );
  return response.data;
};

// Remove your vote
export const removeVote = async (loungeId, trackId) => {
  const response = await api.delete(
    `/lounges/${loungeId}/votes/${trackId}`
  );
  return response.data;
};

// Get vote counts
export const getQueueVotes = async (loungeId) => {
  const response = await api.get(
    `/lounges/${loungeId}/votes`
  );
  return response.data;
};

// Reorder the queue based on votes (host/Co-DJ)
export const reorderQueueByVotes = async (loungeId) => {
  const response = await api.post(
    `/lounges/${loungeId}/reorder-by-votes`
  );
  return response.data;
};

// End a lounge (host only)
export const endLounge = async (loungeId) => {
  const response = await api.post(
    `/lounges/${loungeId}/end`
  );
  return response.data;
};
export const getTracks = async () => {
  const response = await api.get("/tracks");
  return response.data;
};
// Update a participant's role (Host only)
export const updateParticipantRole = async (
  loungeId,
  participantId,
  role
) => {
  const response = await api.patch(
    `/lounges/${loungeId}/participants/${participantId}/role`,
    { role }
  );

  return response.data;
};
// SOUNDCLASH APIs

export const createSoundclash = async (
  loungeId,
  candidateTracks,
  durationSeconds = 60
) => {
  const response = await api.post(
    `/lounges/${loungeId}/soundclash`,
    {
      candidateTracks,
      durationSeconds,
    }
  );

  return response.data;
};

export const getSoundclash = async (loungeId) => {
  const response = await api.get(
    `/lounges/${loungeId}/soundclash`
  );

  return response.data;
};

export const voteSoundclash = async (
  loungeId,
  soundclashId,
  trackId
) => {
  const response = await api.post(
    `/lounges/${loungeId}/soundclash/${soundclashId}/votes`,
    { trackId }
  );

  return response.data;
};