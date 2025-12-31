import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import axios from 'axios';
import ChatSidebar from '../components/ChatSidebar';
import ChatWindow from '../components/ChatWindow';
import ProfileModal from '../components/ProfileModal';
import CreateGroupModal from '../components/CreateGroupModal';

const Chat = () => {
  const { user, logout } = useAuth();
  const socket = useSocket(); // This can be null initially - that's okay
  const [chats, setChats] = useState([]);
  const [selectedChat, setSelectedChat] = useState(null);
  const [messages, setMessages] = useState([]);
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState(new Set());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchChats();
      fetchUsers();
      setLoading(false);
    }
  }, [user]);

  // Join all chat rooms so we can receive realtime messages/notifications
  // even when a chat is not currently open.
  useEffect(() => {
    if (!socket) return;

    const joinAllRooms = () => {
      (chats || []).forEach((c) => {
        if (c && c._id) {
          socket.emit('join-chat', c._id);
        }
      });
    };

    joinAllRooms();
    socket.on('connect', joinAllRooms);

    return () => {
      socket.off('connect', joinAllRooms);
    };
  }, [socket, chats]);

  useEffect(() => {
    // Register listeners as soon as we have a socket instance.
    // Waiting for `socket.connected` can miss the initial connect and never attach listeners.
    if (socket) {
      const handleUserStatusChange = ({ userId, status }) => {
        if (userId) {
          setOnlineUsers(prev => {
            const newSet = new Set(prev);
            if (status === 'online') {
              newSet.add(userId);
            } else {
              newSet.delete(userId);
            }
            return newSet;
          });
        }
      };

      const handleReceiveMessage = async (data) => {
        if (data && data.chatId) {
          if (data.chatId === selectedChat?._id) {
            // If viewing this chat, refresh messages to get the saved message from database
            await fetchMessages(data.chatId);
          } else {
            // Show notification for other chats
            addNotification(data);
          }
          // Refresh chat list to update last message preview
          fetchChats();
        }
      };

      // Drain any buffered messages captured by SocketProvider before this effect attached.
      try {
        const buffered = Array.isArray(socket._receiveMessageBuffer) ? [...socket._receiveMessageBuffer] : [];
        if (Array.isArray(socket._receiveMessageBuffer)) socket._receiveMessageBuffer.length = 0;
        socket._bufferReceiveMessages = false;
        buffered.forEach((evt) => {
          // Fire and forget; preserves ordering best-effort
          handleReceiveMessage(evt);
        });
      } catch {
        // ignore
      }

      socket.on('user-status-change', handleUserStatusChange);
      socket.on('receive-message', handleReceiveMessage);

      return () => {
        socket.off('user-status-change', handleUserStatusChange);
        socket.off('receive-message', handleReceiveMessage);
      };
    }
  }, [socket, selectedChat?._id]);

  const fetchChats = async () => {
    try {
      const response = await axios.get('/api/chats');
      // Sort chats by unread count first, then by last message time
      const sortedChats = (response.data.chats || []).sort((a, b) => {
        // Get unread counts
        const unreadA = notifications.filter(n => n.chatId === a._id).length;
        const unreadB = notifications.filter(n => n.chatId === b._id).length;
        
        // If one has unread messages and other doesn't, prioritize unread
        if (unreadA > 0 && unreadB === 0) return -1;
        if (unreadA === 0 && unreadB > 0) return 1;
        
        // Otherwise sort by last message time
        const timeA = a.lastMessageTime || a.updatedAt || a.createdAt;
        const timeB = b.lastMessageTime || b.updatedAt || b.createdAt;
        return new Date(timeB) - new Date(timeA);
      });
      setChats(sortedChats);
    } catch (error) {
      console.error('Error fetching chats:', error);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await axios.get('/api/users/search');
      setUsers(response.data.users || []);
    } catch (error) {
      console.error('Error fetching users:', error);
    }
  };

  const fetchMessages = async (chatId) => {
    if (!chatId) return;
    try {
      const response = await axios.get(`/api/messages/chat/${chatId}`);
      // Messages are already sorted oldest first from server
      setMessages(response.data.messages || []);
    } catch (error) {
      console.error('Error fetching messages:', error);
      // If chat not found, show empty messages
      if (error.response?.status === 404) {
        setMessages([]);
      }
    }
  };

  const handleSelectChat = async (chat) => {
    if (!chat || !chat._id) return;
    setSelectedChat(chat);
    // Fetch messages immediately to show chat history
    await fetchMessages(chat._id);
    if (socket && socket.connected) {
      socket.emit('join-chat', chat._id);
    }
    // Remove notifications for this chat
    setNotifications(prev => prev.filter(n => n.chatId !== chat._id));
  };

  const handleCreatePrivateChat = async (userId) => {
    try {
      const response = await axios.post('/api/chats/private', { participantId: userId });
      const chat = response.data.chat;
      if (chat) {
        setChats(prev => [chat, ...prev.filter(c => c && c._id !== chat._id)]);
        await handleSelectChat(chat);
      }
    } catch (error) {
      console.error('Error creating chat:', error);
      const errorMsg = error.response?.data?.message || 'Failed to create chat. Please try again.';
      alert(errorMsg);
    }
  };

  const handleDeleteChat = async (chatId) => {
    if (!chatId) return;
    try {
      await axios.delete(`/api/chats/${chatId}`);
      setChats(prev => prev.filter(c => c && c._id !== chatId));
      if (selectedChat?._id === chatId) {
        setSelectedChat(null);
        setMessages([]);
      }
    } catch (error) {
      console.error('Error deleting chat:', error);
      alert('Failed to delete chat. Please try again.');
    }
  };

  const addNotification = async (data) => {
    if (!data || !data.chatId) return;
    
    // Get sender name for notification
    let senderName = 'Someone';
    try {
      if (data.senderId) {
        const senderResponse = await axios.get(`/api/users/${data.senderId}`);
        if (senderResponse.data.user) {
          senderName = `${senderResponse.data.user.firstName || ''} ${senderResponse.data.user.lastName || ''}`.trim() || senderResponse.data.user.email;
        }
      }
    } catch (error) {
      console.error('Error fetching sender:', error);
    }

    const notification = {
      id: Date.now(),
      chatId: data.chatId,
      message: data.message,
      senderId: data.senderId,
      senderName: senderName,
      timestamp: new Date()
    };
    setNotifications(prev => [...prev, notification]);
    
    // Show browser notification
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(`New message from ${senderName}`, {
          body: data.message?.content || data.message || 'You have a new message',
          icon: '/favicon.ico',
          tag: `chat-${data.chatId}`,
          requireInteraction: false
        });
      } catch (error) {
        console.error('Error showing notification:', error);
      }
    }
  };

  useEffect(() => {
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  const filteredUsers = users.filter(u =>
    `${u.firstName || ''} ${u.lastName || ''}`.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex h-screen bg-gray-100">
      <ChatSidebar
        chats={chats}
        selectedChat={selectedChat}
        onSelectChat={handleSelectChat}
        onDeleteChat={handleDeleteChat}
        users={filteredUsers}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onCreateChat={handleCreatePrivateChat}
        onCreateGroup={() => setShowGroupModal(true)}
        onShowProfile={() => setShowProfileModal(true)}
        onLogout={logout}
        user={user}
        onlineUsers={onlineUsers}
        notifications={notifications}
      />
      
      {loading ? (
        <div className="flex-1 flex items-center justify-center bg-gray-100">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Loading...</p>
          </div>
        </div>
      ) : selectedChat ? (
        <ChatWindow
          chat={selectedChat}
          messages={messages}
          onSendMessage={async () => {
            // Refresh messages to get latest from database including the one just sent
            await fetchMessages(selectedChat._id);
            // Refresh chat list to update last message preview
            fetchChats();
          }}
          socket={socket}
          user={user}
          onlineUsers={onlineUsers}
          contacts={users}
        />
      ) : (
        <div className="flex-1 flex items-center justify-center bg-gradient-to-br from-primary-50 to-primary-100">
          <div className="text-center">
            <div className="text-6xl mb-4">💬</div>
            <h2 className="text-2xl font-semibold text-gray-700 mb-2">Select a chat to start messaging</h2>
            <p className="text-gray-500">Choose a contact or create a group to begin</p>
          </div>
        </div>
      )}

      {showProfileModal && (
        <ProfileModal
          user={user}
          onClose={() => setShowProfileModal(false)}
          onUpdate={() => {
            fetchUsers();
            setShowProfileModal(false);
          }}
        />
      )}

      {showGroupModal && (
        <CreateGroupModal
          users={users}
          onClose={() => setShowGroupModal(false)}
          onCreate={async (chat) => {
            if (chat) {
              setChats(prev => [chat, ...prev.filter(c => c && c._id !== chat._id)]);
              await handleSelectChat(chat);
              setShowGroupModal(false);
            }
          }}
        />
      )}
    </div>
  );
};

export default Chat;
