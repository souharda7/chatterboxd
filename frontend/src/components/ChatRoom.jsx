import { useEffect, useRef, useState } from "react";
import { getRoomMessages } from "../api";

export default function ChatRoom({ token, user, room, socket, onLeave }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [typingUser, setTypingUser] = useState("");
  const [connected, setConnected] = useState(socket.connected);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const bottomRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    // 1. Load saved chat history from Postgres
    getRoomMessages(token, room.code)
      .then((history) => {
        if (!cancelled) setMessages(history);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      });

    // 2. Join the Socket.IO room (and rejoin automatically on reconnect)
    const joinSocketRoom = () => {
      setConnected(true);
      socket.emit("join_room", { code: room.code }, (ack) => {
        if (ack && !ack.ok) {
          setError(ack.error || "Could not join room");
        }
      });
    };

    const handleDisconnect = () => setConnected(false);

    const handleNewMessage = (msg) => {
      if (msg.room_code !== room.code) return;
      setMessages((prev) =>
        prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
      );
    };

    const handleSystemMessage = (evt) => {
      if (evt.room_code !== room.code) return;
      setMessages((prev) => [
        ...prev,
        { id: `sys-${Date.now()}-${Math.random()}`, system: true, text: evt.text },
      ]);
    };

    const handleUserTyping = ({ username, is_typing }) => {
      setTypingUser(is_typing ? username : "");
    };

    socket.on("connect", joinSocketRoom);
    socket.on("disconnect", handleDisconnect);
    socket.on("new_message", handleNewMessage);
    socket.on("system_message", handleSystemMessage);
    socket.on("user_typing", handleUserTyping);

    if (socket.connected) {
      joinSocketRoom();
    }

    return () => {
      cancelled = true;
      clearTimeout(typingTimeoutRef.current);
      socket.emit("leave_room", { code: room.code });
      socket.off("connect", joinSocketRoom);
      socket.off("disconnect", handleDisconnect);
      socket.off("new_message", handleNewMessage);
      socket.off("system_message", handleSystemMessage);
      socket.off("user_typing", handleUserTyping);
    };
  }, [token, room.code, socket]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, typingUser]);

  function handleInputChange(e) {
    setText(e.target.value);
    socket.emit("typing", { code: room.code, is_typing: true });
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("typing", { code: room.code, is_typing: false });
    }, 1200);
  }

  function handleSend(e) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;

    clearTimeout(typingTimeoutRef.current);
    socket.emit("typing", { code: room.code, is_typing: false });

    socket.emit("send_message", { code: room.code, content }, (ack) => {
      if (ack && !ack.ok) {
        setError(ack.error || "Failed to send message");
      }
    });
    setText("");
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked in some non-HTTPS contexts
    }
  }

  return (
    <div className="card chat-card">
      <div className="chat-header">
        <div className="chat-header-left">
          <button className="btn secondary" onClick={onLeave}>
            ← Lobby
          </button>
          <div>
            <h2>{room.name}</h2>
            <span className={`status ${connected ? "online" : "offline"}`}>
              {connected ? "● Live" : "○ Reconnecting..."}
            </span>
          </div>
        </div>

        <div className="share-box">
          <span className="muted">Room Code:</span>
          <strong className="code-badge">{room.code}</strong>
          <button className="btn secondary small" onClick={handleCopyCode}>
            {copied ? "Copied!" : "Copy"}
          </button>
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}

      <div className="messages-area">
        {messages.length === 0 && (
          <p className="empty-state">
            No messages yet. Share code <strong>{room.code}</strong> to start chatting!
          </p>
        )}

        {messages.map((msg) => {
          if (msg.system) {
            return (
              <div key={msg.id} className="system-msg">
                {msg.text}
              </div>
            );
          }

          const isMine = msg.sender_id === user.id;
          const time = new Date(msg.created_at).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });

          return (
            <div key={msg.id} className={`msg-row ${isMine ? "mine" : "theirs"}`}>
              <div className="msg-bubble">
                {!isMine && <div className="msg-sender">{msg.sender_username}</div>}
                <div className="msg-text">{msg.content}</div>
                <div className="msg-time">{time}</div>
              </div>
            </div>
          );
        })}

        {typingUser && (
          <div className="typing-indicator">{typingUser} is typing...</div>
        )}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={handleSend} className="chat-input-row">
        <input
          type="text"
          value={text}
          onChange={handleInputChange}
          placeholder="Type a message..."
          autoFocus
        />
        <button type="submit" className="btn primary" disabled={!text.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}