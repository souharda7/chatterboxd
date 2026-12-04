import { useEffect, useState } from "react";
import { getCurrentUser } from "./api";
import { createSocket } from "./socket";
import AuthForm from "./components/AuthForm";
import Lobby from "./components/Lobby";
import ChatRoom from "./components/ChatRoom";
import "./App.css";

export default function App() {
  // Using sessionStorage lets you log in as two different users in two browser tabs.
  // Switch to localStorage if you want a single login shared across all tabs.
  const [token, setToken] = useState(() => sessionStorage.getItem("token") || "");
  const [user, setUser] = useState(null);
  const [activeRoom, setActiveRoom] = useState(null);
  const [socket, setSocket] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(token));

  // Verify saved token on page reload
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

  // Connect Socket.IO once authenticated; disconnect on logout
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
    setActiveRoom(null);
    setUser(null);
    setToken("");
  }

  if (checkingAuth) {
    return (
      <div className="app-shell">
        <div className="card auth-card">
          <p className="muted">Restoring session...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {!user ? (
        <AuthForm onAuthSuccess={handleAuthSuccess} />
      ) : activeRoom && socket ? (
        <ChatRoom
          token={token}
          user={user}
          room={activeRoom}
          socket={socket}
          onLeave={() => setActiveRoom(null)}
        />
      ) : (
        <Lobby
          token={token}
          user={user}
          onEnterRoom={(room) => setActiveRoom(room)}
          onLogout={handleLogout}
        />
      )}
    </div>
  );
}