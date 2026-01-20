const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
    clinic: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: true,
    },
    patient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Patient',
        required: true,
    },
    rating: {
        type: Number,
        required: true,
        min: 1,
        max: 5,
    },
    comment: {
        type: String,
        trim: true,
    },
    clinicReply: {
        type: String,
        trim: true,
    },
    repliedAt: {
        type: Date,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

// Prevent multiple reviews from the same patient for the same clinic
reviewSchema.index({ clinic: 1, patient: 1 }, { unique: true });

module.exports = mongoose.model('Review', reviewSchema);
