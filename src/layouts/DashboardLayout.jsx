import { useState } from "react";
import Sidebar from "../components/Sidebar";
import Topbar from "../components/Topbar";
import MusicPlayer from "../components/MusicPlayer";
import "./DashboardLayout.css";

export default function DashboardLayout({
  activePage,
  setActivePage,
  children,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar
        activePage={activePage}
        setActivePage={setActivePage}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />

      <div className="app-main">
        <Topbar
          activePage={activePage}
          onMenuClick={() => setMobileOpen(true)}
        />

        <main className="page-content">{children}</main>
      </div>

      <MusicPlayer />
    </div>
  );
}