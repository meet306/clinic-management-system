const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
    visit: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Visit',
        required: true,
    },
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
    medicines: [{
        name: { type: String, required: true },
        dosage: { type: String, required: true },
        frequency: { type: String },
        duration: { type: String }
    }],
    date: {
        type: Date,
        default: Date.now,
    }
});

module.exports = mongoose.model('Prescription', prescriptionSchema);
