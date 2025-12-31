import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import EmojiPicker from 'emoji-picker-react';
import MessageBubble from './MessageBubble';
import ImageModal from './ImageModal';
import GroupInfoModal from './GroupInfoModal';
import ForwardMessageModal from './ForwardMessageModal';

const ChatWindow = ({ chat, messages, onSendMessage, socket, user, onlineUsers, contacts }) => {
  const [showGroupInfo, setShowGroupInfo] = useState(false);
  const [message, setMessage] = useState('');
  const [isEncrypted, setIsEncrypted] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [replyTo, setReplyTo] = useState(null);
  const [typingUsers, setTypingUsers] = useState([]);
  const [selectedImage, setSelectedImage] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [selectedMessageIds, setSelectedMessageIds] = useState(() => new Set());
  const [forwardingMessages, setForwardingMessages] = useState(null); // array of message objects
  const [forwardOpen, setForwardOpen] = useState(false);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    if (socket && socket.connected && chat && chat._id) {
      socket.emit('join-chat', chat._id);

      const handleTyping = (data) => {
        if (data.userId !== user?.id) {
          setTypingUsers(prev => {
            if (!prev.find(u => u.userId === data.userId)) {
              return [...prev, { userId: data.userId, userName: data.userName }];
            }
            return prev;
          });
          // Auto-remove typing indicator after 3 seconds
          setTimeout(() => {
            setTypingUsers(prev => prev.filter(u => u.userId !== data.userId));
          }, 3000);
        }
      };

      const handleTypingStopped = (data) => {
        setTypingUsers(prev => prev.filter(u => u.userId !== data.userId));
      };

      socket.on('typing', handleTyping);
      socket.on('typing-stopped', handleTypingStopped);

      return () => {
        socket.off('typing', handleTyping);
        socket.off('typing-stopped', handleTypingStopped);
      };
    }
  }, [socket, chat?._id, user?.id]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    // Reset selection and forward state when switching chats
    setSelectedMessageIds(new Set());
    setForwardingMessages(null);
    setForwardOpen(false);
  }, [chat?._id]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setTypingUsers([]);
    }, 3000);
    return () => clearTimeout(timer);
  }, [typingUsers]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!message.trim() && !uploading) return;

    try {
      let fileUrl = '';
      let fileName = '';
      let fileSize = 0;
      let messageType = 'text';

      if (uploading && fileInputRef.current?.files[0]) {
        const file = fileInputRef.current.files[0];
        const formData = new FormData();
        formData.append('file', file);

        const uploadResponse = await axios.post('/api/upload', formData, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });

        fileUrl = uploadResponse.data.fileUrl;
        fileName = uploadResponse.data.fileName;
        fileSize = uploadResponse.data.fileSize;
        messageType = file.type.startsWith('image/') ? 'image' : 'file';
      }

      const outgoingText = (() => {
        const body = message.trim();
        if (!replyTo || !body) return body;
        const snippet = (replyTo.content || '').replace(/\s+/g, ' ').trim().slice(0, 80);
        const senderName = (replyTo.senderName || 'Message').trim();
        return `> ${senderName}: ${snippet}\n${body}`;
      })();

      // Save message to database first (this ensures it's stored)
      const response = await axios.post('/api/messages', {
        chatId: chat._id,
        content: outgoingText,
        messageType,
        fileUrl,
        fileName,
        fileSize,
        isEncrypted
      });

      // Emit socket event for real-time updates
      if (socket && socket.connected) {
        socket.emit('send-message', {
          chatId: chat._id,
          message: { content: outgoingText, messageType, fileUrl, fileName },
          senderId: user?.id,
          isEncrypted
        });
      }

      setMessage('');
      setReplyTo(null);
      setShowEmojiPicker(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      setUploading(false);
      // Refresh messages to get the saved message from database
      onSendMessage();
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Failed to send message. Please try again.');
    }
  };

  const handleTyping = () => {
    if (socket && socket.connected && chat && chat._id && user?.id) {
      socket.emit('typing-start', {
        chatId: chat._id,
        userId: user.id,
        userName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
      });

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      typingTimeoutRef.current = setTimeout(() => {
        if (socket && socket.connected) {
          socket.emit('typing-stop', {
            chatId: chat._id,
            userId: user.id
          });
        }
      }, 2000);
    }
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setUploading(true);
      // File will be uploaded when message is sent
    }
  };

  const getChatName = () => {
    if (chat.isGroup) {
      return chat.groupName || 'Group Chat';
    }
    const otherUser = chat.participants?.find(p => p._id !== user.id);
    return otherUser ? `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim() || otherUser.email : 'Unknown';
  };

  const getChatAvatar = () => {
    if (chat.isGroup) {
      return chat.groupPicture || '👥';
    }
    const otherUser = chat.participants?.find(p => p._id !== user.id);
    if (otherUser?.profilePicture) {
      return otherUser.profilePicture.startsWith('http') ? otherUser.profilePicture : `http://localhost:5000${otherUser.profilePicture}`;
    }
    return '👤';
  };

  const otherUser = !chat.isGroup ? chat.participants?.find(p => p._id !== user.id) : null;
  const isOnline = otherUser && onlineUsers.has(otherUser._id);

  const toggleMessageSelected = (msg) => {
    const id = msg?._id;
    if (!id) return;
    setSelectedMessageIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openForward = (msg) => {
    if (!msg?._id) return;
    setForwardingMessages([msg]);
    setForwardOpen(true);
  };

  const openForwardSelected = () => {
    const selected = (messages || []).filter((m) => m && m._id && selectedMessageIds.has(m._id));
    if (selected.length === 0) return;
    setForwardingMessages(selected);
    setForwardOpen(true);
  };

  const closeForward = () => {
    setForwardOpen(false);
    setForwardingMessages(null);
  };

  const forwardToContact = async (contact) => {
    if (!Array.isArray(forwardingMessages) || forwardingMessages.length === 0) return;
    if (!contact?._id) return;

    try {
      const chatRes = await axios.post('/api/chats/private', { participantId: contact._id });
      const targetChat = chatRes.data?.chat;
      if (!targetChat?._id) throw new Error('Failed to create/find chat');

      for (const msg of forwardingMessages) {
        const payload = {
          chatId: targetChat._id,
          content: msg?.content || '',
          messageType: msg?.messageType || 'text',
          fileUrl: msg?.fileUrl || '',
          fileName: msg?.fileName || '',
          fileSize: msg?.fileSize || 0,
          isEncrypted: !!msg?.isEncrypted
        };

        await axios.post('/api/messages', payload);

        if (socket && socket.connected) {
          socket.emit('send-message', {
            chatId: targetChat._id,
            message: {
              content: payload.content,
              messageType: payload.messageType,
              fileUrl: payload.fileUrl,
              fileName: payload.fileName,
              fileSize: payload.fileSize
            },
            senderId: user?.id,
            isEncrypted: payload.isEncrypted
          });
        }
      }

      closeForward();
      if (typeof onSendMessage === 'function') {
        // refresh chats list + current chat messages
        await onSendMessage();
      }
      // Clear selection after a successful multi-action
      setSelectedMessageIds(new Set());
      alert(forwardingMessages.length > 1 ? 'Messages forwarded' : 'Message forwarded');
    } catch (error) {
      console.error('Error forwarding message:', error);
      alert('Failed to forward message. Please try again.');
    }
  };

  const copySelected = async () => {
    const selected = (messages || []).filter((m) => m && m._id && selectedMessageIds.has(m._id));
    if (selected.length === 0) return;
    const lines = selected.map((m) => {
      if ((m.messageType || 'text') === 'text') return (m.content || '').trim();
      if (m.messageType === 'image') return `[Image] ${(m.content || '').trim()}`.trim();
      if (m.messageType === 'file') return `[File] ${(m.fileName || 'file')} ${(m.content || '').trim()}`.trim();
      return (m.content || '').trim();
    }).filter(Boolean);
    const text = lines.join('\n\n');

    try {
      await navigator.clipboard.writeText(text);
      alert('Copied');
    } catch {
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
        alert('Copied');
      } catch {
        alert('Copy failed');
      }
    }
  };

  const deleteSelected = async () => {
    const ids = Array.from(selectedMessageIds);
    if (ids.length === 0) return;
    if (!window.confirm(`Delete ${ids.length} selected message${ids.length > 1 ? 's' : ''}?`)) return;

    let failed = 0;
    for (const id of ids) {
      try {
        await axios.delete(`/api/messages/${id}`);
      } catch {
        failed += 1;
      }
    }

    setSelectedMessageIds(new Set());
    if (typeof onSendMessage === 'function') await onSendMessage();
    if (failed > 0) {
      alert(`Deleted with ${failed} failed (you can only delete your own messages).`);
    } else {
      alert('Deleted');
    }
  };

  return (
    <div className="flex-1 flex flex-col h-screen bg-gray-50">
      {/* Chat Header */}
      <div className="bg-white border-b border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            {typeof getChatAvatar() === 'string' && (getChatAvatar() === '👥' || getChatAvatar() === '👤') ? (
              <div className="w-12 h-12 rounded-full bg-primary-200 flex items-center justify-center text-xl">
                {getChatAvatar()}
              </div>
            ) : (
              <div className="relative">
                <img
                  src={getChatAvatar()}
                  alt={getChatName()}
                  className="w-12 h-12 rounded-full object-cover"
                  onError={(e) => {
                    e.target.style.display = 'none';
                    const fallback = document.createElement('div');
                    fallback.className = 'w-12 h-12 rounded-full bg-primary-200 flex items-center justify-center text-xl';
                    fallback.textContent = chat.isGroup ? '👥' : '👤';
                    e.target.parentNode.appendChild(fallback);
                  }}
                />
                {!chat.isGroup && isOnline && (
                  <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full animate-pulse"></div>
                )}
              </div>
            )}
            <div>
              <h2 className="font-semibold text-gray-800">{getChatName()}</h2>
              {!chat.isGroup && (
                <p className="text-sm text-gray-500 flex items-center">
                  <span className={`w-2 h-2 rounded-full mr-2 ${isOnline ? 'bg-green-500 animate-pulse' : 'bg-gray-400'}`}></span>
                  {isOnline ? 'Online' : 'Offline'}
                </p>
              )}
              {chat.isGroup && (
                <p className="text-sm text-gray-500">{chat.participants?.length || 0} members</p>
              )}
            </div>
          </div>
          {chat.isGroup && (
            <button
              onClick={() => setShowGroupInfo(true)}
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              title="Group Info"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-gray-500">
              <p className="text-lg">No messages yet</p>
              <p className="text-sm">Start the conversation!</p>
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg._id}
              message={msg}
              isOwn={msg.sender._id === user.id}
              onImageClick={setSelectedImage}
              onReply={(payload) => setReplyTo(payload)}
              onRefresh={onSendMessage}
              isSelected={selectedMessageIds.has(msg._id)}
              onToggleSelect={() => toggleMessageSelected(msg)}
              onForward={() => openForward(msg)}
              selectionMode={selectedMessageIds.size > 0}
            />
          ))
        )}
        {typingUsers.length > 0 && (
          <div className="flex items-center space-x-2 text-gray-500 italic animate-fade-in">
            <span className="font-medium">{typingUsers.map(u => u.userName).join(', ')}</span>
            <span>is typing</span>
            <div className="flex space-x-1">
              <div className="w-2 h-2 bg-primary-500 rounded-full animate-bounce"></div>
              <div className="w-2 h-2 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '0.1s' }}></div>
              <div className="w-2 h-2 bg-primary-500 rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {selectedMessageIds.size > 0 && (
        <div className="fixed bottom-6 right-6 z-50 w-56 rounded-xl border border-gray-700/30 bg-gray-900 text-gray-100 shadow-xl overflow-hidden">
          <div className="px-4 py-3 flex items-center justify-between border-b border-gray-700/40">
            <div className="text-sm font-semibold">Selected: {selectedMessageIds.size}</div>
            <button
              type="button"
              onClick={() => setSelectedMessageIds(new Set())}
              className="w-8 h-8 rounded-full hover:bg-gray-800 flex items-center justify-center"
              title="Clear selection"
            >
              ✕
            </button>
          </div>
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={copySelected}>Copy</button>
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={openForwardSelected}>Forward</button>
          <div className="border-t border-gray-700/40" />
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800 text-red-300" onClick={deleteSelected}>Delete</button>
        </div>
      )}

      {/* Message Input */}
      <div className="bg-white border-t border-gray-200 p-4">
        {replyTo && (
          <div className="mb-3 flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-gray-700 truncate">Replying to {replyTo.senderName || 'message'}</div>
              <div className="text-xs text-gray-500 truncate">{(replyTo.content || '').replace(/\s+/g, ' ').trim()}</div>
            </div>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="ml-3 p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
              title="Cancel reply"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}
        <form onSubmit={handleSendMessage} className="flex items-end space-x-2">
          <div className="flex-1 relative">
            <div className="flex items-center space-x-2 mb-2">
              <label className="flex items-center space-x-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isEncrypted}
                  onChange={(e) => setIsEncrypted(e.target.checked)}
                  className="w-4 h-4 text-primary-600 rounded focus:ring-primary-500"
                />
                <span className="text-sm text-gray-600">Encrypt Messages</span>
              </label>
            </div>
            <div className="flex items-end space-x-2">
              <div className="flex-1 relative">
                <textarea
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    handleTyping();
                  }}
                  onKeyPress={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage(e);
                    }
                  }}
                  placeholder="Type a message..."
                  rows="1"
                  className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                />
                <div className="absolute right-2 bottom-2 flex space-x-1">
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                    className="p-1 text-gray-500 hover:text-primary-600 transition-colors"
                  >
                    😊
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileSelect}
                    accept="image/*,application/pdf,.doc,.docx,.txt,.zip,.rar"
                    className="hidden"
                    id="file-input"
                  />
                  <label
                    htmlFor="file-input"
                    className="p-1 text-gray-500 hover:text-primary-600 transition-colors cursor-pointer"
                  >
                    📎
                  </label>
                </div>
              </div>
              {showEmojiPicker && (
                <div className="absolute bottom-16 right-0 z-10">
                  <EmojiPicker
                    onEmojiClick={(emojiData) => {
                      setMessage(prev => prev + emojiData.emoji);
                      setShowEmojiPicker(false);
                    }}
                  />
                </div>
              )}
            </div>
            {uploading && fileInputRef.current?.files[0] && (
              <div className="mt-2 text-sm text-gray-600">
                📎 {fileInputRef.current.files[0].name}
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={!message.trim() && !uploading}
            className="bg-primary-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-primary-700 transform hover:scale-105 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
          >
            Send
          </button>
        </form>
      </div>

      {selectedImage && (
        <ImageModal
          imageUrl={selectedImage}
          onClose={() => setSelectedImage(null)}
        />
      )}

      {showGroupInfo && chat.isGroup && (
        <GroupInfoModal
          chat={chat}
          user={user}
          onlineUsers={onlineUsers}
          onClose={() => setShowGroupInfo(false)}
          onUpdate={() => {
            setShowGroupInfo(false);
            onSendMessage(); // Refresh to get updated chat info
          }}
        />
      )}

      <ForwardMessageModal
        open={forwardOpen}
        contacts={contacts}
        currentUserId={user?.id}
        onClose={closeForward}
        onSelectContact={forwardToContact}
      />
    </div>
  );
};

export default ChatWindow;
