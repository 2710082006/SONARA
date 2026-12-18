
import api from "./api";

export async function getPlaylists() {
  const response = await api.get("/playlists");
  return response.data.playlists;
}

export async function createPlaylist({ name, description = "" }) {
  const response = await api.post("/playlists", {
    name,
    description,
  });

  return response.data.playlist;
}

export async function getAvailableTracks() {
  const response = await api.get("/tracks");
  const data = response.data;

  return Array.isArray(data) ? data : data.tracks || [];
}
export async function addTrackToPlaylist(playlistId, trackId) {
  const response = await api.post(
    `/playlists/${playlistId}/tracks/${trackId}`
  );

  return response.data.playlist;
}

export async function removeTrackFromPlaylist(playlistId, trackId) {
  const response = await api.delete(
    `/playlists/${playlistId}/tracks/${trackId}`
  );

  return response.data.playlist;
}



export async function deletePlaylist(playlistId) {
  const response = await api.delete(`/playlists/${playlistId}`);
  return response.data;
}
export async function updatePlaylist(playlistId, updates) {
  const response = await api.patch(
    `/playlists/${playlistId}`,
    updates
  );

  return response.data.playlist;
}
export async function duplicatePlaylist(playlistId) {
  const response = await api.post(
    `/playlists/${playlistId}/duplicate`
  );

  return response.data.playlist;
}
export async function reorderPlaylistTracks(playlistId, trackIds) {
  const response = await api.patch(
    `/playlists/${playlistId}/reorder`,
    { trackIds }
  );

  return response.data.playlist;
}

export async function bulkRemovePlaylistTracks(playlistId, trackIds) {
  const response = await api.delete(
    `/playlists/${playlistId}/tracks/bulk`,
    { data: { trackIds } }
  );

  return response.data.playlist;
}

export async function getSharedPlaylist(shareId) {
  const response = await api.get(`/playlists/public/${shareId}`);
  return response.data.playlist;
}