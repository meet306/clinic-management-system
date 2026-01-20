const mongoose = require('mongoose');

const checkReferences = async function () {
    if (this.clinicId) {
        const Clinic = mongoose.model('Clinic');
        const clinic = await Clinic.findById(this.clinicId);
        if (!clinic) throw new Error('Invalid clinicId: Clinic does not exist');
    }
    if (this.patientId) {
        const Patient = mongoose.model('Patient');
        const patient = await Patient.findById(this.patientId);
        if (!patient) throw new Error('Invalid patientId: Patient does not exist');
    }
    if (this.testId) {
        const LabTest = mongoose.model('LabTest');
        const labTest = await LabTest.findById(this.testId);
        if (!labTest) throw new Error('Invalid testId: LabTest does not exist');
    }
};

const testReportSchema = new mongoose.Schema({
    patientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Patient',
        required: true
    },
    clinicId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: true
    },
    doctorId: { // Optional, purely for record
        type: String,
        required: false
    },
    testId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'LabTest',
        required: true
    },
    testName: { // Snapshot of the name in case the original test is deleted/renamed
        type: String,
        required: true
    },
    visitId: { // Optional link to a specific visit
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Visit',
        required: false
    },
    reportDate: {
        type: Date,
        default: Date.now
    },
    resultSummary: { // e.g., "Normal", "High", "Positive"
        type: String,
        required: true
    },
    findings: { // Detailed text findings
        type: String,
        required: false // Optional if fileUrl is present
    },
    fileUrl: { // Path to uploaded file
        type: String,
        required: false
    },
    price: {
        type: Number,
        required: true
    },
    paymentStatus: {
        type: String,
        enum: ['Pending', 'Paid', 'Failed'],
        default: 'Pending'
    },
    status: {
        type: String,
        enum: ['Pending', 'Completed', 'Cancelled'],
        default: 'Completed'
    },
    createdAt: {
        type: Date,
        default: Date.now
    }
});

// Middleware to validate references
testReportSchema.pre('save', checkReferences);

const TestReport = mongoose.model('TestReport', testReportSchema);

module.exports = TestReport;
