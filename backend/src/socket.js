const socketIo = require('socket.io');

let io;

const initSocket = (server) => {
    io = socketIo(server, {
        cors: {
            origin: "*", // Allow all for dev, restrict in prod
            methods: ["GET", "POST"]
        }
    });

    io.on('connection', (socket) => {
        console.log('SOCKET: New client connected:', socket.id);

        socket.on('join-room', (roomId, userId) => {
            socket.join(roomId);
            const clients = io.sockets.adapter.rooms.get(roomId);
            const numClients = clients ? clients.size : 0;
            console.log(`SOCKET: User ${userId} (${socket.id}) joined room ${roomId}. Total clients: ${numClients}`);

            socket.to(roomId).emit('user-connected', userId);
        });

        socket.on('call-user', (data) => {
            console.log(`SOCKET: Call offer from ${data.from} to ${data.userToCall}`);
            socket.to(data.userToCall).emit('call-made', {
                offer: data.offer,
                socket: socket.id
            });
        });

        socket.on('make-answer', (data) => {
            console.log(`SOCKET: Call answer from ${socket.id} to ${data.to}`);
            socket.to(data.to).emit('answer-made', {
                answer: data.answer,
                socket: socket.id
            });
        });

        // Simple Peer Signaling Events
        socket.on('signal', (data) => {
            // data = { room, signal, mediaState }
            socket.to(data.room).emit('signal', {
                signal: data.signal,
                from: socket.id,
                mediaState: data.mediaState // Relay initial state if provided
            });
        });

        // Media Toggle Events (Camera/Mic)
        socket.on('toggle-media', (data) => {
            // data = { room, type: 'video'|'audio', isEnabled: boolean }
            console.log(`SOCKET: Media toggle from ${socket.id}: ${data.type} is ${data.isEnabled}`);
            socket.to(data.room).emit('remote-media-state', {
                id: socket.id,
                type: data.type,
                isEnabled: data.isEnabled
            });
        });

        // --- Chat Events ---
        socket.on('join_chat', (userId) => {
            socket.join(userId); // Join a room named after the User ID (for private messaging)
            console.log(`User ${userId} joined their private chat room`);
        });

        socket.on('send_message', async (data) => {
            // data = { sender, receiver, message, senderModel, receiverModel }
            console.log(`[Socket] Message received from ${data.sender} to ${data.receiver}: ${data.message}`);
            try {
                // 1. Unsure persistence
                const Message = require('./models/Message');
                const savedMsg = await Message.create({
                    sender: data.sender,
                    receiver: data.receiver,
                    message: data.message,
                    senderModel: data.senderModel || 'User',
                    receiverModel: data.receiverModel || 'User',
                    timestamp: new Date()
                });

                console.log(`[Socket] Message saved: ${savedMsg._id}`);

                // 2. Emit to Receiver (if online/joined their room)
                io.to(data.receiver).emit('receive_message', savedMsg);
                console.log(`[Socket] Emitted to room ${data.receiver}`);

                // 3. Emit back to Sender (optional, for confirmation/updates)
                socket.emit('message_sent', savedMsg);

            } catch (err) {
                console.error("Chat Error:", err);
            }
        });

        // Typing Indicators
        socket.on('typing', (data) => {
            // data = { to }
            socket.to(data.to).emit('display_typing', { from: socket.id });
        });

        socket.on('stop_typing', (data) => {
            // data = { to }
            socket.to(data.to).emit('hide_typing', { from: socket.id });
        });

        // Read Receipts (Real-time update)
        socket.on('mark_read', (data) => {
            // data = { to, from } (Notify 'to' user that 'from' (me) read their messages)
            // Ideally we shouldn't trust 'from' from client, but for socket it's ok for notification
            socket.to(data.to).emit('messages_marked_read', { by: socket.id });
        });

        socket.on('disconnect', () => {
            console.log('Client disconnected:', socket.id);
        });
    });

    return io;
};

const getIo = () => {
    if (!io) {
        throw new Error("Socket.io not initialized!");
    }
    return io;
};

module.exports = { initSocket, getIo };
