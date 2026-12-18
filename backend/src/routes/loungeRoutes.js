
import express from "express";

import {
  createLounge,
  joinLounge,
  getLoungeById,
  getLoungeQueue,
  addTrackToQueue,
  removeTrackFromQueue,
  playNextTrack,
  endLounge,
  voteForTrack,
removeVote,
getQueueVotes,
reorderQueueByVotes,
 getLoungeMessages,
   updateParticipantRole,
} from "../controllers/loungeController.js";
import { protect } from "../middleware/authMiddleware.js";
import {
  createSoundclash,
  getSoundclash,
  voteSoundclash,
} from "../controllers/soundclashController.js";
import {
  askLoungeAssistant,
} from "../controllers/aiAssistantController.js";
const router = express.Router();

// Create a lounge
router.post("/", protect, createLounge);

// Join using invite code
router.post("/join", protect, joinLounge);

router.patch(
  "/:loungeId/participants/:participantId/role",
  protect,
  updateParticipantRole
);
// More specific routes before /:loungeId
router.get("/:loungeId/queue", protect, getLoungeQueue);
router.post("/:loungeId/queue", protect, addTrackToQueue);

router.delete(
  "/:loungeId/queue/:trackId",
  protect,
  removeTrackFromQueue
);

router.post("/:loungeId/play-next", protect, playNextTrack);
router.post("/:loungeId/end", protect, endLounge);

// Get lounge details
router.get("/:loungeId", protect, getLoungeById);
router.post("/:loungeId/votes", protect, voteForTrack);

router.delete(
  "/:loungeId/votes/:trackId",
  protect,
  removeVote
);

router.get("/:loungeId/votes", protect, getQueueVotes);
// Soundclash APIs
router.post(
  "/:loungeId/soundclash",
  protect,
  createSoundclash
);

router.get(
  "/:loungeId/soundclash",
  protect,
  getSoundclash
);

router.post(
  "/:loungeId/soundclash/:soundclashId/votes",
  protect,
  voteSoundclash
);
router.post(
  "/:loungeId/reorder-by-votes",
  protect,
  reorderQueueByVotes
);

router.get("/:loungeId/messages", protect, getLoungeMessages);
router.post(
  "/:loungeId/ai-assistant",
  protect,
  askLoungeAssistant
);
export default router;
