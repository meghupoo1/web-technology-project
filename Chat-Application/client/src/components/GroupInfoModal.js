import React, { useState, useRef } from 'react';
import axios from 'axios';

const GroupInfoModal = ({ chat, onClose, onUpdate, user, onlineUsers }) => {
  const [groupName, setGroupName] = useState(chat.groupName || '');
  const [groupPicture, setGroupPicture] = useState(chat.groupPicture || '');
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size should be less than 5MB');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await axios.post('/api/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });

      const pictureUrl = response.data.fileUrl;
      
      // Update group picture on server
      await axios.put(`/api/chats/${chat._id}/picture`, {
        groupPicture: pictureUrl
      });

      setGroupPicture(pictureUrl);
      
      // Notify parent to refresh
      if (onUpdate) {
        onUpdate();
      }
    } catch (error) {
      console.error('Error uploading image:', error);
      setError(error.response?.data?.message || 'Failed to upload image');
    } finally {
      setUploading(false);
    }
  };

  const getProfilePicture = (member) => {
    if (member.profilePicture) {
      return member.profilePicture.startsWith('http') 
        ? member.profilePicture 
        : `http://localhost:5000${member.profilePicture}`;
    }
    return null;
  };

  const getGroupPictureUrl = () => {
    if (groupPicture) {
      return groupPicture.startsWith('http') 
        ? groupPicture 
        : `http://localhost:5000${groupPicture}`;
    }
    return null;
  };

  const isUserOnline = (userId) => {
    return onlineUsers && onlineUsers.has(userId);
  };

  const isAdmin = chat.groupAdmin && (
    chat.groupAdmin._id === user.id || 
    chat.groupAdmin === user.id
  );

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto animate-slide-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 bg-primary-600 text-white p-6 rounded-t-2xl">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-bold">Group Info</h2>
            <button
              onClick={onClose}
              className="text-white hover:bg-primary-700 p-2 rounded-lg transition-colors"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Group Picture */}
          <div className="flex flex-col items-center">
            <div className="relative mb-3">
              {getGroupPictureUrl() ? (
                <img
                  src={getGroupPictureUrl()}
                  alt={groupName}
                  className="w-24 h-24 rounded-full object-cover border-4 border-white shadow-lg"
                />
              ) : (
                <div className="w-24 h-24 rounded-full bg-primary-400 flex items-center justify-center text-4xl border-4 border-white shadow-lg">
                  👥
                </div>
              )}
              {isAdmin && (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="absolute bottom-0 right-0 bg-white text-primary-600 p-2 rounded-full shadow-lg hover:bg-gray-100 transition-colors disabled:opacity-50"
                  title="Change group picture"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </button>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>
            <h3 className="text-xl font-semibold text-center">{groupName}</h3>
            <p className="text-primary-100 text-sm">
              {chat.participants?.length || 0} members
            </p>
          </div>

          {uploading && (
            <div className="mt-3 text-center text-sm text-primary-100">
              Uploading picture...
            </div>
          )}

          {error && (
            <div className="mt-3 p-2 bg-red-100 border border-red-300 text-red-700 rounded-lg text-sm">
              {error}
            </div>
          )}
        </div>

        {/* Members List */}
        <div className="p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4 flex items-center">
            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            Group Members
          </h3>

          <div className="space-y-2">
            {chat.participants?.map((member) => {
              const isOnline = isUserOnline(member._id);
              const memberIsAdmin = chat.groupAdmin && (
                member._id === chat.groupAdmin._id || 
                member._id === chat.groupAdmin
              );
              
              return (
                <div
                  key={member._id}
                  className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div className="relative">
                    {getProfilePicture(member) ? (
                      <img
                        src={getProfilePicture(member)}
                        alt={`${member.firstName} ${member.lastName}`}
                        className="w-12 h-12 rounded-full object-cover"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-primary-200 flex items-center justify-center">
                        <span className="text-primary-600 font-semibold">
                          {member.firstName?.[0]}{member.lastName?.[0]}
                        </span>
                      </div>
                    )}
                    {isOnline && (
                      <div 
                        className="absolute bottom-0 right-0 w-3.5 h-3.5 bg-green-500 border-2 border-white rounded-full"
                        title="Online"
                      ></div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2">
                      <p className="font-medium text-gray-800 truncate">
                        {member.firstName} {member.lastName}
                        {member._id === user.id && (
                          <span className="text-primary-600 text-sm ml-1">(You)</span>
                        )}
                      </p>
                      {memberIsAdmin && (
                        <span className="bg-primary-100 text-primary-700 text-xs px-2 py-0.5 rounded-full font-medium">
                          Admin
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-gray-500 truncate">{member.email}</p>
                  </div>
                  {isOnline && (
                    <div className="flex items-center space-x-1 text-green-600 text-sm font-medium">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span>Online</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GroupInfoModal;
