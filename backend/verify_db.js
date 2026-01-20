const mongoose = require('mongoose');
const dotenv = require('dotenv');
const Clinic = require('./src/models/Clinic');
const Patient = require('./src/models/Patient');
const Appointment = require('./src/models/Appointment');
const Payment = require('./src/models/Payment');

dotenv.config();

const verifyDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Connected to MongoDB.");

        const clinicCount = await Clinic.countDocuments();
        const patientCount = await Patient.countDocuments();
        const apptCount = await Appointment.countDocuments();
        const paymentCount = await Payment.countDocuments();

        console.log(`Clinics: ${clinicCount}`);
        console.log(`Patients: ${patientCount}`);
        console.log(`Appointments: ${apptCount}`);
        console.log(`Payments: ${paymentCount}`);

        if (clinicCount === 0) {
            console.log("WARNING: No clinics found. Admin dashboard will be empty.");
        }

        mongoose.connection.close();
    } catch (error) {
        console.error("DB Verification Error:", error);
    }
};

verifyDB();
