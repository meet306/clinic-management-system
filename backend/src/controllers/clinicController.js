const Clinic = require('../models/Clinic');
const Patient = require('../models/Patient');
const Visit = require('../models/Visit');
const Prescription = require('../models/Prescription');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');
const { faker } = require('@faker-js/faker');

// Helper to get clinic ID from authenticated user
const getClinicId = async (keycloakId) => {
    const clinic = await Clinic.findOne({ keycloakId });
    return clinic ? clinic._id : null;
};

const { generateClinicInsight } = require('../services/aiService');

// @desc    Get all patients for the logged-in clinic with Pagination, Search
// @route   GET /api/clinic/patients
// @access  Private/Clinic
const getPatients = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search || '';

        let query = { clinics: clinicId };

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }

        const total = await Patient.countDocuments(query);
        const patients = await Patient.find(query)
            .sort({ name: 1 })
            .skip(skip)
            .limit(limit);

        res.json({
            data: patients,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const { initKeycloakAdmin } = require('../config/keycloakAdmin');

// @desc    Create a new patient
// @route   POST /api/clinic/patients
// @access  Private/Clinic
const createPatient = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const { name, email, password, dateOfBirth, gender } = req.body;

        // 1. Check if patient exists in DB (by email) - Optional but good practice
        let patient = await Patient.findOne({ email });

        // If patient exists in our DB, we just link them (assuming they already have Keycloak user)
        // But for this automation, let's assume new patient = new user mainly.
        // If patient exists, just link:
        if (patient) {
            if (!patient.clinics.includes(clinicId)) {
                patient.clinics.push(clinicId);
                await patient.save();
            }
            return res.status(200).json(patient);
        }

        // 2. Initialize Keycloak Admin
        const kcAdmin = await initKeycloakAdmin();

        // 3. Create User in Keycloak
        const username = email.split('@')[0] + '_pat'; // Suffix to avoid collision with clinic admins if same email used
        // Or just use email as username if unique. Let's use email prefix.

        let keycloakId;

        // Check if user exists in Keycloak already?
        const existingUsers = await kcAdmin.users.find({ email: email });
        if (existingUsers.length > 0) {
            // User exists in Keycloak but not in Mongo? Or we just link them.
            keycloakId = existingUsers[0].id;
        } else {
            const newUser = await kcAdmin.users.create({
                username: username,
                email: email,
                enabled: true,
                emailVerified: true,
                credentials: [{
                    type: 'password',
                    value: password,
                    temporary: false,
                }],
            });
            keycloakId = newUser.id;
        }

        // 4. Assign 'patient' role
        const allRoles = await kcAdmin.roles.find();
        const role = allRoles.find(r => r.name === 'patient');

        if (role) {
            await kcAdmin.users.addRealmRoleMappings({
                id: keycloakId,
                roles: [{ id: role.id, name: role.name }],
            });
            console.log(`DEBUG: Assigned 'patient' role to ${username}`);
        } else {
            console.error("DEBUG: 'patient' role NOT FOUND in Keycloak realm roles!");
        }

        // 5. Create Patient in MongoDB
        patient = await Patient.create({
            name,
            keycloakId,
            email,
            dateOfBirth,
            gender,
            clinics: [clinicId] // Associate with this clinic
        });

        res.status(201).json(patient);
    } catch (error) {
        console.error("Error creating patient:", error);
        if (error.response?.status === 409) {
            return res.status(409).json({ message: 'User already exists in Keycloak (conflict)' });
        }
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get patient details
// @route   GET /api/clinic/patients/:id
// @access  Private/Clinic
const getPatientById = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const patient = await Patient.findOne({ _id: req.params.id, clinics: clinicId });

        if (!patient) return res.status(404).json({ message: 'Patient not found or not authorized' });

        // Fetch visits as well
        const visits = await Visit.find({ patient: patient._id, clinic: clinicId })
            .populate('prescriptions')
            .sort({ date: -1 });

        res.json({ patient, visits });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Add a visit (Medical Record)
// @route   POST /api/clinic/patients/:id/visits
// @access  Private/Clinic
const addVisit = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const { diagnosis, notes, medicines, billAmount } = req.body;
        const patientId = req.params.id;

        // Verify patient belongs to clinic
        const patient = await Patient.findOne({ _id: patientId, clinics: clinicId });
        if (!patient) return res.status(404).json({ message: 'Patient not found or not authorized' });

        // Create Visit
        const visit = await Visit.create({
            patient: patientId,
            clinic: clinicId,
            diagnosis,
            notes,
            billAmount: billAmount || 0,
            paymentStatus: 'unpaid' // Patients can pay online later
        });

        // Create Prescription if medicines provided
        if (medicines && medicines.length > 0) {
            const prescription = await Prescription.create({
                visit: visit._id,
                patient: patientId,
                clinic: clinicId,
                medicines
            });
            visit.prescriptions.push(prescription._id);
            await visit.save();
        }

        // NOTE: Payment is NOT auto-created here
        // Patients will pay online via the Patient Dashboard
        // When they pay, the payment will be recorded and visit status updated

        res.status(201).json(visit);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getAppointments = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search || '';
        const sortField = req.query.sortBy || 'date';
        const sortOrder = req.query.order === 'desc' ? -1 : 1;
        const status = req.query.status;

        let query = { clinic: clinicId };

        if (status) query.status = status;

        if (search) {
            // Find patients matching the name or email
            const matchingPatients = await Patient.find({
                $or: [
                    { name: { $regex: search, $options: 'i' } },
                    { email: { $regex: search, $options: 'i' } }
                ]
            }).select('_id');

            const patientIds = matchingPatients.map(p => p._id);
            query.patient = { $in: patientIds };
        }

        if (req.query.date) {
            const start = new Date(req.query.date);
            start.setHours(0, 0, 0, 0);
            const end = new Date(req.query.date);
            end.setHours(23, 59, 59, 999);
            query.date = { $gte: start, $lte: end };
        }

        const total = await Appointment.countDocuments(query);
        const appointments = await Appointment.find(query)
            .populate('patient', 'name email')
            .sort({ [sortField]: sortOrder })
            .skip(skip)
            .limit(limit);

        res.json({
            data: appointments,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get detailed clinic stats for analytics
// @route   GET /api/clinic/stats
const getClinicStats = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic not found' });

        const totalPatients = await Patient.countDocuments({ clinics: clinicId });
        const totalVisits = await Visit.countDocuments({ clinic: clinicId });
        const totalAppointments = await Appointment.countDocuments({ clinic: clinicId });

        // 1. Visit Trends (Last 7 Days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        const visitsByDay = await Visit.aggregate([
            { $match: { clinic: clinicId, date: { $gte: sevenDaysAgo } } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } }, count: { $sum: 1 } } },
            { $sort: { "_id": 1 } }
        ]);

        // 2. Revenue Analytics (Total & Monthly Trend)
        // Calculate total revenue from ALL PAYMENTS (Appointments + Visits)
        const revenueStats = await Payment.aggregate([
            { $match: { clinic: clinicId, status: { $in: ['captured', 'paid'] } } },
            { $group: { _id: null, total: { $sum: "$amount" } } }
        ]);
        const totalRevenue = revenueStats.length > 0 ? revenueStats[0].total : 0;

        // Daily Revenue Trend (Last 7 Days)
        const revenueByDay = await Payment.aggregate([
            { $match: { clinic: clinicId, status: { $in: ['captured', 'paid'] }, date: { $gte: sevenDaysAgo } } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } }, amount: { $sum: "$amount" } } },
            { $sort: { "_id": 1 } }
        ]);

        // 3. Status Distributions
        const appointmentStatus = await Appointment.aggregate([
            { $match: { clinic: clinicId } },
            { $group: { _id: "$status", count: { $sum: 1 } } }
        ]);

        const paymentStatus = await Appointment.aggregate([
            { $match: { clinic: clinicId } },
            { $group: { _id: "$paymentStatus", count: { $sum: 1 } } }
        ]);

        // Transform distributions to cleaner objects
        const formatStatus = (arr) => arr.reduce((acc, curr) => {
            acc[curr._id] = curr.count;
            return acc;
        }, {});

        res.json({
            clinicId,
            totalPatients,
            totalVisits,
            totalAppointments,
            totalRevenue,
            visitsByDay,
            revenueByDay,
            appointmentStatus: formatStatus(appointmentStatus),
            paymentStatus: formatStatus(paymentStatus)
        });
    } catch (error) {
        console.error("Stats Error:", error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update patient details
// @route   PUT /api/clinic/patients/:id
// @access  Private/Clinic
const updatePatient = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const { name, dateOfBirth, gender } = req.body;
        const patient = await Patient.findOneAndUpdate(
            { _id: req.params.id, clinics: clinicId },
            { name, dateOfBirth, gender },
            { new: true }
        );

        if (!patient) return res.status(404).json({ message: 'Patient not found or not authorized' });

        res.json(patient);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete patient (unlink from clinic)
// @route   DELETE /api/clinic/patients/:id
// @access  Private/Clinic
const deletePatient = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const patient = await Patient.findOne({ _id: req.params.id, clinics: clinicId });
        if (!patient) return res.status(404).json({ message: 'Patient not found or not authorized' });

        // 1. Cleanup visits for THIS clinic only
        const visits = await Visit.find({ patient: patient._id, clinic: clinicId });
        for (const visit of visits) {
            await Prescription.deleteMany({ visit: visit._id });
            await visit.deleteOne();
        }

        // 2. Remove this clinic from patient's list
        patient.clinics = patient.clinics.filter(id => id.toString() !== clinicId.toString());

        if (patient.clinics.length === 0) {
            // Orchestrate Keycloak deletion if no clinics left
            try {
                const kcAdmin = await initKeycloakAdmin();
                await kcAdmin.users.del({ id: patient.keycloakId });
            } catch (err) {
                console.error("Keycloak cleanup failed for orphaned patient:", err.message);
            }
            await Patient.findByIdAndDelete(req.params.id);
        } else {
            await patient.save();
        }

        res.json({ message: 'Patient record and medical history unlinked successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Seed a fake patient
// @route   POST /api/clinic/patients/seed
// @access  Private/Clinic
const seedPatient = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        // Generate Fake Data
        const gender = faker.person.sexType(); // 'male' or 'female'
        const firstName = faker.person.firstName(gender);
        const lastName = faker.person.lastName();
        const name = `${firstName} ${lastName}`;
        const email = faker.internet.email({ firstName, lastName });
        const dateOfBirth = faker.date.birthdate({ min: 18, max: 90, mode: 'age' });
        const password = '1234'; // Default password for seeded users

        // Reuse Logic: Create in Keycloak + Mongo
        // 1. Check existence (unlikely with faker but good safety)
        let patient = await Patient.findOne({ email });
        if (patient) {
            return res.status(409).json({ message: 'Randomly generated email already exists, try again' });
        }

        // 2. Initialize Keycloak
        const kcAdmin = await initKeycloakAdmin();
        const username = email.split('@')[0] + '_pat';

        // 3. Create Keycloak User
        const newUser = await kcAdmin.users.create({
            username: username,
            email: email,
            enabled: true,
            emailVerified: true,
            credentials: [{
                type: 'password',
                value: password,
                temporary: false,
            }],
        });
        const keycloakId = newUser.id;

        // 4. Assign 'patient' role
        const allRoles = await kcAdmin.roles.find();
        const role = allRoles.find(r => r.name === 'patient');

        if (role) {
            await kcAdmin.users.addRealmRoleMappings({
                id: keycloakId,
                roles: [{ id: role.id, name: role.name }],
            });
        }

        // 5. Create Patient in MongoDB
        patient = await Patient.create({
            name,
            keycloakId,
            email,
            dateOfBirth,
            gender: gender.charAt(0).toUpperCase() + gender.slice(1), // Capitalize
            clinics: [clinicId]
        });

        res.status(201).json(patient);
    } catch (error) {
        console.error("Error seeding patient:", error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get AI-generated insight
// @route   GET /api/clinic/stats/insight
// @access  Private/Clinic
const getClinicInsight = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic not found' });

        // Gather relevant stats for the AI
        const totalPatients = await Patient.countDocuments({ clinics: clinicId });
        const totalVisits = await Visit.countDocuments({ clinic: clinicId });

        // Calculate revenue
        const revenueStats = await Payment.aggregate([
            { $match: { clinic: clinicId, status: { $in: ['captured', 'paid'] } } },
            { $group: { _id: null, total: { $sum: "$amount" } } }
        ]);
        const totalRevenue = revenueStats.length > 0 ? revenueStats[0].total : 0;

        // Status counts
        const appointmentStatusRaw = await Appointment.aggregate([
            { $match: { clinic: clinicId } },
            { $group: { _id: "$status", count: { $sum: 1 } } }
        ]);
        const paymentStatusRaw = await Appointment.aggregate([
            { $match: { clinic: clinicId } },
            { $group: { _id: "$paymentStatus", count: { $sum: 1 } } }
        ]);

        const formatStatus = (arr) => arr.reduce((acc, curr) => {
            acc[curr._id] = curr.count;
            return acc;
        }, {});

        const stats = {
            totalPatients,
            totalVisits,
            totalRevenue,
            appointmentStatus: formatStatus(appointmentStatusRaw),
            paymentStatus: formatStatus(paymentStatusRaw)
        };

        const insight = await generateClinicInsight(clinicId, stats);
        res.json({ insight });

    } catch (error) {
        console.error("Insight Error:", error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update a visit (Medical Record)
// @route   PUT /api/clinic/visits/:visitId
// @access  Private/Clinic
const updateVisit = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const { diagnosis, notes, billAmount } = req.body;
        const visit = await Visit.findOneAndUpdate(
            { _id: req.params.visitId, clinic: clinicId },
            { diagnosis, notes, billAmount },
            { new: true }
        );

        if (!visit) return res.status(404).json({ message: 'Visit not found or not authorized' });

        res.json(visit);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete a visit (Medical Record)
// @route   DELETE /api/clinic/visits/:visitId
// @access  Private/Clinic
const deleteVisit = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        const visit = await Visit.findOne({ _id: req.params.visitId, clinic: clinicId });
        if (!visit) return res.status(404).json({ message: 'Visit not found or not authorized' });

        // Cleanup: Delete associated prescriptions
        await Prescription.deleteMany({ visit: visit._id });

        // Delete the visit
        await visit.deleteOne();

        res.json({ message: 'Medical record deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getPatients,
    createPatient,
    getPatientDetails: getPatientById,
    addVisit,
    getAppointments,
    getClinicStats,
    updatePatient,
    deletePatient,
    seedPatient,
    getClinicInsight,
    updateVisit,
    deleteVisit
};
