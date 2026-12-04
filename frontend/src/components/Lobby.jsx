import { useEffect, useState } from "react";
import { createRoom, getMyRooms, joinRoom } from "../api";

export default function Lobby({ token, user, onEnterRoom, onLogout }) {
  const [roomName, setRoomName] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [rooms, setRooms] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getMyRooms(token)
      .then((list) => {
        if (!cancelled) setRooms(list);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleCreateRoom(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const room = await createRoom(token, roomName.trim() || "Private Chat");
      onEnterRoom(room);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleJoinRoom(e) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setError("");
    setLoading(true);
    try {
      const room = await joinRoom(token, joinCode.trim().toUpperCase());
      onEnterRoom(room);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card lobby-card">
      <div className="header-row">
        <div>
          <h1>Chat Lobby</h1>
          <p className="muted">
            Signed in as <strong>{user.username}</strong>
          </p>
        </div>
        <button className="btn secondary" onClick={onLogout}>
          Logout
        </button>
      </div>

      {error && <div className="error-box">{error}</div>}

      <div className="lobby-grid">
        <form onSubmit={handleCreateRoom} className="panel stack">
          <h2>Create a Room</h2>
          <p className="muted">Generate a code to share with someone.</p>
          <input
            type="text"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            placeholder="Room name (optional)"
            maxLength={100}
          />
          <button type="submit" className="btn primary" disabled={loading}>
            Create Room
          </button>
        </form>

        <form onSubmit={handleJoinRoom} className="panel stack">
          <h2>Join with Code</h2>
          <p className="muted">Enter a room code shared by your friend.</p>
          <input
            type="text"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="e.g. A7K9Q2"
            maxLength={12}
            required
          />
          <button type="submit" className="btn primary" disabled={loading}>
            Join Room
          </button>
        </form>
      </div>

      {rooms.length > 0 && (
        <div className="recent-rooms">
          <h2>Your Rooms</h2>
          <div className="room-list">
            {rooms.map((room) => (
              <button
                key={room.id}
                className="room-item"
                onClick={() => onEnterRoom(room)}
              >
                <span className="room-name">{room.name}</span>
                <span className="code-badge">{room.code}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}