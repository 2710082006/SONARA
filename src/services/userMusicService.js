
import api from "./api";

export async function getRecentlyPlayed() {
  const response = await api.get("/user-music/recently-played");
  return response.data.recentlyPlayed;
}

export async function recordRecentlyPlayed(trackId) {
  const response = await api.post(
    `/user-music/recently-played/${trackId}`
  );
  return response.data;
}

export async function getTrackFeedback() {
  const response = await api.get("/user-music/feedback");
  return response.data.feedback;
}

export async function setTrackFeedback(trackId, rating) {
  const response = await api.put(
    `/user-music/feedback/${trackId}`,
    { rating }
  );
  return response.data;
}

export async function deleteTrackFeedback(trackId) {
  const response = await api.delete(
    `/user-music/feedback/${trackId}`
  );
  return response.data;
}
