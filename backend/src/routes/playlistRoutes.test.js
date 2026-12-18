
import { describe, it, expect, vi, afterEach } from "vitest";
import express from "express";
import request from "supertest";

vi.mock("../controllers/playlistController.js", () => {
  const handler = (req, res) => res.status(200).json({ success: true });

  return {
    createPlaylist: vi.fn((req, res) => res.status(201).json({ success: true })),
    getMyPlaylists: vi.fn(handler),
    addTrackToPlaylist: vi.fn(handler),
    removeTrackFromPlaylist: vi.fn(handler),
    deletePlaylist: vi.fn(handler),
    updatePlaylist: vi.fn(handler),
    duplicatePlaylist: vi.fn(handler),
    reorderPlaylistTracks: vi.fn(handler),
    bulkRemovePlaylistTracks: vi.fn(handler),
    getSharedPlaylist: vi.fn(handler),
  };
});

vi.mock("../middleware/authMiddleware.js", () => ({
  protect: vi.fn((req, res, next) => next()),
}));

import router from "./playlistRoutes.js";
import * as controller from "../controllers/playlistController.js";
import { protect } from "../middleware/authMiddleware.js";

const app = express();
app.use(express.json());
app.use("/api/playlists", router);

afterEach(() => vi.clearAllMocks());

describe("Playlist Routes", () => {
  it("GET /public/:shareId should get shared playlist without authentication", async () => {
    const res = await request(app).get("/api/playlists/public/share123");

    expect(res.status).toBe(200);
    expect(controller.getSharedPlaylist).toHaveBeenCalled();
    expect(protect).not.toHaveBeenCalled();
  });

  const routes = [
    ["post", "/", controller.createPlaylist],
    ["get", "/", controller.getMyPlaylists],
    ["patch", "/p1/reorder", controller.reorderPlaylistTracks],
    ["delete", "/p1/tracks/bulk", controller.bulkRemovePlaylistTracks],
    ["post", "/p1/tracks/t1", controller.addTrackToPlaylist],
    ["delete", "/p1/tracks/t1", controller.removeTrackFromPlaylist],
    ["delete", "/p1", controller.deletePlaylist],
    ["patch", "/p1", controller.updatePlaylist],
    ["post", "/p1/duplicate", controller.duplicatePlaylist],
  ];

  it.each(routes)(
    "%s %s should call the correct controller",
    async (method, path, handler) => {
      const res = await request(app)[method](`/api/playlists${path}`)
        .send({});

      expect(res.status).toBe(method === "post" && path === "/" ? 201 : 200);
      expect(handler).toHaveBeenCalled();
      expect(protect).toHaveBeenCalled();
    }
  );
});
