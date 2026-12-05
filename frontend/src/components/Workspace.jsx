import { useEffect, useState } from "react";
import { createRoom, getMyRooms, joinRoom } from "../api";
import { initials, shortDate } from "./format";
import ChatRoom from "./ChatRoom";
import ThemeToggle from "./ThemeToggle";
import Wordmark from "./Wordmark";

export default function Workspace({ token, user, socket, theme, onToggleTheme, onLogout }) {
  const [rooms, setRooms] = useState([]);
  const [roomsLoading, setRoomsLoading] = useState(true);
  const [roomsError, setRoomsError] = useState("");
  const [activeRoom, setActiveRoom] = useState(null);
  const [filter, setFilter] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let cancelled = false;
    getMyRooms(token)
      .then((list) => {
        if (!cancelled) setRooms(list);
      })
      .catch((err) => {
        if (!cancelled) setRoomsError(err.message);
      })
      .finally(() => {
        if (!cancelled) setRoomsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!socket) return;

    const handleRoomDeleted = ({ code, deleted_by }) => {
      setRooms((prev) => prev.filter((r) => r.code !== code));
      if (activeRoom?.code === code) {
        setActiveRoom(null);
        if (deleted_by && deleted_by !== user.username) {
          setNotice(`"${activeRoom.name}" was deleted by ${deleted_by}.`);
        }
      }
    };

    socket.on("room_deleted", handleRoomDeleted);
    return () => {
      socket.off("room_deleted", handleRoomDeleted);
    };
  }, [socket, activeRoom, user.username]);

  function openRoom(room) {
    setNotice("");
    setRooms((prev) => (prev.some((r) => r.id === room.id) ? prev : [room, ...prev]));
    setActiveRoom(room);
  }

  function handleRoomDeletedLocally(code) {
    setRooms((prev) => prev.filter((r) => r.code !== code));
    setActiveRoom((current) => (current?.code === code ? null : current));
  }

  const query = filter.trim().toLowerCase();
  const visibleRooms = query
    ? rooms.filter(
        (r) => r.name.toLowerCase().includes(query) || r.code.toLowerCase().includes(query)
      )
    : rooms;

  let roomListContent;
  if (roomsLoading) {
    roomListContent = <p className="sidebar-note">Loading rooms</p>;
  } else if (roomsError) {
    roomListContent = <p className="sidebar-note is-error">{roomsError}</p>;
  } else if (rooms.length === 0) {
    roomListContent = (
      <p className="sidebar-note">No rooms yet. Join one with a code or open your own.</p>
    );
  } else if (visibleRooms.length === 0) {
    roomListContent = <p className="sidebar-note">Nothing matches "{filter}".</p>;
  } else {
    roomListContent = visibleRooms.map((room) => {
      const isActive = activeRoom?.id === room.id;
      return (
        <button
          key={room.id}
          type="button"
          className={`room-link ${isActive ? "is-active" : ""}`}
          aria-current={isActive ? "true" : undefined}
          onClick={() => openRoom(room)}
        >
          <span className="room-link-name">{room.name}</span>
          <span className="room-link-meta">
            <span className="mono">{room.code}</span>
            <span>{shortDate(room.created_at)}</span>
          </span>
        </button>
      );
    });
  }

  return (
    <div className={`workspace ${activeRoom ? "has-room" : ""}`}>
      <aside className="sidebar">
        <div className="sidebar-top">
          <Wordmark />
          <button
            type="button"
            className="btn btn-small btn-outline"
            onClick={() => setActiveRoom(null)}
          >
            New chat
          </button>
        </div>

        {rooms.length > 3 && (
          <div className="sidebar-search">
            <input
              className="input input-small"
              type="search"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              placeholder="Search rooms"
              aria-label="Search rooms"
            />
          </div>
        )}

        <div className="sidebar-label">
          <span>Rooms</span>
          {!roomsLoading && <span className="mono">{rooms.length}</span>}
        </div>

        <nav className="room-list" aria-label="Your rooms">
          {roomListContent}
        </nav>

        <div className="sidebar-foot">
          <div className="me">
            <span className="monogram" aria-hidden="true">
              {initials(user.username)}
            </span>
            <span className="me-name">{user.username}</span>
          </div>
          <div className="sidebar-foot-row">
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            <button type="button" className="text-btn" onClick={onLogout}>
              Sign out
            </button>
          </div>
        </div>
      </aside>

      <main className="main">
        {activeRoom ? (
          socket ? (
            <ChatRoom
              key={activeRoom.code}
              token={token}
              user={user}
              room={activeRoom}
              socket={socket}
              onLeave={() => setActiveRoom(null)}
              onDeleted={handleRoomDeletedLocally}
            />
          ) : (
            <p className="main-note">Connecting</p>
          )
        ) : (
          <Home
            token={token}
            onOpenRoom={openRoom}
            notice={notice}
            onDismissNotice={() => setNotice("")}
          />
        )}
      </main>
    </div>
  );
}

function Home({ token, onOpenRoom, notice, onDismissNotice }) {
  const [joinCode, setJoinCode] = useState("");
  const [roomName, setRoomName] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function handleJoin(e) {
    e.preventDefault();
    if (joinCode.length < 4) return;
    setError("");
    setBusy("join");
    try {
      onOpenRoom(await joinRoom(token, joinCode));
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  }

  async function handleCreate(e) {
    e.preventDefault();
    setError("");
    setBusy("create");
    try {
      onOpenRoom(await createRoom(token, roomName.trim() || "Private Chat"));
    } catch (err) {
      setError(err.message);
      setBusy("");
    }
  }

  return (
    <div className="home">
      <div className="home-inner">
        <div>
          <h1 className="home-title">Start a conversation</h1>
          <p className="home-copy">
            Join someone else's room with their code, or open a new one and send yours.
          </p>
        </div>

        {notice && (
          <p className="form-error" role="status">
            <span>{notice}</span>
            <button type="button" className="text-btn" onClick={onDismissNotice}>
              Dismiss
            </button>
          </p>
        )}

        {error && (
          <p className="form-error" role="alert">
            <span>{error}</span>
            <button type="button" className="text-btn" onClick={() => setError("")}>
              Dismiss
            </button>
          </p>
        )}

        <form className="home-section" onSubmit={handleJoin}>
          <label className="home-label" htmlFor="join-code">
            Have a code?
          </label>
          <div className="join-row">
            <input
              id="join-code"
              className="code-input"
              type="text"
              value={joinCode}
              onChange={(e) =>
                setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12))
              }
              placeholder="K7M2P9"
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="submit"
              className="btn btn-primary"
              disabled={Boolean(busy) || joinCode.length < 4}
            >
              {busy === "join" ? "Joining" : "Join"}
            </button>
          </div>
        </form>

        <div className="or-rule">
          <span>or</span>
        </div>

        <form className="home-section" onSubmit={handleCreate}>
          <label className="home-label" htmlFor="room-name">
            Open a new room
          </label>
          <p className="home-help">Name it if you like. You will get a code to share.</p>
          <div className="join-row">
            <input
              id="room-name"
              className="input input-lg"
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Room name (optional)"
              maxLength={100}
            />
            <button type="submit" className="btn btn-outline" disabled={Boolean(busy)}>
              {busy === "create" ? "Creating" : "Create"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}