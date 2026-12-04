import { useEffect, useState } from "react";
import { getCurrentUser } from "./api";
import { createSocket } from "./socket";
import { useTheme } from "./theme";
import AuthForm from "./components/AuthForm";
import Workspace from "./components/Workspace";
import Wordmark from "./components/Wordmark";
import "./App.css";

export default function App() {
  const { theme, toggleTheme } = useTheme();
  const [token, setToken] = useState(() => sessionStorage.getItem("token") || "");
  const [user, setUser] = useState(null);
  const [socket, setSocket] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(token));

  useEffect(() => {
    if (!token || user) {
      setCheckingAuth(false);
      return;
    }

    let cancelled = false;
    setCheckingAuth(true);

    getCurrentUser(token)
      .then((u) => {
        if (!cancelled) setUser(u);
      })
      .catch(() => {
        if (!cancelled) {
          sessionStorage.removeItem("token");
          setToken("");
          setUser(null);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, user]);

  useEffect(() => {
    if (!token || !user) return;

    const s = createSocket(token);
    setSocket(s);

    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [token, user]);

  function handleAuthSuccess({ access_token, user: authedUser }) {
    sessionStorage.setItem("token", access_token);
    setToken(access_token);
    setUser(authedUser);
    setCheckingAuth(false);
  }

  function handleLogout() {
    sessionStorage.removeItem("token");
    setUser(null);
    setToken("");
  }

  if (checkingAuth) {
    return (
      <div className="splash">
        <Wordmark size="lg" />
        <p className="splash-note">Restoring your session</p>
      </div>
    );
  }

  if (!user) {
    return (
      <AuthForm
        onAuthSuccess={handleAuthSuccess}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
  }

  return (
    <Workspace
      token={token}
      user={user}
      socket={socket}
      theme={theme}
      onToggleTheme={toggleTheme}
      onLogout={handleLogout}
    />
  );
}