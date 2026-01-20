const mongoose = require('mongoose');

const PaymentSchema = new mongoose.Schema({
    orderId: { type: String, required: true },
    paymentId: { type: String },
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    clinic: { type: mongoose.Schema.Types.ObjectId, ref: 'Clinic', required: true },
    visit: { type: mongoose.Schema.Types.ObjectId, ref: 'Visit' },
    appointment: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
    report: { type: mongoose.Schema.Types.ObjectId, ref: 'TestReport' },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'INR' },
    status: { type: String, enum: ['created', 'captured', 'failed', 'refunded'], default: 'created' },
    invoiceNumber: { type: String, unique: true },
    date: { type: Date, default: Date.now }
});

module.exports = mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
