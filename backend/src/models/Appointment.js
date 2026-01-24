const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
    patient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Patient',
        required: true,
    },
    clinic: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: true,
    },
    date: {
        type: Date,
        required: true,
    },
    timeslot: {
        type: String, // e.g. "09:00", "10:30"
        required: true,
    },
    status: {
        type: String,
        enum: ['pending', 'confirmed', 'cancelled', 'completed'],
        default: 'pending',
    },
    type: {
        type: String,
        enum: ['in-person', 'video'],
        default: 'in-person'
    },
    meetingLink: {
        type: String // Optional, can use ID
    },
    cancellationReason: {
        type: String
    },
    cancelledBy: {
        type: String,
        enum: ['patient', 'clinic']
    },
    reason: {
        type: String,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    billAmount: {
        type: Number,
        default: 0
    },
    paymentStatus: {
        type: String,
        enum: ['unpaid', 'paid', 'refunded'],
        default: 'unpaid'
    },
    paymentId: {
        type: String // Razorpay payment ID
    },
    reminderSent: {
        type: Boolean,
        default: false
    },
    shortTermReminderSent: {
        type: Boolean,
        default: false
    }
});

// Compound index to prevent double booking active appointments
appointmentSchema.index(
    { clinic: 1, date: 1, timeslot: 1 },
    {
        unique: true,
        partialFilterExpression: { status: { $ne: "cancelled" } }
    }
);

module.exports = mongoose.model('Appointment', appointmentSchema);
