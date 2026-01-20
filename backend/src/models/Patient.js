const mongoose = require('mongoose');

const patientSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
    },
    keycloakId: { // Link to the Keycloak User (User with role 'patient')
        type: String,
        required: true, // Every patient must have a login
        unique: true,
    },
    clinics: [{ // Patient can belong to multiple clinics
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
    }],
    email: {
        type: String,
    },
    dateOfBirth: {
        type: Date,
    },
    gender: {
        type: String,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

module.exports = mongoose.model('Patient', patientSchema);
