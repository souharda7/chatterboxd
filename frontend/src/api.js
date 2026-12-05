export const API_URL = (
  import.meta.env.VITE_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

async function request(path, { method = "GET", body, token } = {}) {
    const headers = { 'Content-Type': 'application/json' };
    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }
    const res = await fetch (`${API_URL}${path}`, {
        method,
        headers,
        body: body ? JSON.stringify(body) : undefined,
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
        const detail = Array.isArray(data.detail) ? data.detail.map((d) => d.msg).join(", "): data.detail || `Request failed (${res.status})`;
        throw new Error(detail); 
    }
    return data;
}

export function registerUser(username, password) {
  return request("/api/auth/register", {
    method: "POST",
    body: { username, password },
  });
}

export async function loginUser(username, password) {
  const body = new URLSearchParams({ username, password });
  const res = await fetch(`${API_URL}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((d) => d.msg).join(", ")
      : data.detail || `Request failed (${res.status})`;
    throw new Error(detail);
  }
  return data;
}

export function getCurrentUser(token) {
  return request("/api/auth/me", { token });
}

export function createRoom(token, name = "Private Chat") {
  return request("/api/rooms", {
    method: "POST",
    body: { name },
    token,
  });
}

export function joinRoom(token, code) {
  return request("/api/rooms/join", {
    method: "POST",
    body: { code },
    token,
  });
}

export function getMyRooms(token) {
  return request("/api/rooms", { token });
}

export function getRoomMessages(token, code) {
  return request(`/api/rooms/${encodeURIComponent(code)}/messages`, { token });
}

export function deleteRoom(token, code) {
  return request(`/api/rooms/${encodeURIComponent(code)}`, {
    method: "DELETE",
    token,
  });
}