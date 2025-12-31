const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');
const chatRoutes = require('./routes/chats');
const messageRoutes = require('./routes/messages');
const uploadRoutes = require('./routes/upload');
const Chat = require('./models/Chat');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/chat-application', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB Connected'))
.catch(err => console.error('MongoDB connection error:', err));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/messages', messageRoutes);
app.use('/api/upload', uploadRoutes);

// Socket.IO Connection Handling
const activeUsers = new Map(); // userId -> socketId

io.on('connection', (socket) => {
  // User joins with their userId
  socket.on('user-online', (userId) => {
    if (userId) {
      activeUsers.set(userId, socket.id);
      socket.userId = userId;
      // Personal room so server can push events even before the client joins chat rooms
      socket.join(`user:${userId}`);
      io.emit('user-status-change', { userId, status: 'online' });
      console.log('User online:', userId);
    }
  });

  // Join a chat room
  socket.on('join-chat', (chatId) => {
    socket.join(chatId);
  });

  // Leave a chat room
  socket.on('leave-chat', (chatId) => {
    socket.leave(chatId);
  });

  // Send message
  socket.on('send-message', async (data) => {
    const { chatId, message, senderId, isEncrypted } = data;
    // Emit to all users in the chat room (including sender for confirmation)
    io.to(chatId).emit('receive-message', {
      chatId,
      message,
      senderId,
      isEncrypted,
      timestamp: new Date()
    });

    // Also emit to each participant's personal room to avoid missing the first message
    // when the receiver hasn't joined the chat room yet.
    try {
      if (chatId) {
        const chat = await Chat.findById(chatId).select('participants').lean();
        const participants = Array.isArray(chat?.participants) ? chat.participants : [];
        participants.forEach((pid) => {
          const idStr = pid?.toString?.() || String(pid);
          io.to(`user:${idStr}`).emit('receive-message', {
            chatId,
            message,
            senderId,
            isEncrypted,
            timestamp: new Date()
          });
        });
      }
    } catch (err) {
      console.error('Error emitting personal-room receive-message:', err);
    }
  });

  // Typing indicator
  socket.on('typing-start', (data) => {
    socket.to(data.chatId).emit('typing', {
      userId: data.userId,
      userName: data.userName,
      chatId: data.chatId
    });
  });

  socket.on('typing-stop', (data) => {
    socket.to(data.chatId).emit('typing-stopped', {
      userId: data.userId,
      chatId: data.chatId
    });
  });

  // Disconnect
  socket.on('disconnect', (reason) => {
    if (socket.userId) {
      activeUsers.delete(socket.userId);
      // Only emit offline and log for manual disconnects
      if (reason === 'io client disconnect') {
        io.emit('user-status-change', { userId: socket.userId, status: 'offline' });
        console.log('User offline:', socket.userId);
      }
      // Don't log: transport close, ping timeout, transport error (these are automatic reconnections)
    }
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = { io };
