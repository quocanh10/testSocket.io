"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { io } from "socket.io-client";

let socket; // singleton đơn giản

export default function Home() {
  const [myId, setMyId] = useState("");
  const [peerId, setPeerId] = useState("");
  const [connected, setConnected] = useState(false);

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [typing, setTyping] = useState(null);
  const listRef = useRef(null);
  const url = process.env.NEXT_PUBLIC_SOCKET_URL;

  // auto scroll xuống cuối khi có tin mới
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [messages]);

  const connect = () => {
    if (!myId) return alert("Nhập myId trước");
    if (socket?.connected) socket.disconnect();
    socket = io(url, { transports: ["websocket"], auth: { userId: myId } });

    socket.on("connect", () => setConnected(true));
    socket.on("disconnect", () => setConnected(false));

    socket.on("message:new", (msg) => {
      setMessages((prev) => [...prev, msg]);
    });

    socket.on("typing", ({ from, isTyping }) => {
      setTyping(isTyping ? from : null);
      if (isTyping) setTimeout(() => setTyping(null), 1500);
    });

    socket.on("presence:update", (p) => {
      // optional: hiện onlineCount hoặc user online/offline
      console.log("presence", p);
    });
  };

  const send = () => {
    if (!connected) return alert("Chưa connect");
    if (!peerId) return alert("Nhập peerId");
    if (!input.trim()) return;
    socket.emit("message:send", { to: peerId, content: input });
    setInput("");
  };

  const onInputChange = (e) => {
    setInput(e.target.value);
    if (peerId && socket?.connected) {
      socket.emit("typing", { to: peerId, isTyping: true });
    }
  };

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "320px 1fr",
        height: "100vh",
      }}
    >
      {/* LEFT: cấu hình & danh sách giả lập */}
      <aside style={{ borderRight: "1px solid #ddd", padding: 16 }}>
        <h2 style={{ fontWeight: 700, marginBottom: 8 }}>Mini Chat Test</h2>

        <div style={{ display: "grid", gap: 8 }}>
          <input
            placeholder="myId (vd: 1)"
            value={myId}
            onChange={(e) => setMyId(e.target.value)}
          />
          <button onClick={connect} disabled={!myId} style={{ padding: 8 }}>
            {connected ? "Đã kết nối" : "Kết nối Socket"}
          </button>
          <hr />
          <input
            placeholder="peerId (vd: 2)"
            value={peerId}
            onChange={(e) => setPeerId(e.target.value)}
          />
          <div style={{ fontSize: 12, color: "#666" }}>
            Mở 2 tab, tab 1 dùng myId=1 peerId=2, tab 2 dùng myId=2 peerId=1
          </div>
        </div>
      </aside>

      {/* RIGHT: khung chat */}
      <main style={{ display: "grid", gridTemplateRows: "56px 1fr 64px" }}>
        <div
          style={{
            borderBottom: "1px solid #eee",
            display: "flex",
            alignItems: "center",
            padding: "0 16px",
          }}
        >
          <div style={{ fontWeight: 600 }}>
            Đang chat với: {peerId || "(chưa chọn)"}{" "}
            {typing === peerId ? " • đang nhập..." : ""}
          </div>
        </div>

        <div
          ref={listRef}
          style={{ overflow: "auto", padding: 16, background: "#fafafa" }}
        >
          {messages.map((m) => {
            const mine = m.from === myId;
            return (
              <div
                key={m.id + Math.random()}
                style={{
                  display: "flex",
                  justifyContent: mine ? "flex-end" : "flex-start",
                  marginBottom: 8,
                }}
              >
                <div
                  style={{
                    background: mine ? "#2563eb" : "#e5e7eb",
                    color: mine ? "#fff" : "#111",
                    padding: "8px 12px",
                    borderRadius: 16,
                    maxWidth: 480,
                  }}
                >
                  <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 2 }}>
                    {mine ? "Bạn" : `User ${m.from}`} •{" "}
                    {new Date(m.created_at).toLocaleTimeString()}
                  </div>
                  <div>{m.content}</div>
                </div>
              </div>
            );
          })}
        </div>

        <div
          style={{
            borderTop: "1px solid #eee",
            display: "flex",
            gap: 8,
            padding: 12,
          }}
        >
          <input
            value={input}
            onChange={onInputChange}
            onKeyDown={(e) => e.key === "Enter" && send()}
            placeholder="Nhắn gì đó…"
            style={{
              flex: 1,
              padding: 10,
              borderRadius: 999,
              border: "1px solid #ddd",
              outline: "none",
            }}
          />
          <button onClick={send} style={{ padding: "8px 16px" }}>
            Gửi
          </button>
        </div>
      </main>
    </div>
  );
}
