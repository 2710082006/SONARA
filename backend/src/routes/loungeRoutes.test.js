
import { describe, it, expect, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../controllers/loungeController.js", () => {
  const handler = (req, res) => res.status(200).json({ success: true });

  return {
    createLounge: vi.fn(handler),
    joinLounge: vi.fn(handler),
    getLoungeById: vi.fn(handler),
    getLoungeQueue: vi.fn(handler),
    addTrackToQueue: vi.fn(handler),
    removeTrackFromQueue: vi.fn(handler),
    playNextTrack: vi.fn(handler),
    endLounge: vi.fn(handler),
    voteForTrack: vi.fn(handler),
    removeVote: vi.fn(handler),
    getQueueVotes: vi.fn(handler),
    reorderQueueByVotes: vi.fn(handler),
    getLoungeMessages: vi.fn(handler),
    updateParticipantRole: vi.fn(handler),
  };
});

vi.mock("../controllers/soundclashController.js", () => {
  const handler = (req, res) => res.status(200).json({ success: true });

  return {
    createSoundclash: vi.fn(handler),
    getSoundclash: vi.fn(handler),
    voteSoundclash: vi.fn(handler),
  };
});

vi.mock("../controllers/aiAssistantController.js", () => ({
  askLoungeAssistant: vi.fn((req, res) =>
    res.status(200).json({ success: true })
  ),
}));

vi.mock("../middleware/authMiddleware.js", () => ({
  protect: vi.fn((req, res, next) => next()),
}));

import router from "./loungeRoutes.js";
import * as loungeController from "../controllers/loungeController.js";
import * as soundclashController from "../controllers/soundclashController.js";
import { askLoungeAssistant } from "../controllers/aiAssistantController.js";
import { protect } from "../middleware/authMiddleware.js";

const app = express();
app.use(express.json());
app.use("/api/lounges", router);

afterEach(() => vi.clearAllMocks());

describe("Lounge Routes", () => {
  const routes = [
    ["post", "/", loungeController.createLounge],
    ["post", "/join", loungeController.joinLounge],
    ["patch", "/l1/participants/p1/role", loungeController.updateParticipantRole],
    ["get", "/l1/queue", loungeController.getLoungeQueue],
    ["post", "/l1/queue", loungeController.addTrackToQueue],
    ["delete", "/l1/queue/t1", loungeController.removeTrackFromQueue],
    ["post", "/l1/play-next", loungeController.playNextTrack],
    ["post", "/l1/end", loungeController.endLounge],
    ["get", "/l1", loungeController.getLoungeById],
    ["post", "/l1/votes", loungeController.voteForTrack],
    ["delete", "/l1/votes/t1", loungeController.removeVote],
    ["get", "/l1/votes", loungeController.getQueueVotes],
    ["post", "/l1/soundclash", soundclashController.createSoundclash],
    ["get", "/l1/soundclash", soundclashController.getSoundclash],
    ["post", "/l1/soundclash/s1/votes", soundclashController.voteSoundclash],
    ["post", "/l1/reorder-by-votes", loungeController.reorderQueueByVotes],
    ["get", "/l1/messages", loungeController.getLoungeMessages],
    ["post", "/l1/ai-assistant", askLoungeAssistant],
  ];

  it.each(routes)(
    "%s %s should call the correct controller",
    async (method, path, controller) => {
      const res = await request(app)[method](`/api/lounges${path}`)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(controller).toHaveBeenCalled();
      expect(protect).toHaveBeenCalled();
    }
  );
});
