import { useState } from "react";
import { loginUser, registerUser } from "../api";
import ThemeToggle from "./ThemeToggle";
import Wordmark from "./Wordmark";

export default function AuthForm({ onAuthSuccess, theme, onToggleTheme }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegister = mode === "register";

  function switchMode(next) {
    if (next === mode) return;
    setMode(next);
    setError("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = isRegister
        ? await registerUser(username.trim(), password)
        : await loginUser(username.trim(), password);
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  return (
    <div className="auth">
      <header className="auth-bar">
        <Wordmark />
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </header>

      <div className="auth-body">
        <section className="auth-pitch">
          <h1 className="auth-title">Private chat rooms for two.</h1>
          <p className="auth-copy">
            Create a room and you get a six character code. Send it to one
            person, they join, and you are talking in real time. Messages are
            saved, so the conversation is still there tomorrow.
          </p>

          <div className="preview" aria-hidden="true">
            <div className="preview-head">
              <span>Study group</span>
              <span className="mono">K7M2P9</span>
            </div>
            <div className="preview-body">
              <div className="msg msg-theirs">
                <div className="msg-meta">
                  <span className="msg-author">sam</span>
                  <span className="msg-time">21:04</span>
                </div>
                <div className="msg-body">free to go over the slides tonight?</div>
              </div>
              <div className="msg msg-mine">
                <div className="msg-body">yeah, made a room. code is K7M2P9</div>
              </div>
              <div className="msg msg-theirs">
                <div className="msg-body">in</div>
              </div>
              <div className="typing-line">sam is typing</div>
            </div>
          </div>
        </section>

        <section className="auth-form-side">
          <div className="auth-card">
            <div className="tabs" role="tablist" aria-label="Account">
              <button
                type="button"
                role="tab"
                aria-selected={!isRegister}
                className={`tab ${!isRegister ? "is-active" : ""}`}
                onClick={() => switchMode("login")}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isRegister}
                className={`tab ${isRegister ? "is-active" : ""}`}
                onClick={() => switchMode("register")}
              >
                Create account
              </button>
            </div>

            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="form">
              <div className="field">
                <label className="field-label" htmlFor="username">
                  Username
                </label>
                <input
                  id="username"
                  className="input"
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="username"
                  autoFocus
                  minLength={3}
                  maxLength={50}
                  required
                />
              </div>

              <div className="field">
                <div className="field-row">
                  <label className="field-label" htmlFor="password">
                    Password
                  </label>
                  <button
                    type="button"
                    className="text-btn"
                    onClick={() => setShowPassword((s) => !s)}
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  id="password"
                  className="input"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isRegister ? "new-password" : "current-password"}
                  minLength={6}
                  maxLength={72}
                  required
                />
                {isRegister && <span className="field-hint">At least 6 characters.</span>}
              </div>

              <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
                {loading ? "One moment" : isRegister ? "Create account" : "Sign in"}
              </button>
            </form>

            <p className="auth-note">
              Your username is visible to anyone you share a room with.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}