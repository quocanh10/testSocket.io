require("dotenv").config();
const http = require("http");
const express = require("express");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();
app.use(cors({ origin: process.env.CORS_ORIGIN, credentials: true }));
app.get("/", (_, res) => res.send("Socket server OK"));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: process.env.CORS_ORIGIN, credentials: true },
  transports: ["websocket", "polling"],
});

// (demo) nhớ user đang online để show presence đơn giản
const onlineUsers = new Map(); // userId -> Set<socketId>

io.use((socket, next) => {
  const userId = socket.handshake.auth?.userId;
  if (!userId) return next(new Error("userId required"));
  socket.data.userId = String(userId);
  next();
});

io.on("connection", (socket) => {
  const userId = socket.data.userId;
  // join phòng cá nhân để nhận tin riêng
  socket.join(`user:${userId}`);

  // đánh dấu online
  if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
  onlineUsers.get(userId).add(socket.id);

  // thông báo mọi người (demo)
  io.emit("presence:update", {
    userId,
    online: true,
    onlineCount: onlineUsers.size,
  });

  console.log(`✅ ${userId} connected: ${socket.id}`);

  // nhận gửi tin 1:1
  socket.on("message:send", ({ to, content }) => {
    if (!to || !content?.trim()) return;
    const msg = {
      id: Date.now().toString(),
      from: userId,
      to: String(to),
      content: String(content),
      created_at: new Date().toISOString(),
    };
    // gửi cho người nhận
    io.to(`user:${to}`).emit("message:new", msg);
    // phản hồi cho người gửi (để đảm bảo state đồng bộ)
    io.to(`user:${userId}`).emit("message:new", msg);
  });

  socket.on("typing", ({ to, isTyping }) => {
    socket
      .to(`user:${to}`)
      .emit("typing", { from: userId, isTyping: !!isTyping });
  });

  socket.on("disconnect", () => {
    const set = onlineUsers.get(userId);
    if (set) {
      set.delete(socket.id);
      if (set.size === 0) {
        onlineUsers.delete(userId);
        io.emit("presence:update", {
          userId,
          online: false,
          onlineCount: onlineUsers.size,
        });
      }
    }
    console.log(`❌ ${userId} disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 8080;
server.listen(PORT, () => console.log(`Socket server on :${PORT}`));
