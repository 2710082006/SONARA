import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  Headphones,
  Play,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../context/useAuth";
import { useEffect, useState } from "react";

import "./Dashboard.css";

const mixes = [
  {
    title: "Chill Vibes",
    subtitle: "Relax & unwind",
    mood: "CHILL",
    color: "mix-purple",
    image:
      "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=700&h=500&fit=crop",
  },
  {
    title: "Focus Flow",
    subtitle: "Deep work mode",
    mood: "FOCUS",
    color: "mix-blue",
    image:
      "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=700&h=500&fit=crop",
  },
  {
    title: "Electric Pulse",
    subtitle: "Feel the energy",
    mood: "ENERGY",
    color: "mix-cyan",
    image:
      "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=700&h=500&fit=crop",
  },
  {
    title: "Golden Hour",
    subtitle: "A little nostalgia",
    mood: "FEEL GOOD",
    color: "mix-orange",
    image:
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?w=700&h=500&fit=crop",
  },
];

const tracks = [
  {
    title: "Midnight Dreams",
    artist: "Luna Echoes",
    duration: "3:48",
    image:
      "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=120&h=120&fit=crop",
  },
  {
    title: "Ocean Between Us",
    artist: "The Slow Waves",
    duration: "4:12",
    image:
      "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?w=120&h=120&fit=crop",
  },
  {
    title: "Neon Skies",
    artist: "Nova Theory",
    duration: "3:26",
    image:
      "https://images.unsplash.com/photo-1519608487953-e999c86e7455?w=120&h=120&fit=crop",
  },
];

export default function Dashboard({ setActivePage }) {
  const { user } = useAuth();

  const [currentHour, setCurrentHour] = useState(
    new Date().getHours()
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentHour(new Date().getHours());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  const greeting =
    currentHour >= 5 && currentHour < 12
      ? "Good morning"
      : currentHour >= 12 && currentHour < 17
      ? "Good afternoon"
      : currentHour >= 17 && currentHour < 21
      ? "Good evening"
      : "Good night";

  const userName =
    user?.name || user?.fullName || user?.username || "Listener";

  return (
    <div className="dashboard">
      <div className="welcome-row">
        <div>
          <p className="eyebrow">
            <span className="eyebrow-dot" />
            YOUR PERSONAL MUSIC UNIVERSE
          </p>
          <h1>
              {greeting}, <span>{userName}</span>
          </h1>
          <p className="welcome-subtitle">
            Every mood has a soundtrack. Let's find yours.
          </p>
        </div>

        <div className="listening-pill">
          <Headphones size={16} />
          <span>Ready to listen</span>
        </div>
      </div>

      <motion.section
        className="hero-banner"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="hero-copy">
          <span className="hero-tag">
            <Sparkles size={13} />
            YOUR AI DJ IS READY
          </span>

          <h2>
            Your next favorite
            <br />
            song is <span>a vibe away.</span>
          </h2>

          <p>
            Music that understands your mood, learns your taste,
            and moves with you.
          </p>

          <button
            className="primary-button"
            onClick={() => setActivePage("AI DJ Studio")}
          >
            <Play size={16} fill="currentColor" />
            Enter AI DJ Studio
            <ArrowRight size={16} />
          </button>

          <div className="hero-social-proof">
            <div className="mini-avatars">
              <span>S</span>
              <span>M</span>
              <span>A</span>
            </div>
            <span>
              Your personal soundtrack, <strong>reimagined.</strong>
            </span>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-glow" />
          <img
            src="https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=850&h=950&fit=crop"
            alt="Artist immersed in music"
          />
          <div className="visual-caption">
            <span className="visual-caption-icon">
              <Sparkles size={17} />
            </span>
            <div>
              <strong>Made for your moment</strong>
              <span>AI-curated listening</span>
            </div>
          </div>
          <div className="floating-equalizer" aria-hidden="true">
            {Array.from({ length: 19 }, (_, i) => (
              <span key={i} style={{ "--bar": `${12 + ((i * 17) % 33)}px` }} />
            ))}
          </div>
        </div>
      </motion.section>

      <section className="section-block">
        <div className="section-heading">
          <div>
            <p className="eyebrow">CURATED FOR YOU</p>
            <h2>Find your frequency</h2>
            <p className="section-subtitle">
              A little bit of AI. A lot of your vibe.
            </p>
          </div>

          <button
            className="text-button"
            onClick={() => setActivePage("Discover")}
          >
            Explore all <ArrowUpRight size={16} />
          </button>
        </div>

        <div className="mix-grid">
          {mixes.map((mix, index) => (
            <motion.button
              className={`mix-card ${mix.color}`}
              key={mix.title}
              onClick={() => setActivePage("AI DJ Studio")}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08, duration: 0.35 }}
              whileHover={{ y: -5 }}
            >
              <div className="mix-image">
                <img src={mix.image} alt="" />
                <span className="mix-mood">{mix.mood}</span>
                <span className="mix-play">
                  <Play size={18} fill="currentColor" />
                </span>
              </div>
              <div className="mix-details">
                <strong>{mix.title}</strong>
                <span>{mix.subtitle}</span>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      <section className="section-block bottom-grid">
        <div className="recent-panel">
          <div className="section-heading compact-heading">
            <div>
              <p className="eyebrow">BACK IN YOUR ORBIT</p>
              <h2>Recently discovered</h2>
            </div>
            <button
              className="text-button"
              onClick={() => setActivePage("Your Library")}
            >
              View all <ArrowRight size={15} />
            </button>
          </div>

          <div className="track-list">
            {tracks.map((track, index) => (
              <div className="track-row" key={track.title}>
                <span className="track-number">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <img src={track.image} alt="" />
                <div className="track-info">
                  <strong>{track.title}</strong>
                  <span>{track.artist}</span>
                </div>
                <span className="track-duration">{track.duration}</span>
                <button
                  className="track-play"
                  aria-label={`Play ${track.title}`}
                  onClick={() => setActivePage("Now Playing")}
                >
                  <Play size={16} />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="insight-card">
          <div className="insight-icon">
            <TrendingUp size={21} />
          </div>
          <p className="eyebrow">YOUR TASTE, EVOLVING</p>
          <h3>Your listening story is just beginning.</h3>
          <p>
            Discover patterns in your music taste and see how your
            sound changes over time.
          </p>
          <button
            className="insight-button"
            onClick={() => setActivePage("Analytics")}
          >
            Explore your insights <ArrowRight size={15} />
          </button>
          <div className="insight-orb" />
        </div>
      </section>
    </div>
  );
}