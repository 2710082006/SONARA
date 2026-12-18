
import api from "./api";

const adminTrackService = {
  async getTracks() {
    const response = await api.get("/admin/tracks");
    return response.data;
  },

  async createTrack(formData) {
    const response = await api.post("/admin/tracks", formData);
    return response.data;
  },

  async updateTrack(trackId, formData) {
    const response = await api.put(
      `/admin/tracks/${trackId}`,
      formData
    );
    return response.data;
  },

  async deleteTrack(trackId) {
    const response = await api.delete(
      `/admin/tracks/${trackId}`
    );
    return response.data;
  },
};

export default adminTrackService;
