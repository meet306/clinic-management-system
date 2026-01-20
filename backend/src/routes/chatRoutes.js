const express = require('express');
const router = express.Router();
const { getChatHistory, saveMessage, markMessagesAsRead } = require('../controllers/chatController');
const protect = require('../middleware/authMiddleware');

router.get('/history/:otherUserId', protect, getChatHistory);
router.post('/message', protect, saveMessage);
router.put('/read/:otherUserId', protect, markMessagesAsRead);

module.exports = router;
