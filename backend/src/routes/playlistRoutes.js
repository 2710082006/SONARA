
import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  createPlaylist,
  getMyPlaylists,
  addTrackToPlaylist,
  removeTrackFromPlaylist,
  deletePlaylist,
    updatePlaylist,
    duplicatePlaylist,
    reorderPlaylistTracks,
bulkRemovePlaylistTracks,
getSharedPlaylist,
} from "../controllers/playlistController.js";

const router = express.Router();
router.get("/public/:shareId", getSharedPlaylist);

router.use(protect);

router.route("/")
  .post(createPlaylist)
  .get(getMyPlaylists);
router.patch("/:playlistId/reorder", reorderPlaylistTracks);
router.delete("/:playlistId/tracks/bulk", bulkRemovePlaylistTracks);
router.post("/:playlistId/tracks/:trackId", addTrackToPlaylist);
router.delete("/:playlistId/tracks/:trackId", removeTrackFromPlaylist);
router.delete("/:playlistId", deletePlaylist);
router.patch("/:playlistId", updatePlaylist);
router.post("/:playlistId/duplicate", duplicatePlaylist);
export default router;
