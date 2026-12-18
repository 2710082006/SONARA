import { Bell, Search, Menu, Sparkles } from "lucide-react";
import "./Topbar.css";

export default function Topbar({ activePage, onMenuClick }) {
  return (
    <header className="topbar">
      <button
        className="mobile-menu"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu size={22} />
      </button>

      <div className="search-box">
        <Search size={18} />
        <input
          type="search"
          placeholder="Search songs, artists, albums..."
          aria-label="Search music"
        />
        <kbd>⌘ K</kbd>
      </div>

      <div className="topbar-actions">
        <span className="page-indicator">
          <Sparkles size={14} />
          {activePage}
        </span>

        <button className="icon-button" aria-label="Notifications">
          <Bell size={19} />
          <span className="notification-dot" />
        </button>

        <div className="topbar-avatar">S</div>
      </div>
    </header>
  );
}