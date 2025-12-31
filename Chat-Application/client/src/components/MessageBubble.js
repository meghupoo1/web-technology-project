import React, { useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';

const MessageBubble = ({
  message,
  isOwn,
  onImageClick,
  onReply,
  onRefresh,
  isSelected,
  onToggleSelect,
  onForward,
  selectionMode
}) => {
  const formatTime = (date) => {
    if (!date) return '';
    return new Date(date).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const storageKey = useMemo(() => (message?._id ? `msg-meta:${message._id}` : null), [message?._id]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState(null); // { x, y } in viewport coords
  const [menuStyle, setMenuStyle] = useState(null); // { top, left }
  const [meta, setMeta] = useState({ pinned: false, starred: false, reaction: '' });
  const anchorRef = useRef(null);
  const menuRef = useRef(null);
  const longPressTimerRef = useRef(null);

  useEffect(() => {
    if (!storageKey) return;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        setMeta({
          pinned: !!parsed?.pinned,
          starred: !!parsed?.starred,
          reaction: typeof parsed?.reaction === 'string' ? parsed.reaction : ''
        });
      }
    } catch {
      // ignore
    }
  }, [storageKey]);

  const persistMeta = (next) => {
    setMeta(next);
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    const onDocMouseDown = (e) => {
      if (!menuOpen) return;
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocMouseDown);
    return () => document.removeEventListener('mousedown', onDocMouseDown);
  }, [menuOpen]);

  const rawText = useMemo(() => {
    if (!message) return '';
    if (message.messageType === 'text') return message.content || '';
    if (message.messageType === 'image' || message.messageType === 'file') return message.content || '';
    return message.content || '';
  }, [message]);

  const parsedReply = useMemo(() => {
    // Matches the quoted reply format produced by ChatWindow:
    // > Sender: snippet\nBody
    if (!rawText) return null;
    if (!rawText.startsWith('> ')) return null;
    const firstNewline = rawText.indexOf('\n');
    if (firstNewline === -1) return null;
    const header = rawText.slice(2, firstNewline).trim();
    const body = rawText.slice(firstNewline + 1);
    const colonIdx = header.indexOf(':');
    const senderName = colonIdx >= 0 ? header.slice(0, colonIdx).trim() : 'Message';
    const snippet = colonIdx >= 0 ? header.slice(colonIdx + 1).trim() : header;
    return { senderName, snippet, body };
  }, [rawText]);

  const openMenuAt = (pos) => {
    if (!pos || typeof pos.x !== 'number' || typeof pos.y !== 'number') {
      setMenuOpen(true);
      setMenuPos(null);
      setMenuStyle(null);
      return;
    }
    setMenuPos({ x: pos.x, y: pos.y });
    // Initial placement (will be clamped after render)
    setMenuStyle({ top: pos.y + 8, left: pos.x });
    setMenuOpen(true);
  };

  const openMenu = () => {
    const rect = anchorRef.current?.getBoundingClientRect?.();
    if (!rect) {
      openMenuAt(null);
      return;
    }
    openMenuAt({
      x: isOwn ? rect.right : rect.left,
      y: rect.bottom
    });
  };
  const closeMenu = () => setMenuOpen(false);

  const handleContextMenu = (e) => {
    e.preventDefault();
    openMenuAt({ x: e.clientX, y: e.clientY });
  };

  const handleTouchStart = () => {
    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      const rect = anchorRef.current?.getBoundingClientRect?.();
      if (rect) {
        openMenuAt({
          x: isOwn ? rect.right : rect.left,
          y: rect.bottom
        });
      } else {
        openMenuAt(null);
      }
    }, 450);
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!menuOpen) return;
    if (!menuRef.current) return;
    if (!menuPos) return;

    const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
    const margin = 8;

    const computeAndSet = () => {
      if (!menuRef.current) return;
      const rect = menuRef.current.getBoundingClientRect();
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;

      const desiredLeft = isOwn ? menuPos.x - rect.width : menuPos.x;
      const desiredTop = menuPos.y + 8; // open downward from click/press

      const left = clamp(desiredLeft, margin, Math.max(margin, viewportW - rect.width - margin));
      const top = clamp(desiredTop, margin, Math.max(margin, viewportH - rect.height - margin));

      setMenuStyle({ top, left });
    };

    computeAndSet();
    window.addEventListener('resize', computeAndSet);
    // Re-clamp on scroll to keep it accessible when chat scrolls.
    window.addEventListener('scroll', computeAndSet, true);
    return () => {
      window.removeEventListener('resize', computeAndSet);
      window.removeEventListener('scroll', computeAndSet, true);
    };
  }, [menuOpen, menuPos, isOwn]);

  const doCopy = async () => {
    const textToCopy = parsedReply?.body ?? rawText;
    try {
      await navigator.clipboard.writeText(textToCopy || '');
    } catch {
      // fallback
      try {
        const textarea = document.createElement('textarea');
        textarea.value = textToCopy || '';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
      } catch {
        // ignore
      }
    }
  };

  const doDelete = async () => {
    if (!message?._id) return;
    if (!window.confirm('Delete this message?')) return;
    try {
      await axios.delete(`/api/messages/${message._id}`);
      if (typeof onRefresh === 'function') onRefresh();
    } catch (error) {
      console.error('Error deleting message:', error);
      alert('Failed to delete message. You can only delete your own messages.');
    }
  };

  const doReply = () => {
    if (typeof onReply !== 'function') return;
    const senderName = message?.sender
      ? `${message.sender.firstName || ''} ${message.sender.lastName || ''}`.trim() || 'Message'
      : 'Message';
    onReply({
      id: message?._id,
      senderName,
      content: (parsedReply?.body ?? rawText ?? '').trim()
    });
  };

  const doInfo = () => {
    const sender = message?.sender
      ? `${message.sender.firstName || ''} ${message.sender.lastName || ''}`.trim()
      : 'Unknown';
    const when = message?.createdAt ? new Date(message.createdAt).toLocaleString() : '';
    const type = message?.messageType || 'text';
    alert(`Message info\n\nFrom: ${sender}\nTime: ${when}\nType: ${type}`);
  };

  const setReaction = (emoji) => {
    persistMeta({ ...meta, reaction: meta.reaction === emoji ? '' : emoji });
  };

  const togglePinned = () => persistMeta({ ...meta, pinned: !meta.pinned });
  const toggleStarred = () => persistMeta({ ...meta, starred: !meta.starred });

  const doToggleSelect = () => {
    if (typeof onToggleSelect === 'function') {
      onToggleSelect(message);
      return;
    }
  };

  const doForward = () => {
    if (typeof onForward === 'function') {
      onForward(message);
      return;
    }
    // fallback behavior: copy
    doCopy();
  };

  const handleDownload = async (fileUrl, fileName) => {
    try {
      const fullUrl = fileUrl.startsWith('http') ? fileUrl : `http://localhost:5000${fileUrl}`;
      const response = await axios.get(fullUrl, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', fileName || 'file');
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error downloading file:', error);
      alert('Failed to download file. Please try again.');
    }
  };

  if (!message) return null;

  const handleClick = (e) => {
    // When user is selecting multiple messages, normal click toggles selection.
    if (selectionMode) {
      e.preventDefault();
      if (typeof onToggleSelect === 'function') onToggleSelect(message);
      return;
    }
  };

  return (
    <div
      className={`flex ${isOwn ? 'justify-end' : 'justify-start'} animate-slide-in`}
      onContextMenu={handleContextMenu}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onClick={handleClick}
    >
      <div className="relative">
      <div ref={anchorRef} className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
        isOwn
          ? 'bg-primary-600 text-white rounded-br-none'
          : 'bg-white text-gray-800 rounded-bl-none border border-gray-200'
      } ${isSelected ? 'ring-2 ring-primary-500' : ''}`}>
        {isSelected && (
          <div className={`absolute -top-2 ${isOwn ? '-left-2' : '-right-2'} w-6 h-6 rounded-full bg-primary-600 text-white text-xs flex items-center justify-center border-2 border-white`}>
            ✓
          </div>
        )}
        <div className="select-text">
        {(meta.pinned || meta.starred) && (
          <div className={`text-[10px] mb-1 flex items-center space-x-2 ${isOwn ? 'text-primary-100' : 'text-gray-500'}`}>
            {meta.pinned && <span>📌 Pinned</span>}
            {meta.starred && <span>⭐ Starred</span>}
          </div>
        )}
        {!isOwn && message.sender && (
          <div className="text-xs font-semibold mb-1 opacity-75">
            {message.sender.firstName || ''} {message.sender.lastName || ''}
          </div>
        )}

        {parsedReply && (
          <div className={`mb-2 rounded-md px-3 py-2 border-l-4 ${isOwn ? 'bg-primary-700 border-l-white/70' : 'bg-gray-50 border-l-primary-600'}`}>
            <div className={`text-xs font-semibold ${isOwn ? 'text-primary-100' : 'text-gray-700'} truncate`}>{parsedReply.senderName}</div>
            <div className={`text-xs ${isOwn ? 'text-primary-100' : 'text-gray-500'} truncate`}>{parsedReply.snippet}</div>
          </div>
        )}
        
        {message.messageType === 'image' ? (
          <div>
            {message.fileUrl && (
              <img
                src={message.fileUrl.startsWith('http') ? message.fileUrl : `http://localhost:5000${message.fileUrl}`}
                alt="Shared image"
                className="max-w-full h-auto rounded-lg cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => onImageClick(message.fileUrl.startsWith('http') ? message.fileUrl : `http://localhost:5000${message.fileUrl}`)}
                onError={(e) => {
                  e.target.style.display = 'none';
                }}
              />
            )}
            {message.content && (
              <p className="mt-2 text-sm">{message.content}</p>
            )}
          </div>
        ) : message.messageType === 'file' ? (
          <div>
            <div className="flex items-center space-x-2 p-2 bg-gray-100 rounded">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <div className="flex-1">
                <p className="text-sm font-medium">{message.fileName || 'File'}</p>
                <p className="text-xs opacity-75">
                  {message.fileSize ? `${(message.fileSize / 1024).toFixed(2)} KB` : 'Unknown size'}
                </p>
              </div>
              <button
                onClick={() => handleDownload(message.fileUrl, message.fileName)}
                className="p-1 hover:bg-gray-200 rounded transition-colors"
                title="Download"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                </svg>
              </button>
            </div>
            {message.content && (
              <p className="mt-2 text-sm">{message.content}</p>
            )}
          </div>
        ) : (
          <p className="text-sm whitespace-pre-wrap">{parsedReply ? parsedReply.body : (message.content || '')}</p>
        )}
        </div>
        
        <div className={`text-xs mt-1 ${isOwn ? 'text-primary-100' : 'text-gray-500'}`}>
          {formatTime(message.createdAt)}
          {message.isEncrypted && (
            <span className="ml-2">🔒</span>
          )}
        </div>
      </div>

      {meta.reaction && (
        <div className={`absolute -bottom-3 ${isOwn ? 'right-2' : 'left-2'} text-sm bg-white border border-gray-200 rounded-full px-2 py-0.5 shadow-sm`}>
          {meta.reaction}
        </div>
      )}

      {menuOpen && (
        <div
          ref={menuRef}
          className="fixed z-50 w-56 rounded-xl border border-gray-700/30 bg-gray-900 text-gray-100 shadow-xl overflow-hidden"
          style={menuStyle ?? undefined}
        >
          <div className="px-3 py-2 flex items-center justify-between space-x-1 border-b border-gray-700/40">
            {['👍', '❤️', '😂', '😮', '😢', '🙏'].map((emo) => (
              <button
                key={emo}
                type="button"
                onClick={() => {
                  setReaction(emo);
                  closeMenu();
                }}
                className="w-8 h-8 rounded-full hover:bg-gray-800 flex items-center justify-center"
                title="React"
              >
                {emo}
              </button>
            ))}
            <button
              type="button"
              onClick={() => closeMenu()}
              className="w-8 h-8 rounded-full hover:bg-gray-800 flex items-center justify-center"
              title="More"
            >
              +
            </button>
          </div>

          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={() => { doInfo(); closeMenu(); }}>Message info</button>
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={() => { doReply(); closeMenu(); }}>Reply</button>
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={() => { doCopy(); closeMenu(); }}>Copy</button>
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={() => { doForward(); closeMenu(); }}>Forward</button>
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={() => { togglePinned(); closeMenu(); }}>Pin</button>
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={() => { toggleStarred(); closeMenu(); }}>Star</button>
          <div className="border-t border-gray-700/40" />
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800" onClick={() => { doToggleSelect(); closeMenu(); }}>Select</button>
          <button type="button" className="w-full text-left px-4 py-2 hover:bg-gray-800 text-red-300" onClick={() => { doDelete(); closeMenu(); }}>Delete</button>
        </div>
      )}
      </div>
    </div>
  );
};

export default MessageBubble;
