const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
    sender: {
        type: String, // Can be Clinic ID or Patient ID (or User ID)
        required: true
    },
    senderModel: {
        type: String,
        required: true,
        enum: ['Clinic', 'Patient', 'User'] // Flexible for future
    },
    receiver: {
        type: String,
        required: true
    },
    receiverModel: {
        type: String,
        required: true,
        enum: ['Clinic', 'Patient', 'User']
    },
    message: {
        type: String,
        required: true
    },
    isRead: {
        type: Boolean,
        default: false
    },
    timestamp: {
        type: Date,
        default: Date.now
    }
});

// Index for faster queries of chat history between two users
messageSchema.index({ sender: 1, receiver: 1 });
messageSchema.index({ timestamp: 1 });

module.exports = mongoose.model('Message', messageSchema);
