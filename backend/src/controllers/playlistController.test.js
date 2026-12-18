
import { describe, it, expect, vi, beforeEach } from "vitest";
import mongoose from "mongoose";

vi.mock("../models/Playlist.js", () => ({
  default: {
    create: vi.fn(),
    find: vi.fn(),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    findOneAndDelete: vi.fn(),
  },
}));

vi.mock("../models/Track.js", () => ({
  default: {
    findById: vi.fn(),
  },
}));

import Playlist from "../models/Playlist.js";
import Track from "../models/Track.js";

import {
  createPlaylist,
  getMyPlaylists,
  addTrackToPlaylist,
  removeTrackFromPlaylist,
  updatePlaylist,
  deletePlaylist,
  duplicatePlaylist,
  reorderPlaylistTracks,
  bulkRemovePlaylistTracks,
  getSharedPlaylist,
} from "./playlistController.js";

const OWNER = "111111111111111111111111";
const OTHER_USER = "222222222222222222222222";
const PLAYLIST_ID = "aaaaaaaaaaaaaaaaaaaaaaaa";
const TRACK_A = "bbbbbbbbbbbbbbbbbbbbbbbb";
const TRACK_B = "cccccccccccccccccccccccc";
const TRACK_C = "dddddddddddddddddddddddd";

const objectId = (id) => new mongoose.Types.ObjectId(id);

function createRequest({
  userId = OWNER,
  playlistId = PLAYLIST_ID,
  trackId = TRACK_A,
  shareId = "share123",
  body = {},
} = {}) {
  return {
    user: userId ? { id: userId } : {},
    params: { playlistId, trackId, shareId },
    body,
  };
}

function createResponse() {
  return {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
}

function createPlaylistDocument({
  tracks = [],
  name = "My Playlist",
  description = "Description",
} = {}) {
  return {
    _id: objectId(PLAYLIST_ID),
    name,
    description,
    coverImage: "",
    tracks: [...tracks],
    save: vi.fn().mockResolvedValue(true),
    populate: vi.fn().mockResolvedValue(undefined),
  };
}

function mockPopulateQuery(value) {
  return {
    populate: vi.fn().mockResolvedValue(value),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("Playlist Controller", () => {
  describe("createPlaylist", () => {
    it("creates a playlist successfully", async () => {
      const playlist = { name: "Road Trip" };
      Playlist.create.mockResolvedValue(playlist);

      const req = createRequest({
        body: {
          name: "  Road Trip  ",
          description: "  Travel songs  ",
        },
      });
      const res = createResponse();

      await createPlaylist(req, res);

      expect(Playlist.create).toHaveBeenCalledWith({
        name: "Road Trip",
        description: "Travel songs",
        owner: OWNER,
        tracks: [],
      });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({
          success: true,
          playlist,
        })
      );
    });

    it("rejects a missing user", async () => {
      const req = createRequest({ userId: null });
      const res = createResponse();

      await createPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(Playlist.create).not.toHaveBeenCalled();
    });

    it("rejects an invalid owner ID", async () => {
      const req = createRequest({ userId: "invalid" });
      const res = createResponse();

      await createPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("rejects an empty playlist name", async () => {
      const req = createRequest({
        body: { name: "   " },
      });
      const res = createResponse();

      await createPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Playlist.create).not.toHaveBeenCalled();
    });

    it("rejects a non-string playlist name", async () => {
      const req = createRequest({
        body: { name: 123 },
      });
      const res = createResponse();

      await createPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("handles Mongoose validation errors", async () => {
      Playlist.create.mockRejectedValue({
        name: "ValidationError",
        message: "Invalid playlist",
      });

      const req = createRequest({
        body: { name: "Test" },
      });
      const res = createResponse();

      await createPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("handles database errors", async () => {
      Playlist.create.mockRejectedValue(new Error("Database error"));

      const req = createRequest({
        body: { name: "Test" },
      });
      const res = createResponse();

      await createPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("getMyPlaylists", () => {
    it("returns the user's playlists", async () => {
      const playlists = [{ name: "Favorites" }, { name: "Chill" }];

      Playlist.find.mockReturnValue({
        populate: vi.fn().mockReturnValue({
          sort: vi.fn().mockResolvedValue(playlists),
        }),
      });

      const req = createRequest();
      const res = createResponse();

      await getMyPlaylists(req, res);

      expect(Playlist.find).toHaveBeenCalledWith({ owner: OWNER });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        count: 2,
        playlists,
      });
    });

    it("rejects an unauthenticated user", async () => {
      const req = createRequest({ userId: null });
      const res = createResponse();

      await getMyPlaylists(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(Playlist.find).not.toHaveBeenCalled();
    });

    it("handles database errors", async () => {
      Playlist.find.mockImplementation(() => {
        throw new Error("Database error");
      });

      const req = createRequest();
      const res = createResponse();

      await getMyPlaylists(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("addTrackToPlaylist", () => {
    it("adds a track successfully", async () => {
      const track = { _id: objectId(TRACK_A) };
      const playlist = createPlaylistDocument();

      Playlist.findOne.mockResolvedValue(playlist);
      Track.findById.mockResolvedValue(track);

      const req = createRequest();
      const res = createResponse();

      await addTrackToPlaylist(req, res);

      expect(playlist.tracks).toContain(track._id);
      expect(playlist.save).toHaveBeenCalledOnce();
      expect(playlist.populate).toHaveBeenCalledWith("tracks");
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("rejects an invalid playlist ID", async () => {
      const req = createRequest({ playlistId: "invalid" });
      const res = createResponse();

      await addTrackToPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects an invalid track ID", async () => {
      const req = createRequest({ trackId: "invalid" });
      const res = createResponse();

      await addTrackToPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects an unauthenticated user", async () => {
      const req = createRequest({ userId: null });
      const res = createResponse();

      await addTrackToPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("returns 404 when the playlist does not exist or is not owned", async () => {
      Playlist.findOne.mockResolvedValue(null);

      const req = createRequest();
      const res = createResponse();

      await addTrackToPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(Track.findById).not.toHaveBeenCalled();
    });

    it("returns 404 when the track does not exist", async () => {
      Playlist.findOne.mockResolvedValue(createPlaylistDocument());
      Track.findById.mockResolvedValue(null);

      const req = createRequest();
      const res = createResponse();

      await addTrackToPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("rejects a track that is already in the playlist", async () => {
      const playlist = createPlaylistDocument({
        tracks: [objectId(TRACK_A)],
      });

      Playlist.findOne.mockResolvedValue(playlist);
      Track.findById.mockResolvedValue({
        _id: objectId(TRACK_A),
      });

      const req = createRequest();
      const res = createResponse();

      await addTrackToPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(409);
      expect(playlist.save).not.toHaveBeenCalled();
    });

    it("handles database errors", async () => {
      Playlist.findOne.mockRejectedValue(new Error("Database error"));

      const req = createRequest();
      const res = createResponse();

      await addTrackToPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("removeTrackFromPlaylist", () => {
    it("removes a track successfully", async () => {
      const playlist = createPlaylistDocument({
        tracks: [objectId(TRACK_A), objectId(TRACK_B)],
      });

      Playlist.findOne.mockResolvedValue(playlist);

      const req = createRequest();
      const res = createResponse();

      await removeTrackFromPlaylist(req, res);

      expect(playlist.tracks.map(String)).toEqual([TRACK_B]);
      expect(playlist.save).toHaveBeenCalledOnce();
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("returns 404 when the playlist is missing", async () => {
      Playlist.findOne.mockResolvedValue(null);

      const req = createRequest();
      const res = createResponse();

      await removeTrackFromPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("returns 404 when the track is not in the playlist", async () => {
      const playlist = createPlaylistDocument({
        tracks: [objectId(TRACK_B)],
      });

      Playlist.findOne.mockResolvedValue(playlist);

      const req = createRequest();
      const res = createResponse();

      await removeTrackFromPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(playlist.save).not.toHaveBeenCalled();
    });

    it("rejects invalid IDs", async () => {
      const req = createRequest({ trackId: "bad-id" });
      const res = createResponse();

      await removeTrackFromPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("handles database errors", async () => {
      Playlist.findOne.mockRejectedValue(new Error("Database error"));

      const req = createRequest();
      const res = createResponse();

      await removeTrackFromPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("updatePlaylist", () => {
    it("updates playlist name and description", async () => {
      const playlist = { name: "Updated" };

      Playlist.findOneAndUpdate.mockReturnValue(
        mockPopulateQuery(playlist)
      );

      const req = createRequest({
        body: {
          name: "  Updated  ",
          description: "  New description  ",
        },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(Playlist.findOneAndUpdate).toHaveBeenCalledWith(
        { _id: PLAYLIST_ID, owner: OWNER },
        {
          $set: {
            name: "Updated",
            description: "New description",
          },
        },
        { new: true, runValidators: true }
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("updates cover image", async () => {
      Playlist.findOneAndUpdate.mockReturnValue(
        mockPopulateQuery({ coverImage: "image.jpg" })
      );

      const req = createRequest({
        body: { coverImage: " image.jpg " },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(Playlist.findOneAndUpdate).toHaveBeenCalledWith(
        expect.any(Object),
        { $set: { coverImage: "image.jpg" } },
        expect.any(Object)
      );
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("rejects an empty playlist name", async () => {
      const req = createRequest({
        body: { name: "   " },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(Playlist.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it("rejects invalid visibility", async () => {
      const req = createRequest({
        body: { visibility: "friends" },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("makes a playlist public and generates a share ID", async () => {
      Playlist.findOne.mockResolvedValue({
        shareId: null,
      });

      Playlist.findOneAndUpdate.mockReturnValue(
        mockPopulateQuery({ visibility: "public" })
      );

      const req = createRequest({
        body: { visibility: "public" },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      const updates = Playlist.findOneAndUpdate.mock.calls[0][1].$set;

      expect(updates.visibility).toBe("public");
      expect(updates.shareId).toMatch(/^[a-f0-9]{32}$/);
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("preserves an existing share ID when making a playlist public", async () => {
      Playlist.findOne.mockResolvedValue({
        shareId: "existing-share",
      });

      Playlist.findOneAndUpdate.mockReturnValue(
        mockPopulateQuery({ visibility: "public" })
      );

      const req = createRequest({
        body: { visibility: "public" },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(
        Playlist.findOneAndUpdate.mock.calls[0][1].$set.shareId
      ).toBe("existing-share");
    });

    it("returns 404 when making a missing playlist public", async () => {
      Playlist.findOne.mockResolvedValue(null);

      const req = createRequest({
        body: { visibility: "public" },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
      expect(Playlist.findOneAndUpdate).not.toHaveBeenCalled();
    });

    it("makes a playlist private and clears its share ID", async () => {
      Playlist.findOneAndUpdate.mockReturnValue(
        mockPopulateQuery({ visibility: "private" })
      );

      const req = createRequest({
        body: { visibility: "private" },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(
        Playlist.findOneAndUpdate.mock.calls[0][1].$set
      ).toHaveProperty("shareId", undefined);

      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("rejects requests with no valid updates", async () => {
      const req = createRequest({ body: {} });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when the playlist does not exist", async () => {
      Playlist.findOneAndUpdate.mockReturnValue(
        mockPopulateQuery(null)
      );

      const req = createRequest({
        body: { name: "Updated" },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("handles database errors", async () => {
      Playlist.findOneAndUpdate.mockRejectedValue(
        new Error("Database error")
      );

      const req = createRequest({
        body: { name: "Updated" },
      });
      const res = createResponse();

      await updatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("deletePlaylist", () => {
    it("deletes a playlist successfully", async () => {
      Playlist.findOneAndDelete.mockResolvedValue({ _id: PLAYLIST_ID });

      const req = createRequest();
      const res = createResponse();

      await deletePlaylist(req, res);

      expect(Playlist.findOneAndDelete).toHaveBeenCalledWith({
        _id: PLAYLIST_ID,
        owner: OWNER,
      });
      expect(res.status).toHaveBeenCalledWith(200);
    });

    it("rejects a missing user", async () => {
      const req = createRequest({ userId: null });
      const res = createResponse();

      await deletePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("rejects an invalid playlist ID", async () => {
      const req = createRequest({ playlistId: "invalid" });
      const res = createResponse();

      await deletePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when the playlist does not exist", async () => {
      Playlist.findOneAndDelete.mockResolvedValue(null);

      const req = createRequest();
      const res = createResponse();

      await deletePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("handles database errors", async () => {
      Playlist.findOneAndDelete.mockRejectedValue(
        new Error("Database error")
      );

      const req = createRequest();
      const res = createResponse();

      await deletePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("duplicatePlaylist", () => {
    it("duplicates a playlist successfully", async () => {
      const original = {
        name: "Favorites",
        description: "My songs",
        coverImage: "cover.jpg",
        tracks: [objectId(TRACK_A)],
      };
const duplicate = {
  name: "Favorites (Copy)",
  populate: vi.fn().mockResolvedValue(undefined),
};

      Playlist.findOne.mockResolvedValue(original);
      Playlist.create.mockResolvedValue(duplicate);

      const req = createRequest();
      const res = createResponse();

      await duplicatePlaylist(req, res);

      expect(Playlist.create).toHaveBeenCalledWith({
        name: "Favorites (Copy)",
        description: "My songs",
        coverImage: "cover.jpg",
        owner: OWNER,
        tracks: original.tracks,
      });
      expect(res.status).toHaveBeenCalledWith(201);
    });

    it("rejects an unauthenticated user", async () => {
      const req = createRequest({ userId: null });
      const res = createResponse();

      await duplicatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(401);
    });

    it("rejects an invalid playlist ID", async () => {
      const req = createRequest({ playlistId: "invalid" });
      const res = createResponse();

      await duplicatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when the original playlist is missing", async () => {
      Playlist.findOne.mockResolvedValue(null);

      const req = createRequest();
      const res = createResponse();

      await duplicatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("handles database errors", async () => {
      Playlist.findOne.mockRejectedValue(new Error("Database error"));

      const req = createRequest();
      const res = createResponse();

      await duplicatePlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("reorderPlaylistTracks", () => {
    it("reorders tracks successfully", async () => {
      const playlist = createPlaylistDocument({
        tracks: [objectId(TRACK_A), objectId(TRACK_B)],
      });

      Playlist.findOne.mockResolvedValue(playlist);

      const req = createRequest({
        body: { trackIds: [TRACK_B, TRACK_A] },
      });
      const res = createResponse();

      await reorderPlaylistTracks(req, res);

      expect(playlist.tracks).toEqual([TRACK_B, TRACK_A]);
      expect(playlist.save).toHaveBeenCalledOnce();
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true })
      );
    });

    it("rejects invalid owner or playlist IDs", async () => {
      const req = createRequest({
        userId: null,
        body: { trackIds: [] },
      });
      const res = createResponse();

      await reorderPlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects a non-array track list", async () => {
      const req = createRequest({
        body: { trackIds: "invalid" },
      });
      const res = createResponse();

      await reorderPlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects invalid track IDs", async () => {
      const req = createRequest({
        body: { trackIds: ["invalid"] },
      });
      const res = createResponse();

      await reorderPlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects duplicate track IDs", async () => {
      const req = createRequest({
        body: { trackIds: [TRACK_A, TRACK_A] },
      });
      const res = createResponse();

      await reorderPlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when the playlist is missing", async () => {
      Playlist.findOne.mockResolvedValue(null);

      const req = createRequest({
        body: { trackIds: [TRACK_A] },
      });
      const res = createResponse();

      await reorderPlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("rejects a track list that does not match the playlist", async () => {
      const playlist = createPlaylistDocument({
        tracks: [objectId(TRACK_A), objectId(TRACK_B)],
      });

      Playlist.findOne.mockResolvedValue(playlist);

      const req = createRequest({
        body: { trackIds: [TRACK_A, TRACK_C] },
      });
      const res = createResponse();

      await reorderPlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
      expect(playlist.save).not.toHaveBeenCalled();
    });

    it("handles database errors", async () => {
      Playlist.findOne.mockRejectedValue(new Error("Database error"));

      const req = createRequest({
        body: { trackIds: [TRACK_A] },
      });
      const res = createResponse();

      await reorderPlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("bulkRemovePlaylistTracks", () => {
    it("removes selected tracks successfully", async () => {
      const playlist = createPlaylistDocument({
        tracks: [
          objectId(TRACK_A),
          objectId(TRACK_B),
          objectId(TRACK_C),
        ],
      });

      Playlist.findOne.mockResolvedValue(playlist);

      const req = createRequest({
        body: { trackIds: [TRACK_A, TRACK_C] },
      });
      const res = createResponse();

      await bulkRemovePlaylistTracks(req, res);

      expect(playlist.tracks.map(String)).toEqual([TRACK_B]);
      expect(playlist.save).toHaveBeenCalledOnce();
      expect(res.json).toHaveBeenCalledWith(
        expect.objectContaining({ success: true })
      );
    });

    it("rejects an empty track selection", async () => {
      const req = createRequest({
        body: { trackIds: [] },
      });
      const res = createResponse();

      await bulkRemovePlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects a non-array selection", async () => {
      const req = createRequest({
        body: { trackIds: "invalid" },
      });
      const res = createResponse();

      await bulkRemovePlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("rejects invalid track IDs", async () => {
      const req = createRequest({
        body: { trackIds: ["invalid"] },
      });
      const res = createResponse();

      await bulkRemovePlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 when the playlist does not exist", async () => {
      Playlist.findOne.mockResolvedValue(null);

      const req = createRequest({
        body: { trackIds: [TRACK_A] },
      });
      const res = createResponse();

      await bulkRemovePlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("handles database errors", async () => {
      Playlist.findOne.mockRejectedValue(new Error("Database error"));

      const req = createRequest({
        body: { trackIds: [TRACK_A] },
      });
      const res = createResponse();

      await bulkRemovePlaylistTracks(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });

  describe("getSharedPlaylist", () => {
    it("returns a public shared playlist", async () => {
      const playlist = { name: "Public Playlist" };

      Playlist.findOne.mockReturnValue(
        mockPopulateQuery(playlist)
      );

      const req = createRequest();
      const res = createResponse();

      await getSharedPlaylist(req, res);

      expect(Playlist.findOne).toHaveBeenCalledWith({
        shareId: "share123",
        visibility: "public",
      });
      expect(res.json).toHaveBeenCalledWith({
        success: true,
        playlist,
      });
    });

    it("rejects a missing share ID", async () => {
      const req = createRequest({ shareId: "" });
      const res = createResponse();

      await getSharedPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(400);
    });

    it("returns 404 for a missing or private playlist", async () => {
      Playlist.findOne.mockReturnValue(
        mockPopulateQuery(null)
      );

      const req = createRequest();
      const res = createResponse();

      await getSharedPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(404);
    });

    it("handles database errors", async () => {
      Playlist.findOne.mockImplementation(() => {
        throw new Error("Database error");
      });

      const req = createRequest();
      const res = createResponse();

      await getSharedPlaylist(req, res);

      expect(res.status).toHaveBeenCalledWith(500);
    });
  });
});
