
const FEEDBACK_EVENT = "sonara:track-feedback-changed";

export function notifyTrackFeedbackChanged(trackId, rating) {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new CustomEvent(FEEDBACK_EVENT, {
      detail: {
        trackId: String(trackId),
        rating: rating || null,
      },
    })
  );
}

export { FEEDBACK_EVENT };
