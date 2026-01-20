require('dotenv').config();
const mongoose = require('mongoose');
const Clinic = require('../src/models/Clinic');
const Patient = require('../src/models/Patient');
const Appointment = require('../src/models/Appointment');
// const User = require('../src/models/User'); // User model not verified, skipping

const verify = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to MongoDB');

        const clinicCount = await Clinic.countDocuments();
        const patientCount = await Patient.countDocuments();
        const appointmentCount = await Appointment.countDocuments();

        console.log('-----------------------------------');
        console.log(`Clinics Found:      ${clinicCount}`);
        console.log(`Patients Found:     ${patientCount}`);
        console.log(`Appointments Found: ${appointmentCount}`);
        console.log('-----------------------------------');

        if (clinicCount < 50) {
            console.warn('WARNING: Clinic count is less than 50. Seeding might be incomplete.');
        } else {
            console.log('SUCCESS: Clinic seeding looks sufficient.');
        }

        process.exit(0);
    } catch (error) {
        console.error('Verification Failed:', error);
        process.exit(1);
    }
};

verify();
