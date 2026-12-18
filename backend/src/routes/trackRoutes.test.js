
import { describe, it, expect, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../controllers/trackController.js", () => {
  const handler = (req, res) => res.status(200).json({ success: true });

  return {
    getTracks: vi.fn(handler),
    getTrackById: vi.fn(handler),
    getAcousticProfile: vi.fn(handler),
    getTrackSentiment: vi.fn(handler),
  };
});

vi.mock("../controllers/segueController.js", () => ({
  getSegueRecommendations: vi.fn((req, res) =>
    res.status(200).json({ success: true })
  ),
}));

vi.mock("../middleware/authMiddleware.js", () => ({
  protect: vi.fn((req, res, next) => next()),
}));

import router from "./trackRoutes.js";
import * as trackController from "../controllers/trackController.js";
import { getSegueRecommendations } from "../controllers/segueController.js";
import { protect } from "../middleware/authMiddleware.js";

const app = express();
app.use(express.json());
app.use("/api/tracks", router);

afterEach(() => vi.clearAllMocks());

describe("Track Routes", () => {
  it("GET / should get all tracks", async () => {
    const res = await request(app).get("/api/tracks");

    expect(res.status).toBe(200);
    expect(trackController.getTracks).toHaveBeenCalled();
    expect(protect).not.toHaveBeenCalled();
  });

  it("GET /:trackId should get track by ID", async () => {
    const res = await request(app).get("/api/tracks/t1");

    expect(res.status).toBe(200);
    expect(trackController.getTrackById).toHaveBeenCalled();
  });

  it("GET /:trackId/acoustic-profile should get acoustic profile", async () => {
    const res = await request(app).get("/api/tracks/t1/acoustic-profile");

    expect(res.status).toBe(200);
    expect(trackController.getAcousticProfile).toHaveBeenCalled();
  });

  it("GET /:trackId/compatible should require authentication", async () => {
    const res = await request(app).get("/api/tracks/t1/compatible");

    expect(res.status).toBe(200);
    expect(getSegueRecommendations).toHaveBeenCalled();
    expect(protect).toHaveBeenCalled();
  });

  it("GET /:trackId/sentiment should get track sentiment", async () => {
    const res = await request(app).get("/api/tracks/t1/sentiment");

    expect(res.status).toBe(200);
    expect(trackController.getTrackSentiment).toHaveBeenCalled();
    expect(protect).not.toHaveBeenCalled();
  });
});
