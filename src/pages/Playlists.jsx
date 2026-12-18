
import { useEffect, useMemo, useState } from "react";
import {
  ListMusic,
  Plus,
  Music2,
  LoaderCircle,
  Trash2,
  ArrowLeft,
  Disc3,
  Copy,
  GripVertical,
  CheckSquare,
  Globe,
  Lock,
  Lightbulb,
    ListPlus,
} from "lucide-react";

import {
  getPlaylists,
  createPlaylist,
  updatePlaylist,
  duplicatePlaylist,
  reorderPlaylistTracks,
  bulkRemovePlaylistTracks,
  getAvailableTracks,
  addTrackToPlaylist,
  removeTrackFromPlaylist,
  deletePlaylist as deletePlaylistRequest,
} from "../services/playlistService";

import { useMusic } from "../context/useMusic";
import "./Playlists.css";

export default function Playlists() {
  const [playlists, setPlaylists] = useState([]);
  const [availableTracks, setAvailableTracks] = useState([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [tracksLoading, setTracksLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingTrack, setUpdatingTrack] = useState("");

  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [editCoverImage, setEditCoverImage] = useState("");

  const [selectedForBulk, setSelectedForBulk] = useState([]);
  const [draggedTrackId, setDraggedTrackId] = useState(null);
  const [visibilitySaving, setVisibilitySaving] = useState(false);
  const [shareCopied, setShareCopied] = useState(false);

  const { playTrack, setPlaybackQueue,  playNext } = useMusic();

  // Get a consistent track ID for both populated and unpopulated tracks.
  function getTrackId(track) {
    return String(
      typeof track === "object" && track !== null
        ? track._id || track.id
        : track
    );
  }

  async function refreshPlaylists() {
    const data = await getPlaylists();
    const items = data || [];

    setPlaylists(items);

    setSelectedPlaylist((current) => {
      if (!current) return null;

      return (
        items.find(
          (item) => String(item._id) === String(current._id)
        ) || null
      );
    });
  }

  // Initial data loading
  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const [playlistData, trackData] = await Promise.all([
          getPlaylists(),
          getAvailableTracks(),
        ]);

        if (!cancelled) {
          setPlaylists(playlistData || []);
          setAvailableTracks(trackData || []);
          setError("");
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Playlists ya tracks load nahi ho paye."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setTracksLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, []);

  // Create playlist
  async function handleCreate(event) {
    event.preventDefault();

    setError("");
    setMessage("");

    if (!name.trim()) {
      setError("Playlist ka naam enter karo.");
      return;
    }

    setSaving(true);

    try {
      const playlist = await createPlaylist({
        name: name.trim(),
        description: description.trim(),
      });

      setPlaylists((previous) => [
        playlist,
        ...previous.filter(
          (item) => item._id !== playlist._id
        ),
      ]);

      setName("");
      setDescription("");
      setMessage("Playlist successfully create ho gayi!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Playlist create nahi ho payi."
      );
    } finally {
      setSaving(false);
    }
  }

  // Add track
  async function handleAddTrack(event) {
    const trackId = event.target.value;
    event.target.value = "";

    if (!trackId || !selectedPlaylist) return;

    setError("");
    setMessage("");
    setUpdatingTrack(trackId);

    try {
      await addTrackToPlaylist(
        selectedPlaylist._id,
        trackId
      );

      await refreshPlaylists();
      setMessage("Song playlist mein add ho gaya!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Song add nahi ho paya."
      );
    } finally {
      setUpdatingTrack("");
    }
  }

  // Remove one track
  async function handleRemoveTrack(trackId) {
    if (!selectedPlaylist) return;

    setError("");
    setMessage("");
    setUpdatingTrack(trackId);

    try {
      await removeTrackFromPlaylist(
        selectedPlaylist._id,
        trackId
      );

      setSelectedForBulk((previous) =>
        previous.filter((id) => id !== trackId)
      );

      await refreshPlaylists();
      setMessage("Song playlist se remove ho gaya!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Song remove nahi ho paya."
      );
    } finally {
      setUpdatingTrack("");
    }
  }

  // Edit playlist
  function startEditingPlaylist() {
    setEditName(selectedPlaylist?.name || "");
    setEditDescription(
      selectedPlaylist?.description || ""
    );
    setEditCoverImage(
      selectedPlaylist?.coverImage || ""
    );
    setIsEditing(true);
  }

  async function handleUpdatePlaylist(event) {
    event.preventDefault();

    if (!selectedPlaylist) return;

    if (!editName.trim()) {
      setError("Playlist name cannot be empty.");
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      await updatePlaylist(selectedPlaylist._id, {
        name: editName.trim(),
        description: editDescription.trim(),
        coverImage: editCoverImage.trim(),
      });

      await refreshPlaylists();

      setIsEditing(false);
      setMessage("Playlist updated successfully!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Playlist update nahi ho payi."
      );
    } finally {
      setSaving(false);
    }
  }

  // Delete playlist
  async function handleDeletePlaylist() {
    if (!selectedPlaylist) return;

    const confirmed = window.confirm(
      `Delete "${selectedPlaylist.name}"? This action cannot be undone.`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");
    setSaving(true);

    try {
      await deletePlaylistRequest(selectedPlaylist._id);

      setPlaylists((previous) =>
        previous.filter(
          (item) => item._id !== selectedPlaylist._id
        )
      );

      setSelectedPlaylist(null);
      setSelectedForBulk([]);
      setMessage("Playlist successfully delete ho gayi!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Playlist delete nahi ho payi."
      );
    } finally {
      setSaving(false);
    }
  }

  // Duplicate playlist
  async function handleDuplicatePlaylist() {
    if (!selectedPlaylist) return;

    setSaving(true);
    setError("");
    setMessage("");

    try {
      const duplicate = await duplicatePlaylist(
        selectedPlaylist._id
      );

      setPlaylists((previous) => [
        duplicate,
        ...previous,
      ]);

      setSelectedPlaylist(duplicate);
      setSelectedForBulk([]);

      setMessage("Playlist duplicated successfully!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Playlist duplicate nahi ho payi."
      );
    } finally {
      setSaving(false);
    }
  }

  // Play complete playlist
  function handlePlayPlaylist() {
    if (!selectedPlaylist?.tracks?.length) {
      setError(
        "Is playlist mein abhi koi songs nahi hain."
      );
      return;
    }

    const tracks = selectedPlaylist.tracks
      .filter(
        (track) =>
          typeof track === "object" && track !== null
      )
      .map((track) => ({
        ...track,
        id: String(track._id || track.id),
        audio: track.audioUrl || track.audio || "",
        cover:
          track.coverUrl ||
          track.cover ||
          track.artwork ||
          "",
      }));

    if (tracks.length === 0) {
      setError(
        "Playlist ke track details available nahi hain."
      );
      return;
    }

    setPlaybackQueue(tracks);
    playTrack(tracks[0]);

    setMessage("Playlist playback started!");
    setError("");
  }
// Play selected track next
function handlePlayNext(track) {
  if (!track || typeof track !== "object") return;

  playNext({
    ...track,
    id: String(track._id || track.id),
    audioUrl: track.audioUrl || track.audio || "",
    cover: track.coverUrl || track.cover || track.artwork || "",
  });

  setMessage(`"${track.title || "Song"}" added to play next!`);
  setError("");
}
  // Drag and drop reordering
  async function handleReorderTrack(targetTrackId) {
    if (!selectedPlaylist || !draggedTrackId) return;

    const tracks = [...(selectedPlaylist.tracks || [])];

    const fromIndex = tracks.findIndex(
      (track) => getTrackId(track) === draggedTrackId
    );

    const toIndex = tracks.findIndex(
      (track) => getTrackId(track) === targetTrackId
    );

    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex === toIndex
    ) {
      setDraggedTrackId(null);
      return;
    }

    const reordered = [...tracks];
    const [movedTrack] = reordered.splice(fromIndex, 1);

    reordered.splice(toIndex, 0, movedTrack);

    const previousTracks = [...tracks];

    setSelectedPlaylist((previous) => ({
      ...previous,
      tracks: reordered,
    }));

    setDraggedTrackId(null);
    setError("");
    setMessage("");

    try {
      const updated = await reorderPlaylistTracks(
        selectedPlaylist._id,
        reordered.map(getTrackId)
      );

      setSelectedPlaylist(updated);
      setPlaylists((previous) =>
        previous.map((playlist) =>
          String(playlist._id) === String(updated._id)
            ? updated
            : playlist
        )
      );

      setMessage("Song order saved successfully!");
    } catch (err) {
      setSelectedPlaylist((previous) => ({
        ...previous,
        tracks: previousTracks,
      }));

      setError(
        err.response?.data?.message ||
          "Unable to save song order."
      );
    }
  }

  // Bulk selection
  function toggleBulkTrack(trackId) {
    setSelectedForBulk((previous) =>
      previous.includes(trackId)
        ? previous.filter((id) => id !== trackId)
        : [...previous, trackId]
    );
  }

  function toggleAllPlaylistTracks() {
    const ids = (selectedPlaylist?.tracks || []).map(
      getTrackId
    );

    setSelectedForBulk((previous) =>
      previous.length === ids.length ? [] : ids
    );
  }

  // Bulk remove
  async function handleBulkRemove() {
    if (
      !selectedPlaylist ||
      selectedForBulk.length === 0
    ) {
      return;
    }

    const confirmed = window.confirm(
      `Remove ${selectedForBulk.length} selected songs?`
    );

    if (!confirmed) return;

    setUpdatingTrack("bulk");
    setError("");
    setMessage("");

    try {
      const updated = await bulkRemovePlaylistTracks(
        selectedPlaylist._id,
        selectedForBulk
      );

      setSelectedPlaylist(updated);
      setSelectedForBulk([]);

      setMessage(
        "Selected songs removed successfully!"
      );

      await refreshPlaylists();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to remove selected songs."
      );
    } finally {
      setUpdatingTrack("");
    }
  }

  // Public / private visibility
  async function handleVisibilityChange(nextVisibility) {
    if (!selectedPlaylist || visibilitySaving) return;

    setVisibilitySaving(true);
    setError("");
    setMessage("");

    try {
      const updated = await updatePlaylist(
        selectedPlaylist._id,
        { visibility: nextVisibility }
      );

      setSelectedPlaylist(updated);

      setPlaylists((previous) =>
        previous.map((playlist) =>
          String(playlist._id) === String(updated._id)
            ? updated
            : playlist
        )
      );

      setMessage(
        nextVisibility === "public"
          ? "Playlist is now public!"
          : "Playlist is now private."
      );
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update playlist visibility."
      );
    } finally {
      setVisibilitySaving(false);
    }
  }

  // Copy public share link
  async function handleCopyShareLink() {
    if (
      !selectedPlaylist ||
      selectedPlaylist.visibility !== "public" ||
      !selectedPlaylist.shareId
    ) {
      return;
    }

    const shareUrl =
      `${window.location.origin}${window.location.pathname}` +
      `?shared=${encodeURIComponent(selectedPlaylist.shareId)}`;

    try {
      await navigator.clipboard.writeText(shareUrl);

      setShareCopied(true);
      setMessage("Playlist link copied!");

      window.setTimeout(
        () => setShareCopied(false),
        2000
      );
    } catch {
      setError(
        "Unable to copy link. Please copy it from the address bar."
      );
    }
  }

  // Playlist statistics
  const totalSongs = playlists.reduce(
    (total, playlist) =>
      total + (playlist.tracks?.length || 0),
    0
  );

  // Search and sort
  const visiblePlaylists = playlists
    .filter((playlist) =>
      playlist.name
        .toLowerCase()
        .includes(searchQuery.toLowerCase())
    )
    .sort((a, b) => {
      if (sortBy === "name") {
        return a.name.localeCompare(b.name);
      }

      if (sortBy === "songs") {
        return (
          (b.tracks?.length || 0) -
          (a.tracks?.length || 0)
        );
      }

      return (
        new Date(b.createdAt || 0) -
        new Date(a.createdAt || 0)
      );
    });

  const selectedTrackIds = new Set(
    (selectedPlaylist?.tracks || []).map(getTrackId)
  );

  const tracksToAdd = availableTracks.filter(
    (track) => !selectedTrackIds.has(getTrackId(track))
  );

  // Smart song suggestions based on playlist genres
  const smartSuggestions = useMemo(() => {
    if (!selectedPlaylist || !availableTracks.length) {
      return [];
    }

    const currentIds = new Set(
      (selectedPlaylist.tracks || []).map(getTrackId)
    );

    const genreCounts = {};

    (selectedPlaylist.tracks || []).forEach((track) => {
      if (typeof track !== "object" || !track) return;

      const genre = String(track.genre || "")
        .toLowerCase()
        .trim();

      if (genre) {
        genreCounts[genre] =
          (genreCounts[genre] || 0) + 1;
      }
    });

    const preferredGenres = Object.keys(genreCounts);

    return availableTracks
      .filter(
        (track) => !currentIds.has(getTrackId(track))
      )
      .map((track) => {
        const genre = String(track.genre || "")
          .toLowerCase()
          .trim();

        return {
          ...track,
          suggestionScore: preferredGenres.includes(genre)
            ? genreCounts[genre] * 2
            : 0,
        };
      })
      .sort(
        (a, b) =>
          b.suggestionScore - a.suggestionScore
      )
      .slice(0, 5);
  }, [selectedPlaylist, availableTracks]);

  // Add a suggested track
  async function handleAddSuggestion(track) {
    if (!selectedPlaylist) return;

    const trackId = getTrackId(track);

    setUpdatingTrack(trackId);
    setError("");
    setMessage("");

    try {
      await addTrackToPlaylist(
        selectedPlaylist._id,
        trackId
      );

      await refreshPlaylists();

      setMessage("Suggested song added to playlist!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to add suggested song."
      );
    } finally {
      setUpdatingTrack("");
    }
  }

  return (
    <section className="playlists-page">
      <header className="playlists-header">
        <div>
          <span className="playlists-eyebrow">
            YOUR MUSIC COLLECTION
          </span>

          <h1>
            {selectedPlaylist
              ? selectedPlaylist.name
              : "Your Playlists"}
          </h1>

          <p>
            {selectedPlaylist
              ? selectedPlaylist.description ||
                "Manage the songs in your collection."
              : "Apne mood aur moments ke liye music collections banao."}
          </p>
        </div>

        <div className="playlists-header-icon">
          {selectedPlaylist ? (
            <Disc3 size={30} />
          ) : (
            <ListMusic size={30} />
          )}
        </div>
      </header>

      {error && (
        <p className="playlist-feedback playlist-error">
          {error}
        </p>
      )}

      {message && (
        <p className="playlist-feedback playlist-success">
          {message}
        </p>
      )}

      {selectedPlaylist ? (
        <div className="playlist-details">
          {/* Back button */}
          <button
            type="button"
            className="playlist-back-button"
            onClick={() => {
              setIsEditing(false);
              setSelectedPlaylist(null);
              setSelectedForBulk([]);
              setDraggedTrackId(null);
              setError("");
              setMessage("");
            }}
          >
            <ArrowLeft size={17} />
            All playlists
          </button>

          {/* Playlist heading */}
          <div
            className={`playlist-details-heading ${
              isEditing ? "is-editing" : ""
            }`}
          >
            <div>
              <span className="playlists-eyebrow">
                PLAYLIST DETAILS
              </span>

              {isEditing ? (
                <form
                  className="playlist-edit-form"
                  onSubmit={handleUpdatePlaylist}
                >
                  <input
                    value={editName}
                    onChange={(e) =>
                      setEditName(e.target.value)
                    }
                    placeholder="Playlist name"
                    maxLength={60}
                    required
                  />

                  <textarea
                    value={editDescription}
                    onChange={(e) =>
                      setEditDescription(e.target.value)
                    }
                    placeholder="Playlist description"
                    maxLength={250}
                    rows={3}
                  />

                  <input
                    type="url"
                    placeholder="Paste custom cover image URL"
                    value={editCoverImage}
                    onChange={(e) =>
                      setEditCoverImage(e.target.value)
                    }
                  />

                  {editCoverImage.trim() && (
                    <div className="playlist-cover-preview">
                      <img
                        src={editCoverImage}
                        alt="Playlist cover preview"
                        onError={(e) => {
                          e.currentTarget.style.display =
                            "none";
                        }}
                        onLoad={(e) => {
                          e.currentTarget.style.display =
                            "block";
                        }}
                      />
                      <span>Cover Preview</span>
                    </div>
                  )}

                  <button type="submit" disabled={saving}>
                    {saving ? "Saving..." : "Save Changes"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsEditing(false);
                      setEditName(
                        selectedPlaylist.name || ""
                      );
                      setEditDescription(
                        selectedPlaylist.description || ""
                      );
                      setEditCoverImage(
                        selectedPlaylist.coverImage || ""
                      );
                    }}
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <h2>{selectedPlaylist.name}</h2>
              )}

              <p>
                {selectedPlaylist.tracks?.length || 0} songs
              </p>
            </div>

            {!isEditing && (
              <div className="playlist-detail-actions">
                <button
                  type="button"
                  onClick={startEditingPlaylist}
                  disabled={saving}
                >
                  Edit Playlist
                </button>

                <button
                  type="button"
                  onClick={handleDuplicatePlaylist}
                  disabled={saving}
                >
                  <Copy size={16} />
                  Duplicate
                </button>
              </div>
            )}
          </div>

          {/* Delete playlist */}
          <button
            type="button"
            className="playlist-delete-button"
            onClick={handleDeletePlaylist}
            disabled={saving || !!updatingTrack}
          >
            {saving ? (
              <LoaderCircle
                size={17}
                className="playlist-spinner"
              />
            ) : (
              <Trash2 size={17} />
            )}
            Delete playlist
          </button>

          {/* Visibility controls */}
          <div className="playlist-visibility-panel">
            <div className="playlist-visibility-info">
              {selectedPlaylist.visibility === "public" ? (
                <Globe size={19} />
              ) : (
                <Lock size={19} />
              )}

              <div>
                <strong>
                  {selectedPlaylist.visibility === "public"
                    ? "Public Playlist"
                    : "Private Playlist"}
                </strong>

                <span>
                  {selectedPlaylist.visibility === "public"
                    ? "Anyone with the link can view this playlist."
                    : "Only you can access this playlist."}
                </span>
              </div>
            </div>

            <div className="playlist-visibility-actions">
              <button
                type="button"
                disabled={visibilitySaving}
                onClick={() =>
                  handleVisibilityChange(
                    selectedPlaylist.visibility === "public"
                      ? "private"
                      : "public"
                  )
                }
              >
                {visibilitySaving
                  ? "Saving..."
                  : selectedPlaylist.visibility === "public"
                    ? "Make Private"
                    : "Make Public"}
              </button>

              {selectedPlaylist.visibility === "public" && (
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                >
                  {shareCopied ? (
                    <CheckSquare size={16} />
                  ) : (
                    <Copy size={16} />
                  )}
                  {shareCopied ? "Copied" : "Copy Link"}
                </button>
              )}
            </div>
          </div>

          {/* Add and play controls */}
          <div className="playlist-add-control">
            <label htmlFor="add-playlist-track">
              Add a song
            </label>

            <button
              type="button"
              onClick={handlePlayPlaylist}
              disabled={!selectedPlaylist.tracks?.length}
            >
              Play playlist
            </button>

            <select
              id="add-playlist-track"
              defaultValue=""
              onChange={handleAddTrack}
              disabled={
                tracksLoading ||
                !!updatingTrack ||
                tracksToAdd.length === 0
              }
            >
              <option value="">
                {tracksLoading
                  ? "Loading tracks..."
                  : tracksToAdd.length
                    ? "Choose a track"
                    : "No more tracks to add"}
              </option>

              {tracksToAdd.map((track) => (
                <option
                  key={track._id}
                  value={track._id}
                >
                  {track.title}
                  {track.artist
                    ? ` — ${track.artist}`
                    : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Bulk selection toolbar */}
          {selectedPlaylist.tracks?.length > 0 && (
            <div className="playlist-bulk-toolbar">
              <label>
                <input
                  type="checkbox"
                  checked={
                    selectedForBulk.length ===
                      selectedPlaylist.tracks.length &&
                    selectedPlaylist.tracks.length > 0
                  }
                  onChange={toggleAllPlaylistTracks}
                />
                Select all
              </label>

              <span>
                {selectedForBulk.length} selected
              </span>

              <button
                type="button"
                disabled={
                  !selectedForBulk.length ||
                  !!updatingTrack
                }
                onClick={handleBulkRemove}
              >
                {updatingTrack === "bulk" ? (
                  <LoaderCircle
                    size={15}
                    className="playlist-spinner"
                  />
                ) : (
                  <Trash2 size={15} />
                )}
                Remove selected
              </button>
            </div>
          )}

          {/* Playlist songs */}
          <div className="playlist-songs-list">
            {!selectedPlaylist.tracks?.length ? (
              <div className="playlist-empty">
                <Music2 size={34} />
                <h3>This playlist is empty</h3>
                <p>
                  Upar se koi song select karke add karo.
                </p>
              </div>
            ) : (
              selectedPlaylist.tracks.map(
                (track, index) => {
                  const trackId = getTrackId(track);

                  const trackTitle =
                    typeof track === "string"
                      ? "Track details unavailable"
                      : track.title ||
                        track.name ||
                        "Untitled track";

                  const trackArtist =
                    typeof track === "string"
                      ? ""
                      : track.artist ||
                        "SONARA Library";

                  return (
                    <article
                      className={`playlist-song-row playlist-draggable-track ${
                        draggedTrackId === trackId
                          ? "is-dragging"
                          : ""
                      }`}
                      key={trackId || index}
                      draggable
                      onDragStart={() =>
                        setDraggedTrackId(trackId)
                      }
                      onDragOver={(e) =>
                        e.preventDefault()
                      }
                      onDrop={() =>
                        handleReorderTrack(trackId)
                      }
                      onDragEnd={() =>
                        setDraggedTrackId(null)
                      }
                    >
                      <GripVertical
                        size={17}
                        className="playlist-drag-handle"
                      />

                      <input
                        type="checkbox"
                        checked={selectedForBulk.includes(
                          trackId
                        )}
                        onChange={() =>
                          toggleBulkTrack(trackId)
                        }
                        onClick={(e) =>
                          e.stopPropagation()
                        }
                        aria-label={`Select ${trackTitle}`}
                      />
                      <div className="playlist-song-art">
                        <Music2 size={21} />
                      </div>

                      <div className="playlist-song-info">
                        <h3>{trackTitle}</h3>
                        <p>{trackArtist}</p>
                      </div>
<button
  type="button"
  className="playlist-play-next-button"
  title="Play next"
  aria-label={`Play ${trackTitle} next`}
  disabled={typeof track !== "object" || !track}
  onClick={() => handlePlayNext(track)}
>
  <ListPlus size={18} />
</button>
                      <button
                        type="button"
                        className="playlist-remove-button"
                        title="Remove song"
                        aria-label={`Remove ${trackTitle}`}
                        disabled={!!updatingTrack}
                        onClick={() =>
                          handleRemoveTrack(trackId)
                        }
                      >
                        {updatingTrack === trackId ? (
                          <LoaderCircle
                            className="playlist-spinner"
                            size={18}
                          />
                        ) : (
                          <Trash2 size={18} />
                        )}
                      </button>
                    </article>
                  );
                }
              )
            )}
          </div>

          {/* Smart suggestions */}
          {smartSuggestions.length > 0 && (
            <section className="playlist-smart-suggestions">
              <div className="playlist-suggestions-heading">
                <div>
                  <Lightbulb size={20} />
                  <h3>Smart Suggestions</h3>
                </div>

                <span>
                  Based on your playlist genres
                </span>
              </div>

              <div className="playlist-suggestion-list">
                {smartSuggestions.map((track) => (
                  <div
                    className="playlist-suggestion-item"
                    key={getTrackId(track)}
                  >
                    {track.coverUrl ||
                    track.cover ||
                    track.artwork ? (
                      <img
                        src={
                          track.coverUrl ||
                          track.cover ||
                          track.artwork
                        }
                        alt={track.title || "Track cover"}
                      />
                    ) : (
                      <div className="playlist-suggestion-fallback">
                        <Music2 size={20} />
                      </div>
                    )}

                    <div className="playlist-suggestion-info">
                      <strong>
                        {track.title || track.name}
                      </strong>

                      <span>
                        {track.artist || "Unknown artist"}
                      </span>

                      <small>
                        {track.genre ||
                          "Discover something new"}
                      </small>
                    </div>
<button
  type="button"
  className="playlist-play-next-button"
  title="Play next"
  aria-label={`Play ${track.title || "song"} next`}
  onClick={() => handlePlayNext(track)}
>
  <ListPlus size={16} />
</button>
                    <button
                      type="button"
                      disabled={!!updatingTrack}
                      onClick={() =>
                        handleAddSuggestion(track)
                      }
                    >
                      {updatingTrack === getTrackId(track) ? (
                        <LoaderCircle
                          size={16}
                          className="playlist-spinner"
                        />
                      ) : (
                        <Plus size={16} />
                      )}
                      Add
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <>
          {/* Create playlist */}
          <form
            className="playlist-create-form"
            onSubmit={handleCreate}
          >
            <h2>
              <Plus size={20} />
              Create a playlist
            </h2>

            <label htmlFor="playlist-name">
              Playlist name
            </label>

            <input
              id="playlist-name"
              value={name}
              onChange={(event) =>
                setName(event.target.value)
              }
              placeholder="e.g. Late Night Drive"
              maxLength={60}
              required
            />

            <label htmlFor="playlist-description">
              Description (optional)
            </label>

            <textarea
              id="playlist-description"
              value={description}
              onChange={(event) =>
                setDescription(event.target.value)
              }
              placeholder="Describe your playlist..."
              maxLength={250}
              rows={3}
            />

            <button type="submit" disabled={saving}>
              {saving ? (
                <LoaderCircle
                  className="playlist-spinner"
                  size={18}
                />
              ) : (
                <Plus size={18} />
              )}

              {saving
                ? "Creating..."
                : "Create playlist"}
            </button>
          </form>

          {/* Playlist library */}
          <div className="playlist-library-heading">
            <div>
              <h2>Your collection</h2>
              <p>
                {playlists.length} playlists · {totalSongs} songs
              </p>
            </div>

            <div className="playlist-library-controls">
              <input
                type="search"
                placeholder="Search playlists..."
                value={searchQuery}
                onChange={(e) =>
                  setSearchQuery(e.target.value)
                }
              />

              <select
                value={sortBy}
                onChange={(e) =>
                  setSortBy(e.target.value)
                }
              >
                <option value="newest">
                  Recently created
                </option>
                <option value="name">
                  Name: A to Z
                </option>
                <option value="songs">
                  Most songs
                </option>
              </select>
            </div>
          </div>

          {loading ? (
            <p className="playlist-status">
              Loading playlists...
            </p>
          ) : playlists.length === 0 ? (
            <div className="playlist-empty">
              <Music2 size={34} />
              <h3>No playlists yet</h3>
              <p>
                Create your first playlist to start building
                your collection.
              </p>
            </div>
          ) : visiblePlaylists.length === 0 ? (
            <div className="playlist-empty">
              <Music2 size={34} />
              <h3>No matching playlists</h3>
              <p>Try another playlist name.</p>
            </div>
          ) : (
            <div className="playlist-grid">
              {visiblePlaylists.map((playlist) => (
                <button
                  type="button"
                  className="playlist-card"
                  key={playlist._id}
                  onClick={() => {
                    setSelectedPlaylist(playlist);
                    setSelectedForBulk([]);
                    setDraggedTrackId(null);
                    setShareCopied(false);
                    setError("");
                    setMessage("");
                  }}
                >
                  <div className="playlist-card-art">
                    {playlist.coverImage ||
                    playlist.tracks?.[0]?.coverUrl ||
                    playlist.tracks?.[0]?.cover ||
                    playlist.tracks?.[0]?.artwork ? (
                      <img
                        src={
                          playlist.coverImage ||
                          playlist.tracks[0].coverUrl ||
                          playlist.tracks[0].cover ||
                          playlist.tracks[0].artwork
                        }
                        alt={`${playlist.name} cover`}
                        className="playlist-cover-image"
                      />
                    ) : (
                      <ListMusic size={34} />
                    )}
                  </div>

                  <div className="playlist-card-info">
                    <h3>{playlist.name}</h3>

                    <p>
                      {playlist.description ||
                        "Your personal music collection"}
                    </p>

                    <span>
                      {playlist.tracks?.length || 0} songs
                    </span>
                  </div>

                  <span className="playlist-open-hint">
                    View playlist →
                  </span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
