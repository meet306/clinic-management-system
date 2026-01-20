import React, { createContext, useState, useRef, useEffect } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../auth/AuthContext';
import toast from 'react-hot-toast';

const SocketContext = createContext();

const SocketProvider = ({ children }) => {
    const { user, isAuthenticated } = useAuth();
    const [socket, setSocket] = useState(null);

    useEffect(() => {
        if (isAuthenticated && user?._id || user?.sub) {
            const userId = user._id || user.sub;
            const newSocket = io(import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000', {
                query: { userId },
                // transports: ['websocket'] // Removed to allow polling fallback
            });

            newSocket.on('connect_error', (err) => {
                console.error("Socket Connection Error:", err);
                // toast.error("Real-time connection failed");
            });

            setSocket(newSocket);

            return () => newSocket.close();
        } else {
            if (socket) {
                socket.close();
                setSocket(null);
            }
        }
    }, [isAuthenticated, user?._id]); // improved dependency

    return (
        <SocketContext.Provider value={{ socket }}>
            {children}
        </SocketContext.Provider>
    );
};

export { SocketProvider, SocketContext };
