import React, { useState } from 'react';
import axios from 'axios';

const ChatSidebar = ({
  chats,
  selectedChat,
  onSelectChat,
  onDeleteChat,
  users,
  searchTerm,
  onSearchChange,
  onCreateChat,
  onCreateGroup,
  onShowProfile,
  onLogout,
  user,
  onlineUsers,
  notifications
}) => {
  const [showUsers, setShowUsers] = useState(false);
  const [activeTab, setActiveTab] = useState('chats'); // 'chats' or 'contacts'

  const getChatName = (chat) => {
    if (chat.isGroup) {
      return chat.groupName || 'Group Chat';
    }
    const otherUser = chat.participants?.find(p => p._id !== user.id);
    return otherUser ? `${otherUser.firstName || ''} ${otherUser.lastName || ''}`.trim() || otherUser.email : 'Unknown';
  };

  const getChatAvatar = (chat) => {
    if (chat.isGroup) {
      if (chat.groupPicture) {
        // If groupPicture is a valid image path, return full URL
        return chat.groupPicture.startsWith('http')
          ? chat.groupPicture
          : `http://localhost:5000${chat.groupPicture}`;
      }
      // Fallback: show group initials or icon
      if (chat.groupName) {
        const words = chat.groupName.split(' ');
        const initials = words.length > 1 ? words[0][0] + words[1][0] : words[0][0];
        return initials.toUpperCase();
      }
      return '👥';
    }
    const otherUser = chat.participants?.find(p => p._id !== user.id);
    if (otherUser?.profilePicture) {
      return otherUser.profilePicture.startsWith('http') ? otherUser.profilePicture : `http://localhost:5000${otherUser.profilePicture}`;
    }
    return '👤';
  };

  const getUnreadCount = (chatId) => {
    return notifications.filter(n => n.chatId === chatId).length;
  };

  return (
    <div className="w-full md:w-80 lg:w-96 bg-white border-r border-gray-200 flex flex-col h-screen">
      {/* Header */}
      <div className="p-4 border-b border-gray-200 bg-primary-600 text-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            {user?.profilePicture ? (
              <div className="relative">
                <img
                  src={user.profilePicture.startsWith('http') ? user.profilePicture : `http://localhost:5000${user.profilePicture}`}
                  alt="Profile"
                  className="w-10 h-10 rounded-full cursor-pointer hover:opacity-80 transition-opacity object-cover"
                  onClick={onShowProfile}
                  onError={(e) => {
                    e.target.style.display = 'none';
                    e.target.nextSibling.style.display = 'flex';
                  }}
                />
                <div
                  className="w-10 h-10 rounded-full bg-primary-400 flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity hidden"
                  onClick={onShowProfile}
                >
                  <span className="text-white font-semibold">
                    {user?.firstName?.[0] || ''}{user?.lastName?.[0] || ''}
                  </span>
                </div>
              </div>
            ) : (
              <div
                className="w-10 h-10 rounded-full bg-primary-400 flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity"
                onClick={onShowProfile}
              >
                <span className="text-white font-semibold">
                  {user?.firstName?.[0] || ''}{user?.lastName?.[0] || ''}
                </span>
              </div>
            )}
            <div>
              <h2 className="font-semibold">{user?.firstName} {user?.lastName}</h2>
              <p className="text-xs text-primary-100">Online</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            {/* Notification Badge */}
            {notifications.length > 0 && (
              <div className="relative">
                <button
                  className="p-2 hover:bg-primary-700 rounded-lg transition-colors relative"
                  title="Notifications"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  <span className="absolute top-0 right-0 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {notifications.length > 9 ? '9+' : notifications.length}
                  </span>
                </button>
              </div>
            )}
            <button
              onClick={onCreateGroup}
              className="p-2 hover:bg-primary-700 rounded-lg transition-colors"
              title="Create Group"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
            </button>
            <button
              onClick={onLogout}
              className="p-2 hover:bg-primary-700 rounded-lg transition-colors"
              title="Logout"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex space-x-2">
          <button
            onClick={() => setActiveTab('chats')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
              activeTab === 'chats' ? 'bg-primary-700 text-white' : 'bg-primary-500 text-primary-100 hover:bg-primary-600'
            }`}
          >
            Chats
          </button>
          <button
            onClick={() => setActiveTab('contacts')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
              activeTab === 'contacts' ? 'bg-primary-700 text-white' : 'bg-primary-500 text-primary-100 hover:bg-primary-600'
            }`}
          >
            Contacts
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="p-4 border-b border-gray-200">
        <div className="relative">
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={activeTab === 'chats' ? 'Search chats...' : 'Search contacts...'}
            className="w-full px-4 py-2 pl-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
          <svg className="w-5 h-5 text-gray-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>

      {/* Chat List or Contact List */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === 'chats' ? (
          <div>
            {chats.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <p>No chats yet. Start a conversation!</p>
              </div>
            ) : (
              chats.map((chat) => {
                const unreadCount = getUnreadCount(chat._id);
                const isSelected = selectedChat?._id === chat._id;
                const otherUser = !chat.isGroup ? chat.participants.find(p => p._id !== user.id) : null;
                const isOnline = otherUser && onlineUsers.has(otherUser._id);

                return (
                  <div
                    key={chat._id}
                    onClick={() => onSelectChat(chat)}
                    className={`p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors ${
                      isSelected ? 'bg-primary-50 border-l-4 border-l-primary-600' : ''
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        {typeof getChatAvatar(chat) === 'string' && !getChatAvatar(chat).startsWith('http') ? (
                          <div className="w-12 h-12 rounded-full bg-primary-200 flex items-center justify-center text-xl select-none">
                            {getChatAvatar(chat)}
                          </div>
                        ) : (
                          <img
                            src={getChatAvatar(chat)}
                            alt={getChatName(chat)}
                            className="w-12 h-12 rounded-full object-cover"
                            onError={e => {
                              e.target.style.display = 'none';
                              e.target.nextSibling && (e.target.nextSibling.style.display = 'flex');
                            }}
                          />
                        )}
                        {/* Fallback for group image error: show initials */}
                        {chat.isGroup && chat.groupName && (
                          <div
                            className="w-12 h-12 rounded-full bg-primary-200 flex items-center justify-center text-xl select-none"
                            style={{display: 'none', position: 'absolute', top: 0, left: 0}}
                          >
                            {(chat.groupName.split(' ').length > 1
                              ? chat.groupName.split(' ')[0][0] + chat.groupName.split(' ')[1][0]
                              : chat.groupName[0]
                            ).toUpperCase()}
                          </div>
                        )}
                        {!chat.isGroup && isOnline && (
                          <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>
                        )}
                        {unreadCount > 0 && (
                          <span className="absolute -top-1 -right-1 bg-green-500 text-white text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full border-2 border-white shadow-md">
                            {unreadCount > 9 ? '9+' : unreadCount}
                          </span>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <h3 className="font-semibold text-gray-800 truncate">{getChatName(chat)}</h3>
                          {unreadCount > 0 && (
                            <span className="bg-primary-600 text-white text-xs font-semibold px-2 py-1 rounded-full">
                              {unreadCount}
                            </span>
                          )}
                        </div>
                        <p className="text-sm text-gray-500 truncate">
                          {chat.lastMessage?.content || 'No messages yet'}
                        </p>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (window.confirm('Are you sure you want to delete this chat?')) {
                            onDeleteChat(chat._id);
                          }
                        }}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Chat"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div>
            {users.length === 0 ? (
              <div className="p-8 text-center text-gray-500">
                <p>No contacts found</p>
              </div>
            ) : (
              users.map((contact) => {
                const isOnline = onlineUsers.has(contact._id);
                return (
                  <div
                    key={contact._id}
                    onClick={() => onCreateChat(contact._id)}
                    className="p-4 border-b border-gray-100 cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center space-x-3">
                      <div className="relative">
                        {contact.profilePicture ? (
                          <img
                            src={contact.profilePicture}
                            alt={`${contact.firstName} ${contact.lastName}`}
                            className="w-12 h-12 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-full bg-primary-200 flex items-center justify-center">
                            <span className="text-primary-600 font-semibold">
                              {contact.firstName[0]}{contact.lastName[0]}
                            </span>
                          </div>
                        )}
                        {isOnline && (
                          <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-white rounded-full"></div>
                        )}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-800">
                          {contact.firstName} {contact.lastName}
                        </h3>
                        <p className="text-sm text-gray-500">{contact.email}</p>
                      </div>
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (window.confirm(`Are you sure you want to delete chat with ${contact.firstName} ${contact.lastName}?`)) {
                            try {
                              // Find and delete any existing chat with this contact
                              const chatsResponse = await axios.get('/api/chats');
                              const existingChat = chatsResponse.data.chats.find(
                                chat => !chat.isGroup && chat.participants && chat.participants.some(p => {
                                  const participantId = typeof p === 'object' ? (p._id || p) : p;
                                  return participantId === contact._id || participantId?.toString() === contact._id?.toString();
                                })
                              );
                              if (existingChat) {
                                await axios.delete(`/api/chats/${existingChat._id}`);
                                // Call onDeleteChat to update state without page reload
                                if (onDeleteChat) {
                                  onDeleteChat(existingChat._id);
                                }
                              } else {
                                alert('No chat found with this contact');
                              }
                            } catch (error) {
                              console.error('Error deleting contact chat:', error);
                              alert('Failed to delete chat. Please try again.');
                            }
                          }
                        }}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                        title="Delete Contact Chat"
                      >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default ChatSidebar;
