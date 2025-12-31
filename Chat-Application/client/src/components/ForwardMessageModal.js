import React, { useMemo } from 'react';

const ForwardMessageModal = ({ open, contacts, currentUserId, onClose, onSelectContact }) => {
  const safeContacts = useMemo(() => {
    const list = Array.isArray(contacts) ? contacts : [];
    return list.filter((c) => c && c._id && c._id !== currentUserId);
  }, [contacts, currentUserId]);

  if (!open) return null;

  const getAvatarUrl = (contact) => {
    if (!contact?.profilePicture) return null;
    return contact.profilePicture.startsWith('http')
      ? contact.profilePicture
      : `http://localhost:5000${contact.profilePicture}`;
  };

  const getName = (contact) => {
    return `${contact?.firstName || ''} ${contact?.lastName || ''}`.trim() || contact?.email || 'Unknown';
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">Forward message</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition-colors"
            aria-label="Close"
            title="Close"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto">
          {safeContacts.length === 0 ? (
            <div className="p-6 text-center text-gray-500">No contacts found</div>
          ) : (
            safeContacts.map((contact) => (
              <button
                key={contact._id}
                type="button"
                onClick={() => onSelectContact(contact)}
                className="w-full text-left p-4 border-b border-gray-100 hover:bg-gray-50 transition-colors"
              >
                <div className="flex items-center space-x-3">
                  {getAvatarUrl(contact) ? (
                    <img
                      src={getAvatarUrl(contact)}
                      alt={getName(contact)}
                      className="w-10 h-10 rounded-full object-cover"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-primary-200 flex items-center justify-center">
                      <span className="text-primary-600 font-semibold">
                        {(contact.firstName?.[0] || contact.email?.[0] || '?').toUpperCase()}
                        {(contact.lastName?.[0] || '').toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-gray-800 truncate">{getName(contact)}</div>
                    <div className="text-sm text-gray-500 truncate">{contact.email}</div>
                  </div>
                </div>
              </button>
            ))
          )}
        </div>

        <div className="p-4 border-t border-gray-200">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 px-4 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default ForwardMessageModal;
