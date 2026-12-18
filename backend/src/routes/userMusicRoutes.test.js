
import { describe, it, expect, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../controllers/userMusicController.js", () => {
  const handler = (req, res) => res.status(200).json({ success: true });

  return {
    getRecentlyPlayed: vi.fn(handler),
    recordRecentlyPlayed: vi.fn(handler),
    getTrackFeedback: vi.fn(handler),
    setTrackFeedback: vi.fn(handler),
    deleteTrackFeedback: vi.fn(handler),
  };
});

vi.mock("../middleware/authMiddleware.js", () => ({
  protect: vi.fn((req, res, next) => next()),
}));

import router from "./userMusicRoutes.js";
import * as controller from "../controllers/userMusicController.js";
import { protect } from "../middleware/authMiddleware.js";

const app = express();
app.use(express.json());
app.use("/api/user/music", router);

afterEach(() => vi.clearAllMocks());

describe("User Music Routes", () => {
  const routes = [
    ["get", "/recently-played", controller.getRecentlyPlayed],
    ["post", "/recently-played/t1", controller.recordRecentlyPlayed],
    ["get", "/feedback", controller.getTrackFeedback],
    ["put", "/feedback/t1", controller.setTrackFeedback],
    ["delete", "/feedback/t1", controller.deleteTrackFeedback],
  ];

  it.each(routes)(
    "%s %s should call the correct controller",
    async (method, path, handler) => {
      const res = await request(app)[method](`/api/user/music${path}`)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(handler).toHaveBeenCalled();
      expect(protect).toHaveBeenCalled();
    }
  );
});
