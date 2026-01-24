const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema({
    // Link to Keycloak User ID
    keycloakId: {
        type: String,
        required: true,
        unique: true
    },
    // Which clinic they belong to
    clinic: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: true
    },
    name: {
        type: String,
        required: true
    },
    email: {
        type: String,
        required: true,
        // unique: true // Handled by business logic checking/Keycloak
    },
    role: {
        type: String,
        enum: ['doctor', 'nurse', 'receptionist'],
        required: true
    },
    specialization: {
        type: String,
        // Only relevant for doctors
    },
    phone: {
        type: String
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

// Compound index to ensure email is unique per clinic? 
// No, Keycloak requires email to be unique system-wide usually. 
// So filtering by email should find the unique user.

module.exports = mongoose.model('Staff', staffSchema);
