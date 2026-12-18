import { useState } from "react";
import LoungeContext from "./loungeContextObject";

export function LoungeProvider({ children }) {
  const [activeLounge, setActiveLounge] = useState(null);

  return (
    <LoungeContext.Provider value={{ activeLounge, setActiveLounge }}>
      {children}
    </LoungeContext.Provider>
  );
}