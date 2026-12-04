import { useState } from "react";
import { loginUser, registerUser } from "../api";

export default function AuthForm({ onAuthSuccess }) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const data = isRegister
        ? await registerUser(username, password)
        : await loginUser(username, password);
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card auth-card">
      <h1>{isRegister ? "Create Account" : "Sign In"}</h1>
      <p className="muted">
        {isRegister
          ? "Register to create or join a private chat room."
          : "Log in with your username and password."}
      </p>

      {error && <div className="error-box">{error}</div>}

      <form onSubmit={handleSubmit} className="stack">
        <label className="field">
          <span>Username</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="e.g. alice"
            minLength={3}
            maxLength={50}
            required
          />
        </label>

        <label className="field">
          <span>Password</span>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            minLength={6}
            maxLength={72}
            required
          />
        </label>

        <button type="submit" className="btn primary" disabled={loading}>
          {loading ? "Please wait..." : isRegister ? "Register" : "Login"}
        </button>
      </form>

      <p className="switch-text">
        {isRegister ? "Already have an account?" : "Need an account?"}{" "}
        <button
          type="button"
          className="link-btn"
          onClick={() => {
            setIsRegister((prev) => !prev);
            setError("");
          }}
        >
          {isRegister ? "Sign in" : "Register"}
        </button>
      </p>
    </div>
  );
}