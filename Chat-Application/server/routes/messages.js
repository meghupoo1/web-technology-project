const express = require('express');
const Message = require('../models/Message');
const Chat = require('../models/Chat');
const Group = require('../models/Group');
const auth = require('../middleware/auth');
const { encrypt, decrypt } = require('../utils/encryption');
const router = express.Router();

// Send message
router.post('/', auth, async (req, res) => {
  try {
    const { chatId, content, messageType, fileUrl, fileName, fileSize, isEncrypted } = req.body;

    if (!chatId) {
      return res.status(400).json({ message: 'Chat ID is required' });
    }

    // Verify user is part of chat (check both Chat and Group collections)
    let chat = await Chat.findOne({
      _id: chatId,
      participants: req.user._id
    });

    let isGroupChat = false;
    // If not found in Chat, check Group collection
    if (!chat) {
      const group = await Group.findOne({
        _id: chatId,
        participants: req.user._id
      });
      if (group) {
        isGroupChat = true;
        // Create a virtual chat object from group
        chat = {
          _id: group._id,
          participants: group.participants,
          isGroup: true
        };
      }
    } else {
      isGroupChat = chat.isGroup;
    }

    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    let messageContent = content || '';
    let encryptedContent = '';

    if (isEncrypted && messageContent) {
      encryptedContent = encrypt(messageContent);
      messageContent = ''; // Don't store plain text when encrypted
    }

    // Create and save message to database
    const message = new Message({
      chat: chatId,
      sender: req.user._id,
      content: messageContent,
      messageType: messageType || 'text',
      fileUrl: fileUrl || '',
      fileName: fileName || '',
      fileSize: fileSize || 0,
      isEncrypted,
      encryptedContent
    });

    await message.save();
    await message.populate('sender', 'firstName lastName profilePicture');

    // Update chat's last message (for both Chat and Group collections)
    if (isGroupChat) {
      // Update Group collection
      await Group.findByIdAndUpdate(chatId, {
        lastMessage: message._id,
        lastMessageTime: new Date()
      });
      // Also update Chat collection for compatibility
      await Chat.findByIdAndUpdate(chatId, {
        lastMessage: message._id,
        lastMessageTime: new Date()
      });
    } else {
      // For private chats, update Chat collection
      await Chat.findByIdAndUpdate(chatId, {
        lastMessage: message._id,
        lastMessageTime: new Date()
      });
    }

    res.status(201).json({ message });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get messages for a chat
router.get('/chat/:chatId', auth, async (req, res) => {
  try {
    const { chatId } = req.params;
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const skip = (page - 1) * limit;

    // Verify user is part of chat (check both Chat and Group collections)
    let chat = await Chat.findOne({
      _id: chatId,
      participants: req.user._id
    });

    // If not found in Chat, check Group collection
    if (!chat) {
      const group = await Group.findOne({
        _id: chatId,
        participants: req.user._id
      });
      if (!group) {
        return res.status(404).json({ message: 'Chat not found' });
      }
    }

    // Get all messages for this chat (stored in messages collection)
    // Sort by createdAt ascending (oldest first) for proper chat history display
    const messages = await Message.find({ chat: chatId })
      .populate('sender', 'firstName lastName profilePicture')
      .sort({ createdAt: 1 }) // Oldest first
      .limit(limit)
      .skip(skip);

    // Decrypt messages if needed
    const decryptedMessages = messages.map(msg => {
      const messageObj = msg.toObject();
      if (messageObj.isEncrypted && messageObj.encryptedContent) {
        try {
          messageObj.content = decrypt(messageObj.encryptedContent);
        } catch (error) {
          messageObj.content = '[Encrypted message - decryption failed]';
        }
      }
      return messageObj;
    });

    res.json({ messages: decryptedMessages });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete message
router.delete('/:id', auth, async (req, res) => {
  try {
    const message = await Message.findById(req.params.id);

    if (!message) {
      return res.status(404).json({ message: 'Message not found' });
    }

    if (message.sender.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'You can only delete your own messages' });
    }

    await Message.findByIdAndDelete(req.params.id);
    res.json({ message: 'Message deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
