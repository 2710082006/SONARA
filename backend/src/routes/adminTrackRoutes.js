
import express from "express";

import {
  getAdminTracks,
  createTrack,
  updateTrack,
  deleteTrack,
} from "../controllers/adminTrackController.js";

import {
  protect,
  authorizeRoles,
} from "../middleware/authMiddleware.js";

import {
  uploadTrackFiles,
} from "../middleware/uploadMiddleware.js";

const router = express.Router();

router.use(protect, authorizeRoles("Admin"));

router.get("/", getAdminTracks);

router.post(
  "/",
  uploadTrackFiles,
  createTrack
);

router.put(
  "/:trackId",
  uploadTrackFiles,
  updateTrack
);

router.delete(
  "/:trackId",
  deleteTrack
);

export default router;
