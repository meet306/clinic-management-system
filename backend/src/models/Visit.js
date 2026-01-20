const mongoose = require('mongoose');

const visitSchema = new mongoose.Schema({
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
        default: Date.now,
    },
    diagnosis: {
        type: String,
        required: true,
    },
    notes: {
        type: String,
    },
    prescriptions: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Prescription',
    }],
    billAmount: {
        type: Number,
        default: 0
    },
    paymentStatus: {
        type: String,
        enum: ['unpaid', 'paid'],
        default: 'unpaid'
    }
});

module.exports = mongoose.model('Visit', visitSchema);
