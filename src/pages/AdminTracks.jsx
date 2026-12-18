
import { useCallback, useEffect, useState } from "react";
import {
  Upload,
  Music2,
  ImagePlus,
  Search,
  Pencil,
  Trash2,
  X,
  Save,
  Plus,
  LoaderCircle,
  AudioLines,
  Disc3,
  Activity,
  RefreshCw,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../context/useAuth";
import adminTrackService from "../services/adminTrackService";
import "./AdminTracks.css";

const camelotKeys = [
  "1A", "2A", "3A", "4A", "5A", "6A",
  "7A", "8A", "9A", "10A", "11A", "12A",
  "1B", "2B", "3B", "4B", "5B", "6B",
  "7B", "8B", "9B", "10B", "11B", "12B",
];

const initialForm = {
  title: "",
  artist: "",
  genre: "Electronic",
  bpm: "120",
  camelotKey: "8A",
  energy: "0.7",
  valence: "0.6",
};

function getErrorMessage(error) {
  return (
    error.response?.data?.message ||
    error.response?.data?.error ||
    error.message ||
    "Something went wrong."
  );
}

export default function AdminTracks() {
  const { user } = useAuth();

  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingTrack, setEditingTrack] = useState(null);

  const [form, setForm] = useState(initialForm);
  const [audioFile, setAudioFile] = useState(null);
  const [coverFile, setCoverFile] = useState(null);

  const [coverPreview, setCoverPreview] = useState("");

  
const fetchTracks = useCallback(async () => {
  try {
    const data = await adminTrackService.getTracks();

    setTracks(
      Array.isArray(data)
        ? data
        : data.tracks || data.data?.tracks || []
    );

    return true;
  } catch (error) {
    toast.error(getErrorMessage(error));
    return false;
  }
}, []);

useEffect(() => {
  if (user?.role !== "Admin") return;

  let cancelled = false;

  const loadTracks = async () => {
    try {
      const data = await adminTrackService.getTracks();

      if (!cancelled) {
        setTracks(
          Array.isArray(data)
            ? data
            : data.tracks || data.data?.tracks || []
        );
      }
    } catch (error) {
      if (!cancelled) {
        toast.error(getErrorMessage(error));
      }
    } finally {
      if (!cancelled) {
        setLoading(false);
      }
    }
  };

  loadTracks();

  return () => {
    cancelled = true;
  };
}, [user?.role]);


  const resetForm = () => {
    setForm(initialForm);
    setAudioFile(null);
    setCoverFile(null);
    setCoverPreview("");
    setEditingTrack(null);
    setShowForm(false);
  };

  const openCreateForm = () => {
    resetForm();
    setShowForm(true);
  };

  const openEditForm = (track) => {
    setEditingTrack(track);

    setForm({
      title: track.title || "",
      artist: track.artist || "",
      genre: track.genre || "Electronic",
      bpm: String(track.bpm ?? 120),
      camelotKey: track.camelotKey || "8A",
      energy: String(track.energy ?? 0.7),
      valence: String(track.valence ?? 0.6),
    });

    setAudioFile(null);
    setCoverFile(null);
    setCoverPreview(track.audioUrl || "");
    setShowForm(true);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleAudioChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("audio/")) {
      toast.error("Please select a valid audio file.");
      event.target.value = "";
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      toast.error("Audio file must be under 50 MB.");
      event.target.value = "";
      return;
    }

    setAudioFile(file);
  };

  const handleCoverChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please select a valid image.");
      event.target.value = "";
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      toast.error("Cover image must be under 50 MB.");
      event.target.value = "";
      return;
    }

    setCoverFile(file);
    setCoverPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.title.trim() || !form.artist.trim()) {
      toast.error("Title and artist are required.");
      return;
    }

    if (!editingTrack && !audioFile) {
      toast.error("Please upload an audio file.");
      return;
    }

    const bpm = Number(form.bpm);
    const energy = Number(form.energy);
    const valence = Number(form.valence);

    if (!Number.isFinite(bpm) || bpm < 1 || bpm > 300) {
      toast.error("BPM must be between 1 and 300.");
      return;
    }

    if (
      !Number.isFinite(energy) ||
      energy < 0 ||
      energy > 1 ||
      !Number.isFinite(valence) ||
      valence < 0 ||
      valence > 1
    ) {
      toast.error("Energy and Valence must be between 0 and 1.");
      return;
    }

    const formData = new FormData();
console.log("Audio File State:", audioFile);
console.log("Audio File Type:", audioFile instanceof File);
    Object.entries({
      ...form,
      bpm,
      energy,
      valence,
    }).forEach(([key, value]) => {
      formData.append(key, value);
    });

    if (audioFile) formData.append("audio", audioFile);
    console.log("FormData Entries:", [...formData.entries()]);
    if (coverFile) formData.append("cover", coverFile);

    setSaving(true);

    try {
      if (editingTrack) {
        await adminTrackService.updateTrack(
          editingTrack._id,
          formData
        );

        toast.success("Track updated successfully.");
      } else {
        await adminTrackService.createTrack(formData);
        toast.success("New track uploaded successfully.");
      }

      resetForm();
      await fetchTracks();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (track) => {
    const confirmed = window.confirm(
      `Delete "${track.title}" by ${track.artist}?`
    );

    if (!confirmed) return;

    try {
      await adminTrackService.deleteTrack(track._id);

      setTracks((previous) =>
        previous.filter((item) => item._id !== track._id)
      );

      toast.success("Track deleted successfully.");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const filteredTracks = tracks.filter((track) => {
    const query = search.toLowerCase();

    return (
      track.title?.toLowerCase().includes(query) ||
      track.artist?.toLowerCase().includes(query) ||
      track.genre?.toLowerCase().includes(query)
    );
  });

  if (user?.role !== "Admin") {
    return (
      <div className="admin-access-denied">
        <Activity size={42} />
        <h2>Access restricted</h2>
        <p>You don't have permission to manage tracks.</p>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <section className="admin-hero">
        <div>
          <span className="admin-eyebrow">
            <AudioLines size={15} />
            SONARA CONTROL CENTER
          </span>

          <h1>Track <span>Management</span></h1>

          <p>
            Upload, organize and manage the music powering
            your intelligent listening experience.
          </p>
        </div>

        <div className="admin-hero-icon">
          <Disc3 size={76} strokeWidth={1} />
        </div>
      </section>

      <section className="admin-stats">
        <div className="admin-stat-card">
          <div className="admin-stat-icon purple">
            <Music2 size={21} />
          </div>
          <div>
            <span>Total tracks</span>
            <strong>{tracks.length}</strong>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-icon blue">
            <Activity size={21} />
          </div>
          <div>
            <span>Genres</span>
            <strong>
              {new Set(tracks.map((track) => track.genre)).size}
            </strong>
          </div>
        </div>

        <div className="admin-stat-card">
          <div className="admin-stat-icon pink">
            <AudioLines size={21} />
          </div>
          <div>
            <span>Avg. BPM</span>
            <strong>
              {tracks.length
                ? Math.round(
                    tracks.reduce(
                      (total, track) => total + Number(track.bpm || 0),
                      0
                    ) / tracks.length
                  )
                : 0}
            </strong>
          </div>
        </div>
      </section>

      <section className="admin-library">
        <div className="admin-library-header">
          <div>
            <span className="admin-eyebrow">YOUR COLLECTION</span>
            <h2>Music Library</h2>
          </div>

          <div className="admin-header-actions">
            <button
              className="admin-refresh-button"
              onClick={fetchTracks}
              disabled={loading}
              aria-label="Refresh tracks"
            >
              <RefreshCw size={17} />
            </button>

            <button
              className="admin-add-button"
              onClick={openCreateForm}
            >
              <Plus size={18} />
              Add Track
            </button>
          </div>
        </div>

        <div className="admin-search">
          <Search size={18} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search tracks, artists or genres..."
          />
        </div>

        {loading ? (
          <div className="admin-loading">
            <LoaderCircle className="admin-spinner" size={30} />
            <p>Loading music library...</p>
          </div>
        ) : filteredTracks.length === 0 ? (
          <div className="admin-empty">
            <Disc3 size={45} />
            <h3>No tracks found</h3>
            <p>
              {search
                ? "Try another search term."
                : "Start building your music library by uploading your first track."}
            </p>

            {!search && (
              <button
                className="admin-add-button"
                onClick={openCreateForm}
              >
                <Plus size={17} /> Upload your first track
              </button>
            )}
          </div>
        ) : (
          <div className="admin-track-list">
            {filteredTracks.map((track) => (
              <div className="admin-track-row" key={track._id}>
                <div className="admin-track-cover">
                  {track.coverUrl ? (
                    <img src={track.coverUrl} alt={track.title} />
                  ) : (
                    <Music2 size={24} />
                  )}
                </div>

                <div className="admin-track-info">
                  <strong>{track.title}</strong>
                  <span>{track.artist}</span>
                </div>

                <span className="admin-genre">
                  {track.genre || "Electronic"}
                </span>

                <span className="admin-bpm">
                  {track.bpm} BPM
                </span>

                <span className="admin-key">
                  {track.camelotKey}
                </span>

                <div className="admin-track-actions">
                  <button
                    onClick={() => openEditForm(track)}
                    aria-label={`Edit ${track.title}`}
                    title="Edit track"
                  >
                    <Pencil size={17} />
                  </button>

                  <button
                    className="delete"
                    onClick={() => handleDelete(track)}
                    aria-label={`Delete ${track.title}`}
                    title="Delete track"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {showForm && (
        <div
          className="admin-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) {
              resetForm();
            }
          }}
        >
          <section className="admin-modal">
            <div className="admin-modal-header">
              <div>
                <span className="admin-eyebrow">
                  {editingTrack ? "EDIT COLLECTION" : "NEW RELEASE"}
                </span>
                <h2>
                  {editingTrack ? "Update Track" : "Upload Track"}
                </h2>
              </div>

              <button
                className="admin-modal-close"
                onClick={resetForm}
                disabled={saving}
                aria-label="Close"
              >
                <X size={21} />
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="admin-upload-grid">
                <label className="admin-upload-box">
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={handleAudioChange}
                  />

                  {audioFile ? (
                    <>
                      <Music2 size={27} />
                      <strong>{audioFile.name}</strong>
                      <span>Audio selected</span>
                    </>
                  ) : (
                    <>
                      <Upload size={27} />
                      <strong>
                        {editingTrack
                          ? "Replace audio"
                          : "Upload audio"}
                      </strong>
                      <span>MP3, WAV, AAC · Max 50 MB</span>
                    </>
                  )}
                </label>

                <label className="admin-upload-box">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverChange}
                  />

                  {coverPreview ? (
                    <div className="admin-cover-preview">
                      <img
                        src={coverPreview}
                        alt="Selected cover"
                      />
                      <span>
                        {coverFile ? coverFile.name : "Current audio preview"}
                      </span>
                    </div>
                  ) : (
                    <>
                      <ImagePlus size={27} />
                      <strong>Cover artwork</strong>
                      <span>JPG, PNG, WEBP</span>
                    </>
                  )}
                </label>
              </div>

              <div className="admin-form-grid">
                <label className="admin-field">
                  <span>Track title *</span>
                  <input
                    name="title"
                    value={form.title}
                    onChange={handleChange}
                    placeholder="Enter track title"
                    maxLength={120}
                    required
                  />
                </label>

                <label className="admin-field">
                  <span>Artist *</span>
                  <input
                    name="artist"
                    value={form.artist}
                    onChange={handleChange}
                    placeholder="Enter artist name"
                    maxLength={100}
                    required
                  />
                </label>

                <label className="admin-field">
                  <span>Genre</span>
                  <input
                    name="genre"
                    value={form.genre}
                    onChange={handleChange}
                    placeholder="Electronic"
                    maxLength={60}
                  />
                </label>

                <label className="admin-field">
                  <span>BPM *</span>
                  <input
                    type="number"
                    name="bpm"
                    value={form.bpm}
                    onChange={handleChange}
                    min="1"
                    max="300"
                    required
                  />
                </label>

                <label className="admin-field">
                  <span>Camelot Key *</span>
                  <select
                    name="camelotKey"
                    value={form.camelotKey}
                    onChange={handleChange}
                    required
                  >
                    {camelotKeys.map((key) => (
                      <option key={key} value={key}>
                        {key}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="admin-field">
                  <span>Energy (0–1) *</span>
                  <input
                    type="number"
                    name="energy"
                    value={form.energy}
                    onChange={handleChange}
                    min="0"
                    max="1"
                    step="0.01"
                    required
                  />
                </label>

                <label className="admin-field">
                  <span>Valence (0–1) *</span>
                  <input
                    type="number"
                    name="valence"
                    value={form.valence}
                    onChange={handleChange}
                    min="0"
                    max="1"
                    step="0.01"
                    required
                  />
                </label>
              </div>

              <div className="admin-form-footer">
                <button
                  type="button"
                  className="admin-cancel-button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="admin-submit-button"
                  disabled={saving}
                >
                  {saving ? (
                    <LoaderCircle className="admin-spinner" size={18} />
                  ) : editingTrack ? (
                    <Save size={18} />
                  ) : (
                    <Upload size={18} />
                  )}

                  {saving
                    ? "Saving..."
                    : editingTrack
                      ? "Save Changes"
                      : "Publish Track"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
