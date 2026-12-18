
import { useState } from "react";
import api from "../services/api";
import "./Auth.css";

function Auth({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const endpoint = isRegister
        ? "/auth/register"
        : "/auth/login";

      const payload = isRegister
        ? { username, email, password }
        : { email, password };

      const response = await api.post(endpoint, payload);
      const { accessToken, user } = response.data;

      if (!accessToken || !user) {
        throw new Error("Invalid authentication response from server.");
      }

      localStorage.setItem("sonara_token", accessToken);

      // Connect Socket.IO after successful authentication.

      onLogin(user);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-brand-icon">✦</span>
          <span>SONARA</span>
        </div>

        <p className="auth-eyebrow">YOUR MUSIC. YOUR ENERGY.</p>

        <h1>{isRegister ? "Create your account" : "Welcome back."}</h1>

        <p className="auth-subtitle">
          {isRegister
            ? "Join the next generation of music experiences."
            : "Step back into your personal music universe."}
        </p>

        <form onSubmit={handleSubmit}>
          {isRegister && (
            <label className="auth-field">
              Username
              <input
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Choose a username"
                minLength={3}
                maxLength={30}
                autoComplete="username"
                required
              />
            </label>
          )}

          <label className="auth-field">
            Email address
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label className="auth-field">
            Password
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              minLength={8}
              maxLength={72}
              autoComplete={
                isRegister ? "new-password" : "current-password"
              }
              required
            />
          </label>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isRegister
                ? "Create account"
                : "Sign in"}
          </button>
        </form>

        <p className="auth-switch">
          {isRegister
            ? "Already have an account?"
            : "New to SONARA?"}{" "}
          <button
            type="button"
            onClick={() => {
              setIsRegister((previous) => !previous);
              setError("");
            }}
          >
            {isRegister ? "Sign in" : "Create account"}
          </button>
        </p>

        <p className="auth-footer">
          MUSIC INTELLIGENCE · BUILT FOR YOUR MOMENT
        </p>
      </section>
    </main>
  );
}

export default Auth;
