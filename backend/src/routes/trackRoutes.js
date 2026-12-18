
import express from "express";
import {
  getTracks,
  getTrackById,
    getAcousticProfile,
    getTrackSentiment,
} from "../controllers/trackController.js";
import { getSegueRecommendations } from "../controllers/segueController.js";
import { protect } from "../middleware/authMiddleware.js";
const router = express.Router();

router.get("/", getTracks);
router.get("/:trackId", getTrackById);
router.get("/:trackId/acoustic-profile", getAcousticProfile);
router.get("/:trackId/compatible", protect, getSegueRecommendations);
router.get("/:trackId/sentiment", getTrackSentiment);
export default router;
