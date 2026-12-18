
import { describe, it, expect, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../controllers/adminTrackController.js", () => ({
  getAdminTracks: vi.fn((req, res) => res.status(200).json({ success: true })),
  createTrack: vi.fn((req, res) => res.status(201).json({ success: true })),
  updateTrack: vi.fn((req, res) => res.status(200).json({ success: true })),
  deleteTrack: vi.fn((req, res) => res.status(200).json({ success: true })),
}));

vi.mock("../middleware/authMiddleware.js", () => ({
  protect: vi.fn((req, res, next) => next()),
  authorizeRoles: vi.fn(() => (req, res, next) => next()),
}));

vi.mock("../middleware/uploadMiddleware.js", () => ({
  uploadTrackFiles: vi.fn((req, res, next) => next()),
}));

import router from "./adminTrackRoutes.js";
import {
  getAdminTracks,
  createTrack,
  updateTrack,
  deleteTrack,
} from "../controllers/adminTrackController.js";
import { protect, authorizeRoles } from "../middleware/authMiddleware.js";
import { uploadTrackFiles } from "../middleware/uploadMiddleware.js";

const app = express();
app.use(express.json());
app.use("/api/admin/tracks", router);

afterEach(() => vi.clearAllMocks());

describe("Admin Track Routes", () => {
  it("should protect all admin routes", async () => {
    await request(app).get("/api/admin/tracks");

    expect(protect).toHaveBeenCalled();
    expect(authorizeRoles).toHaveBeenCalledWith("Admin");
  });

  it("GET / should get admin tracks", async () => {
    const res = await request(app).get("/api/admin/tracks");

    expect(res.status).toBe(200);
    expect(getAdminTracks).toHaveBeenCalled();
  });

  it("POST / should create track", async () => {
    const res = await request(app)
      .post("/api/admin/tracks")
      .send({ title: "Test Track" });

    expect(res.status).toBe(201);
    expect(uploadTrackFiles).toHaveBeenCalled();
    expect(createTrack).toHaveBeenCalled();
  });

  it("PUT /:trackId should update track", async () => {
    const res = await request(app)
      .put("/api/admin/tracks/track123")
      .send({ title: "Updated Track" });

    expect(res.status).toBe(200);
    expect(uploadTrackFiles).toHaveBeenCalled();
    expect(updateTrack).toHaveBeenCalled();
  });

  it("DELETE /:trackId should delete track", async () => {
    const res = await request(app).delete("/api/admin/tracks/track123");

    expect(res.status).toBe(200);
    expect(deleteTrack).toHaveBeenCalled();
  });
});
