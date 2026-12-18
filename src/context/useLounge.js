import { useContext } from "react";
import LoungeContext from "./loungeContextObject";

export function useLounge() {
  const context = useContext(LoungeContext);

  if (!context) {
    throw new Error("useLounge must be used inside LoungeProvider");
  }

  return context;
}