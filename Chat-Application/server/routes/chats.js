const express = require('express');
const Chat = require('../models/Chat');
const Group = require('../models/Group');
const Message = require('../models/Message');
const User = require('../models/User');
const auth = require('../middleware/auth');
const router = express.Router();

// Create or get private chat
router.post('/private', auth, async (req, res) => {
  try {
    const { participantId } = req.body;

    if (!participantId) {
      return res.status(400).json({ message: 'Participant ID is required' });
    }

    // Check if chat already exists
    let chat = await Chat.findOne({
      isGroup: false,
      participants: { $all: [req.user._id, participantId] }
    }).populate('participants', 'firstName lastName profilePicture');

    if (!chat) {
      chat = new Chat({
        participants: [req.user._id, participantId],
        isGroup: false
      });
      await chat.save();
      await chat.populate('participants', 'firstName lastName profilePicture');
    }

    res.json({ chat });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create group chat
router.post('/group', auth, async (req, res) => {
  try {
    const { groupName, participantIds, groupPicture } = req.body;

    if (!groupName || !participantIds || participantIds.length === 0) {
      return res.status(400).json({ message: 'Group name and participants are required' });
    }

    const participants = [req.user._id, ...participantIds];

    // Create group in 'groups' collection
    const group = new Group({
      participants,
      groupName,
      groupAdmin: req.user._id,
      groupPicture: groupPicture || ''
    });

    await group.save();
    await group.populate('participants', 'firstName lastName profilePicture');
    await group.populate('groupAdmin', 'firstName lastName');

    // Also create a Chat entry for compatibility
    const chat = new Chat({
      participants,
      isGroup: true,
      groupName,
      groupAdmin: req.user._id,
      groupPicture: groupPicture || '',
      _id: group._id // Use same ID
    });

    await chat.save();

    res.json({ chat: group });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get all chats for user
router.get('/', auth, async (req, res) => {
  try {
    // Get private chats
    const privateChats = await Chat.find({
      participants: req.user._id,
      isGroup: false
    })
    .populate('participants', 'firstName lastName profilePicture isOnline')
    .populate('lastMessage')
    .sort({ lastMessageTime: -1, updatedAt: -1 });

    // Get group chats from Group collection
    const groups = await Group.find({
      participants: req.user._id
    })
    .populate('participants', 'firstName lastName profilePicture isOnline')
    .populate('groupAdmin', 'firstName lastName')
    .populate('lastMessage')
    .sort({ lastMessageTime: -1, updatedAt: -1 });

    // Convert groups to chat format for compatibility
    const groupChats = groups.map(group => ({
      _id: group._id,
      participants: group.participants,
      isGroup: true,
      groupName: group.groupName,
      groupAdmin: group.groupAdmin,
      groupPicture: group.groupPicture,
      lastMessage: group.lastMessage,
      lastMessageTime: group.lastMessageTime,
      createdAt: group.createdAt,
      updatedAt: group.updatedAt
    }));

    // Combine and sort all chats
    const allChats = [...privateChats, ...groupChats].sort((a, b) => {
      const timeA = a.lastMessageTime || a.updatedAt || a.createdAt;
      const timeB = b.lastMessageTime || b.updatedAt || b.createdAt;
      return new Date(timeB) - new Date(timeA);
    });

    res.json({ chats: allChats });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get single chat
router.get('/:id', auth, async (req, res) => {
  try {
    const chat = await Chat.findOne({
      _id: req.params.id,
      participants: req.user._id
    })
    .populate('participants', 'firstName lastName profilePicture isOnline')
    .populate('groupAdmin', 'firstName lastName');

    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    res.json({ chat });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Add members to group
router.post('/:id/members', auth, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);

    if (!chat || !chat.isGroup) {
      return res.status(404).json({ message: 'Group chat not found' });
    }

    if (chat.groupAdmin.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only admin can add members' });
    }

    const { memberIds } = req.body;
    chat.participants = [...new Set([...chat.participants, ...memberIds])];
    await chat.save();
    await chat.populate('participants', 'firstName lastName profilePicture');

    res.json({ chat });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Remove member from group
router.delete('/:id/members/:memberId', auth, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);

    if (!chat || !chat.isGroup) {
      return res.status(404).json({ message: 'Group chat not found' });
    }

    if (chat.groupAdmin.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only admin can remove members' });
    }

    chat.participants = chat.participants.filter(
      p => p.toString() !== req.params.memberId
    );
    await chat.save();
    await chat.populate('participants', 'firstName lastName profilePicture');

    res.json({ chat });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update group picture
router.put('/:id/picture', auth, async (req, res) => {
  try {
    const { groupPicture } = req.body;
    const chat = await Chat.findById(req.params.id);

    if (!chat || !chat.isGroup) {
      return res.status(404).json({ message: 'Group chat not found' });
    }

    // Update both Chat and Group collections
    chat.groupPicture = groupPicture;
    await chat.save();

    // Also update in Group collection
    await Group.findByIdAndUpdate(req.params.id, { groupPicture });

    await chat.populate('participants', 'firstName lastName profilePicture isOnline');
    await chat.populate('groupAdmin', 'firstName lastName');

    res.json({ chat });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete chat (remove user from participants)
router.delete('/:id', auth, async (req, res) => {
  try {
    const chat = await Chat.findById(req.params.id);

    if (!chat) {
      return res.status(404).json({ message: 'Chat not found' });
    }

    if (chat.isGroup) {
      // For groups, remove user from participants
      chat.participants = chat.participants.filter(
        p => p.toString() !== req.user._id.toString()
      );
      await chat.save();
    } else {
      // For private chats, delete the chat
      await Chat.findByIdAndDelete(req.params.id);
    }

    res.json({ message: 'Chat deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
