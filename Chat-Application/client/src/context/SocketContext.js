import React, { createContext, useContext, useEffect, useState } from 'react';
import io from 'socket.io-client';
import { useAuth } from './AuthContext';

const SocketContext = createContext(null);

export const useSocket = () => {
  const context = useContext(SocketContext);
  // Context will always exist if SocketProvider wraps the component
  // The value can be null (when socket is not connected yet), which is fine
  // Only throw error if context is undefined (meaning SocketProvider is not wrapping)
  if (context === undefined) {
    throw new Error('useSocket must be used within SocketProvider');
  }
  return context; // This can be null, which is expected
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const { user, isAuthenticated } = useAuth();

  useEffect(() => {
    let newSocket = null;
    
    if (isAuthenticated && user && user.id) {
      newSocket = io(process.env.REACT_APP_SERVER_URL || 'http://localhost:5000', {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionAttempts: 5
      });

      // Buffer early messages until the Chat page attaches listeners.
      // This avoids missing the first message due to listener registration timing.
      newSocket._receiveMessageBuffer = [];
      newSocket._bufferReceiveMessages = true;
      newSocket.on('receive-message', (data) => {
        if (!newSocket._bufferReceiveMessages) return;
        try {
          newSocket._receiveMessageBuffer.push(data);
          if (newSocket._receiveMessageBuffer.length > 100) {
            newSocket._receiveMessageBuffer.shift();
          }
        } catch {
          // ignore
        }
      });

      newSocket.on('connect', () => {
        console.log('Socket connected');
        if (user.id) {
          newSocket.emit('user-online', user.id);
        }
      });

      newSocket.on('disconnect', (reason) => {
        console.log('Socket disconnected:', reason);
        // Only emit offline if it's not a manual disconnect
        if (reason === 'io server disconnect' || reason === 'transport close') {
          // Server disconnected, will reconnect automatically
        }
      });

      newSocket.on('reconnect', () => {
        console.log('Socket reconnected');
        if (user.id) {
          newSocket.emit('user-online', user.id);
        }
      });

      newSocket.on('error', (error) => {
        console.error('Socket error:', error);
      });

      setSocket(newSocket);
    }

    return () => {
      if (newSocket) {
        newSocket.close();
        setSocket(null);
      }
    };
  }, [isAuthenticated, user?.id]);

  // Always provide a value (can be null)
  return (
    <SocketContext.Provider value={socket}>
      {children}
    </SocketContext.Provider>
  );
};

