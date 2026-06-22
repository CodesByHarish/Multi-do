require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors'); // Import CORS
const http = require('http'); // Required to pair Express with Socket.io
const { Server } = require('socket.io'); // Import the Socket.io Server class

const app = express();

// Enable CORS so your React frontend (port 5173) can talk to this backend
app.use(cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE"]
}));

app.use(express.json());

// Create an HTTP server instance using our Express application wrapper
const server = http.createServer(app);

// Initialize Socket.io on our server wrapper with CORS handling rules
const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173",
        methods: ["GET", "POST", "PUT", "DELETE"]
    }
});

// Database Connection Checklist
mongoose.connect(process.env.MONGODB_URI)
    .then(() => console.log('Successfully connected to MongoDB! 🎉'))
    .catch((err) => console.error('Database connection error ❌:', err));

// Routes Configuration
app.use('/api/auth', require('./routes/auth'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/groups', require('./routes/groups'));

// ==========================================
// REAL-TIME WEBSOCKET ENGINE (Socket.io)
// ==========================================
io.on('connection', (socket) => {
    console.log(`User connected to live sync: ${socket.id}`);

    // Allow a user to join a specific shared workspace room
    socket.on('join_group', (groupId) => {
        socket.join(groupId);
        console.log(`User joined workspace group: ${groupId}`);
    });

    // Listen for updates and broadcast them immediately
    socket.on('task_change', (groupId) => {
        // Broadcast a ping message ONLY to other active users in this specific group room
        socket.to(groupId).emit('refresh_tasks');
    });

    socket.on('disconnect', () => {
        console.log('User disconnected from live sync');
    });
});

// Global Application Fallback Home Path
app.get('/', (req, res) => {
    res.send('Multi Do Server is running and connected to DB!');
});

// IMPORTANT: Change app.listen to server.listen so Socket.io routes work!
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
    console.log(`Server happily running on port ${PORT}`);
});