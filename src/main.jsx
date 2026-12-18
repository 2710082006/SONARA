
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import { MusicProvider } from "./pages/MusicContext";
import { LoungeProvider } from "./context/LoungeContext";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <MusicProvider>
      <LoungeProvider>
        <App />
      </LoungeProvider>
    </MusicProvider>
  </StrictMode>
);
