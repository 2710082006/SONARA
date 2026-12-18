
import {
  AudioLines,
  House,
  Compass,
  Library,
  Sparkles,
  ListMusic,
  ChartNoAxesCombined,
  X,
  Heart,
  UsersRound,
  Clock3,
  ShieldCheck,
} from "lucide-react";

import { useAuth } from "../context/useAuth";
import "./Sidebar.css";

const navigation = [
  { label: "Home", icon: House },
  { label: "Discover", icon: Compass },
  { label: "Your Library", icon: Library },
  { label: "AI DJ Studio", icon: Sparkles },
  { label: "Playlists", icon: ListMusic },
  { label: "Analytics", icon: ChartNoAxesCombined },
  { label: "Favorites", icon: Heart },
  { label: "Recently Played", icon: Clock3 },
  { label: "Lounge", icon: UsersRound },
];

export default function Sidebar({
  activePage,
  setActivePage,
  mobileOpen,
  setMobileOpen,
}) {
  const { user } = useAuth();

  const userName =
    user?.name ||
    user?.fullName ||
    user?.username ||
    "Listener";

  const avatarLetter = userName.charAt(0).toUpperCase();

  const visibleNavigation =
    user?.role === "Admin"
      ? [
          ...navigation,
          { label: "Admin Panel", icon: ShieldCheck },
        ]
      : navigation;

  return (
    <>
      {mobileOpen && (
        <button
          className="sidebar-backdrop"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <div className="brand">
          <div className="brand-mark">
            <AudioLines size={26} />
          </div>

          <div>
            <h2>SONARA</h2>
            <span>AI MUSIC INTELLIGENCE</span>
          </div>

          <button
            className="sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <p className="nav-heading">YOUR SPACE</p>

        <nav className="sidebar-nav">
          {visibleNavigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              className={`nav-link ${
                activePage === label ? "nav-link-active" : ""
              }`}
              onClick={() => {
                setActivePage(label);
                setMobileOpen(false);
              }}
            >
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>

              {label === "AI DJ Studio" && (
                <span className="nav-new">AI</span>
              )}

              {label === "Admin Panel" && (
                <span className="nav-new">PRO</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-tip">
            <Sparkles size={19} color="#c4a5fd" />
            <p>Your music. Your mood. Your universe.</p>
          </div>

          <div className="profile-row">
            <div className="profile-avatar">
              {avatarLetter}
            </div>

            <div className="profile-info">
              <strong>{userName}</strong>
              <span>
                {user?.role === "Admin" ? "Administrator" : "Music explorer"}
              </span>
            </div>

            <span className="online-dot" />
          </div>
        </div>
      </aside>
    </>
  );
}
