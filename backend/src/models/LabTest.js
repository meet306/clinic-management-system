const mongoose = require('mongoose');

const checkClinicId = async function () {
    if (this.clinicId) {
        const Clinic = mongoose.model('Clinic');
        const clinic = await Clinic.findById(this.clinicId);
        if (!clinic) {
            throw new Error('Invalid clinicId: Clinic does not exist');
        }
    }
};

const labTestSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    code: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String, // e.g., "Hematology", "Radiology", "Biochemistry"
        required: true,
        trim: true
    },
    price: {
        type: Number,
        required: true,
        min: 0
    },
    description: {
        type: String,
        trim: true
    },
    clinicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: true
    },
    isActive: {
        type: Boolean,
        default: true
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Middleware to validate clinicId
labTestSchema.pre('save', checkClinicId);

// Compound index to ensure unique test codes per clinic
labTestSchema.index({ clinicId: 1, code: 1 }, { unique: true });

const LabTest = mongoose.model('LabTest', labTestSchema);

module.exports = LabTest;
