const mongoose = require('mongoose');

const clinicSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
    },
    keycloakId: { // Link to the Keycloak User (User with role 'clinic')
        type: String,
        required: true,
        unique: true,
    },
    email: {
        type: String,
        required: true,
        unique: true,
    },
    address: {
        type: String,
    },
    phone: {
        type: String,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    consultationFee: {
        type: Number,
        default: 500, // Default fee for booking
    },
    rating: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
    },
    specialization: {
        type: String,
        default: 'General Medicine'
    },
    isVerified: {
        type: Boolean,
        default: false
    },
    isDeleted: {
        type: Boolean,
        default: false
    },
    deletedAt: {
        type: Date
    }
});

module.exports = mongoose.model('Clinic', clinicSchema);
