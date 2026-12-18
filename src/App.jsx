
import { useState, useEffect, lazy, Suspense } from "react";

import DashboardLayout from "./layouts/DashboardLayout";

import { AuthProvider } from "./context/AuthContext";
import { useAuth } from "./context/useAuth";

import "./App.css";

// Lazy-loaded pages
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Discover = lazy(() => import("./pages/Discover"));
const AIDJStudio = lazy(() => import("./pages/AIDJStudio"));
const Favorites = lazy(() => import("./pages/Favorites"));
const RecentlyPlayed = lazy(() => import("./pages/RecentlyPlayed"));
const Auth = lazy(() => import("./pages/Auth"));
const Lounge = lazy(() => import("./pages/Lounge"));
const Playlists = lazy(() => import("./pages/Playlists"));
const Analytics = lazy(() => import("./pages/Analytics"));
const SharedPlaylist = lazy(() => import("./pages/SharedPlaylist"));
const YourLibrary = lazy(() => import("./pages/YourLibrary"));
const AdminTracks = lazy(() => import("./pages/AdminTracks"));

function PageLoader() {
  return (
    <main className="auth-page">
      <p className="auth-subtitle">
        Loading your SONARA experience...
      </p>
    </main>
  );
}

function AppContent() {
  const [activePage, setActivePage] = useState("Home");

  const { user, authLoading, login, logout } = useAuth();

  const sharedId = new URLSearchParams(
    window.location.search
  ).get("shared");

  // Redirect unauthorized users away from Admin Panel.
  useEffect(() => {
    if (
      user &&
      activePage === "Admin Panel" &&
      user.role !== "Admin"
    ) {
      setActivePage("Home");
    }
  }, [activePage, user]);

  if (sharedId) {
    return (
      <Suspense fallback={<PageLoader />}>
        <SharedPlaylist shareId={sharedId} />
      </Suspense>
    );
  }

  if (authLoading) {
    return (
      <main className="auth-page">
        <p className="auth-subtitle">
          Restoring your SONARA session...
        </p>
      </main>
    );
  }

  if (!user) {
    return (
      <Suspense fallback={<PageLoader />}>
        <Auth onLogin={login} />
      </Suspense>
    );
  }

  const renderPage = () => {
    switch (activePage) {
      case "Home":
        return <Dashboard setActivePage={setActivePage} />;

      case "Discover":
        return <Discover />;

      case "Your Library":
        return <YourLibrary />;

      case "AI DJ Studio":
        return <AIDJStudio />;

      case "Lounge":
        return <Lounge />;

      case "Playlists":
        return <Playlists />;

      case "Analytics":
        return <Analytics />;

      case "Favorites":
        return <Favorites />;

      case "Recently Played":
        return <RecentlyPlayed />;

      case "Admin Panel":
        return user.role === "Admin"
          ? <AdminTracks />
          : <Dashboard setActivePage={setActivePage} />;

      default:
        return (
          <section className="placeholder-page">
            <span className="placeholder-icon">✦</span>
            <p className="eyebrow">
              SONARA MUSIC INTELLIGENCE
            </p>
            <h1>{activePage}</h1>
            <p>
              This space is ready for the next part of your music
              experience.
            </p>
            <button
              className="placeholder-button"
              onClick={() => setActivePage("Home")}
            >
              Back to Home
            </button>
          </section>
        );
    }
  };

  return (
    <DashboardLayout
      activePage={activePage}
      setActivePage={setActivePage}
    >
      <div className="sonara-user-bar">
        <span>
          Signed in as <strong>{user.username}</strong>
        </span>

        <button type="button" onClick={logout}>
          Log out
        </button>
      </div>

      <Suspense fallback={<PageLoader />}>
        {renderPage()}
      </Suspense>
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
