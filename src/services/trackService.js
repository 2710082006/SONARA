
import api from "./api";

// Get all available tracks
export const getTracks = async () => {
  const response = await api.get("/tracks");
  return response.data;
};

// Get one track's acoustic profile
export const getAcousticProfile = async (trackId) => {
  const response = await api.get(
    `/tracks/${trackId}/acoustic-profile`
  );

  return response.data;
};

// Get BPM + Camelot compatible DJ tracks
export const getSegueRecommendations = async (trackId) => {
  if (!trackId) {
    throw new Error("A track ID is required.");
  }

  const response = await api.get(
    `/tracks/${trackId}/compatible`
  );

  return response.data;
};
// Get AI-generated metadata-based mood profile
export const getTrackSentiment = async (trackId) => {
  if (!trackId) {
    throw new Error("A track ID is required.");
  }

  const response = await api.get(
    `/tracks/${trackId}/sentiment`
  );

  return response.data;
};