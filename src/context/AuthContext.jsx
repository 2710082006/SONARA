import { useCallback, useEffect, useState } from "react";
import AuthContext from "./authContextObject";
import api from "../services/api";
import { connectSocket, disconnectSocket } from "../services/socket";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function restoreSession() {
      try {
        let token = localStorage.getItem("sonara_token");

        // If the access token is missing, try restoring it using the refresh cookie.
        if (!token) {
          const refreshResponse = await api.post("/auth/refresh", {});
          token = refreshResponse.data?.accessToken;

          if (!token) {
            throw new Error("Access token missing from refresh response.");
          }

          localStorage.setItem("sonara_token", token);
        }

        // api.js can refresh an expired token and retry this request.
        const response = await api.get("/auth/me");
        const restoredUser = response.data?.user;

        if (!restoredUser) {
          throw new Error("User details missing from session response.");
        }

        if (!cancelled) {
          localStorage.setItem("sonara_user", JSON.stringify(restoredUser));
          setUser(restoredUser);
          connectSocket();
        }
      } catch (error) {
        console.error(
          "SONARA session restore failed:",
          error.response?.status,
          error.response?.data || error.message
        );

        if (!cancelled) {
          localStorage.removeItem("sonara_token");
          localStorage.removeItem("sonara_user");
          disconnectSocket();
          setUser(null);
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    }

    restoreSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback((authenticatedUser) => {
    localStorage.setItem(
      "sonara_user",
      JSON.stringify(authenticatedUser)
    );

    setUser(authenticatedUser);
    connectSocket();
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } catch (error) {
      console.error("Logout request failed:", error.message);
    } finally {
      localStorage.removeItem("sonara_token");
      localStorage.removeItem("sonara_user");
      disconnectSocket();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authLoading,
        isAuthenticated: Boolean(user),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
