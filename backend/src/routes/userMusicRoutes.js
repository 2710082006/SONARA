
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  getRecentlyPlayed,
  recordRecentlyPlayed,
  getTrackFeedback,
  setTrackFeedback,
  deleteTrackFeedback,
} from "../controllers/userMusicController.js";

const router = express.Router();

router.use(protect);

router.get("/recently-played", getRecentlyPlayed);
router.post("/recently-played/:trackId", recordRecentlyPlayed);

router.get("/feedback", getTrackFeedback);
router.put("/feedback/:trackId", setTrackFeedback);
router.delete("/feedback/:trackId", deleteTrackFeedback);

export default router;
