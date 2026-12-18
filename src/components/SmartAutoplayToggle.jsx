import { useMusic } from "../context/useMusic";
import { Sparkles } from "lucide-react";
import "./SmartAutoplayToggle.css";

export default function SmartAutoplayToggle() {
  const { smartAutoplay, setSmartAutoplay } = useMusic();

  return (
    <button
      type="button"
      className={`smart-autoplay-toggle ${
        smartAutoplay ? "active" : ""
      }`}
      onClick={() => setSmartAutoplay((previous) => !previous)}
      aria-pressed={smartAutoplay}
      title="Toggle Smart Autoplay"
    >
      <Sparkles size={17} />

      <span>AI Autoplay</span>

      <span className="smart-autoplay-status">
        {smartAutoplay ? "ON" : "OFF"}
      </span>
    </button>
  );
}