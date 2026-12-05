import { useEffect, useMemo, useRef, useState } from "react";
import { deleteRoom, getRoomMessages } from "../api";
import { dayLabel, formatTime } from "./format";

const GROUP_WINDOW_MS = 5 * 60 * 1000;

export default function ChatRoom({ token, user, room, socket, onLeave, onDeleted }) {
  const [messages, setMessages] = useState([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [text, setText] = useState("");
  const [typingUser, setTypingUser] = useState("");
  const [connected, setConnected] = useState(socket.connected);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const bottomRef = useRef(null);
  const inputRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const isTypingRef = useRef(false);

  useEffect(() => {
    document.title = `${room.name} · chatterboxd`;
    return () => {
      document.title = "chatterboxd";
    };
  }, [room.name]);

  useEffect(() => {
    let cancelled = false;

    getRoomMessages(token, room.code)
      .then((history) => {
        if (!cancelled) setMessages(history);
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setHistoryLoaded(true);
      });

    const joinSocketRoom = () => {
      setConnected(true);
      socket.emit("join_room", { code: room.code }, (ack) => {
        if (ack && !ack.ok) setError(ack.error || "Could not join room");
      });
    };

    const handleDisconnect = () => setConnected(false);

    const handleNewMessage = (msg) => {
      if (msg.room_code !== room.code) return;
      if (msg.sender_id !== user.id) setTypingUser("");
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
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

    if (socket.connected) joinSocketRoom();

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
  }, [token, room.code, socket, user.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, typingUser]);

  const items = useMemo(() => {
    const out = [];
    let lastDay = null;
    let prev = null;

    for (const msg of messages) {
      if (msg.system) {
        out.push({ type: "system", key: msg.id, text: msg.text });
        prev = null;
        continue;
      }

      const day = dayLabel(msg.created_at);
      if (day !== lastDay) {
        out.push({ type: "day", key: `day-${msg.id}`, label: day });
        lastDay = day;
        prev = null;
      }

      const grouped =
        prev &&
        prev.sender_id === msg.sender_id &&
        new Date(msg.created_at) - new Date(prev.created_at) < GROUP_WINDOW_MS;

      out.push({ type: "msg", key: msg.id, msg, grouped });
      prev = msg;
    }
    return out;
  }, [messages]);

  function emitTyping(state) {
    if (isTypingRef.current === state) return;
    isTypingRef.current = state;
    socket.emit("typing", { code: room.code, is_typing: state });
  }

  function autoResize(el) {
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }

  function handleInputChange(e) {
    setText(e.target.value);
    autoResize(e.target);
    emitTyping(true);
    clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => emitTyping(false), 1500);
  }

  function sendMessage() {
    const content = text.trim();
    if (!content) return;

    clearTimeout(typingTimeoutRef.current);
    emitTyping(false);

    socket.emit("send_message", { code: room.code, content }, (ack) => {
      if (ack && !ack.ok) setError(ack.error || "Message was not sent");
    });

    setText("");
    if (inputRef.current) inputRef.current.style.height = "";
  }

  function handleSubmit(e) {
    e.preventDefault();
    sendMessage();
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      sendMessage();
    }
  }

  async function handleCopyCode() {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked outside HTTPS
    }
  }

  async function handleDeleteRoom() {
    setError("");
    setDeleting(true);
    try {
      await deleteRoom(token, room.code);
      onDeleted(room.code);
    } catch (err) {
      setError(err.message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const hasMessages = messages.some((m) => !m.system);

  return (
    <div className="chat">
      <header className="chat-top">
        <div className="chat-top-left">
          <button type="button" className="back-btn" onClick={onLeave}>
            Back
          </button>
          <div className="chat-heading">
            <h1 className="chat-title">{room.name}</h1>
            <span className={`status ${connected ? "is-live" : "is-down"}`}>
              {connected ? "Connected" : "Reconnecting"}
            </span>
          </div>
        </div>

        <div className="code-chip">
          <span className="code-chip-value" title="Room code">
            {room.code}
          </span>
          <button type="button" className="btn btn-small btn-outline" onClick={handleCopyCode}>
            {copied ? "Copied" : "Copy code"}
          </button>
          {confirmDelete ? (
            <>
              <button
                type="button"
                className="btn btn-small btn-danger"
                onClick={handleDeleteRoom}
                disabled={deleting}
              >
                {deleting ? "Deleting" : "Confirm"}
              </button>
              <button
                type="button"
                className="btn btn-small btn-outline"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn btn-small btn-danger-outline"
              onClick={() => setConfirmDelete(true)}
            >
              Delete
            </button>
          )}
        </div>
      </header>

      <div className="transcript">
        <div className="transcript-inner">
          {error && (
            <p className="form-error" role="alert">
              <span>{error}</span>
              <button type="button" className="text-btn" onClick={() => setError("")}>
                Dismiss
              </button>
            </p>
          )}

          {!historyLoaded ? (
            <p className="sys-line">Loading conversation</p>
          ) : !hasMessages ? (
            <div className="chat-empty">
              <p className="chat-empty-title">Nobody has said anything yet.</p>
              <p>Send this code to the person you want to talk to.</p>
              <span className="big-code">{room.code}</span>
              <button type="button" className="btn btn-outline" onClick={handleCopyCode}>
                {copied ? "Copied" : "Copy code"}
              </button>
            </div>
          ) : null}

          {items.map((item) => {
            if (item.type === "day") {
              return (
                <div key={item.key} className="day-rule">
                  {item.label}
                </div>
              );
            }

            if (item.type === "system") {
              return (
                <p key={item.key} className="sys-line">
                  {item.text}
                </p>
              );
            }

            const { msg, grouped } = item;
            const isMine = msg.sender_id === user.id;

            return (
              <div
                key={item.key}
                className={`msg ${isMine ? "msg-mine" : "msg-theirs"} ${grouped ? "is-grouped" : ""}`}
                title={formatTime(msg.created_at)}
              >
                {!grouped && (
                  <div className="msg-meta">
                    <span className="msg-author">{isMine ? "You" : msg.sender_username}</span>
                    <span className="msg-time">{formatTime(msg.created_at)}</span>
                  </div>
                )}
                <div className="msg-body">{msg.content}</div>
              </div>
            );
          })}

          <div ref={bottomRef} />
        </div>
      </div>

      <div className="composer-wrap">
        <form className="composer" onSubmit={handleSubmit}>
          <div className="typing-line" aria-live="polite">
            {typingUser ? `${typingUser} is typing` : ""}
          </div>
          <div className="composer-row">
            <textarea
              ref={inputRef}
              className="composer-input"
              rows={1}
              value={text}
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              placeholder="Write a message"
              aria-label="Message"
              autoFocus
            />
            <button type="submit" className="btn btn-primary" disabled={!text.trim()}>
              Send
            </button>
          </div>
          <p className="composer-hint">
            <kbd>Enter</kbd> to send, <kbd>Shift</kbd> + <kbd>Enter</kbd> for a new line
          </p>
        </form>
      </div>
    </div>
  );
}