const Clinic = require('../models/Clinic');
const Patient = require('../models/Patient');
const Visit = require('../models/Visit');
const { faker } = require('@faker-js/faker');

// @desc    Get system statistics
// @route   GET /api/admin/stats
// @access  Private/Admin
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');

// @desc    Get system statistics
// @route   GET /api/admin/stats
// @access  Private/Admin
const getSystemStats = async (req, res) => {
    try {
        const totalClinics = await Clinic.countDocuments();
        const totalPatients = await Patient.countDocuments();
        const totalVisits = await Visit.countDocuments();
        const totalAppointments = await Appointment.countDocuments();

        // 1. Total System Revenue
        const revenueAgg = await Payment.aggregate([
            { $match: { status: { $in: ['captured', 'paid'] } } }, // Include both capture statuses
            { $group: { _id: null, total: { $sum: "$amount" } } }
        ]);
        const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].total : 0;

        // 2. Appointment Trends (Last 7 Days)
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        sevenDaysAgo.setHours(0, 0, 0, 0);

        const appointmentTrend = await Appointment.aggregate([
            { $match: { date: { $gte: sevenDaysAgo } } },
            {
                $group: {
                    _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
                    count: { $sum: 1 },
                    revenue: { $sum: "$billAmount" } // Hypothetical potential revenue
                }
            },
            { $sort: { "_id": 1 } }
        ]);

        // 3. Appointments by Status
        const statusDist = await Appointment.aggregate([
            { $group: { _id: "$status", count: { $sum: 1 } } }
        ]);
        const appointmentStatus = {
            confirmed: statusDist.find(s => s._id === 'confirmed')?.count || 0,
            cancelled: statusDist.find(s => s._id === 'cancelled')?.count || 0,
            pending: statusDist.find(s => s._id === 'pending')?.count || 0
        };

        // 4. Global traffic analysis (last 14 days) - Keeping existing logic
        const twoWeeksAgo = new Date();
        twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

        const globalTraffic = await Visit.aggregate([
            { $match: { date: { $gte: twoWeeksAgo } } },
            { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } }, count: { $sum: 1 } } },
            { $sort: { "_id": 1 } }
        ]);

        // 5. Recent Activity Feed
        const recentClinics = await Clinic.find().sort({ createdAt: -1 }).limit(5);
        const recentAppts = await Appointment.find().populate('clinic', 'name').sort({ createdAt: -1 }).limit(5);

        const recentActivity = [
            ...recentClinics.map(c => ({ title: 'New Clinic Registered', desc: `${c.name} joined the platform.`, time: c.createdAt, type: 'clinic' })),
            ...recentAppts.map(a => ({ title: 'New Appointment', desc: `Booking at ${a.clinic?.name || 'Unknown Clinic'}`, time: a.createdAt, type: 'appt' }))
        ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 5);

        res.json({
            totalClinics,
            totalPatients,
            totalVisits,
            totalAppointments,
            totalRevenue,
            appointmentTrend,
            appointmentStatus,
            globalTraffic,
            recentActivity
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Create a new clinic
// @route   POST /api/admin/clinics
// @access  Private/Admin
const { initKeycloakAdmin } = require('../config/keycloakAdmin');

// @desc    Create a new clinic
// @route   POST /api/admin/clinics
// @access  Private/Admin
const createClinic = async (req, res) => {
    try {
        const { name, email, password, address, phone, consultationFee, specialization, rating, isVerified } = req.body;

        // 1. Check if clinic exists in DB
        const clinicExists = await Clinic.findOne({ email });
        if (clinicExists) {
            return res.status(400).json({ message: 'Clinic with this email already exists in Database' });
        }

        // 2. Initialize Keycloak Admin
        const kcAdmin = await initKeycloakAdmin();

        // 3. Create User in Keycloak
        const username = email; // Using full email for maximum reliability as username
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

        // Robust ID retrieval
        let keycloakId = newUser.id;
        if (!keycloakId) {
            const createdUsers = await kcAdmin.users.find({ email });
            keycloakId = createdUsers[0]?.id;
        }

        if (!keycloakId) throw new Error('Failed to retrieve Keycloak User ID');

        // Set password explicitly (robust fix)
        await kcAdmin.users.resetPassword({
            id: keycloakId,
            credential: { type: 'password', value: password, temporary: false },
        });

        // 4. Assign 'clinic' role
        const allRoles = await kcAdmin.roles.find();
        const role = allRoles.find(r => r.name === 'clinic');

        if (role) {
            await kcAdmin.users.addRealmRoleMappings({
                id: keycloakId,
                roles: [{ id: role.id, name: role.name }],
            });
            console.log(`✅ Clinic Registered: ${username} | Role: clinic`);
        }

        // 5. Create Clinic record in MongoDB
        const clinic = await Clinic.create({
            name,
            email,
            keycloakId, // Linked automatically now
            address,
            phone,
            consultationFee: consultationFee || 500,
            specialization: specialization || 'General Medicine',
            rating: rating || 0,
            isVerified: isVerified || false
        });

        res.status(201).json(clinic);
    } catch (error) {
        console.error("Error creating clinic:", error);
        // Handle Keycloak conflict (409)
        if (error.response?.status === 409) {
            return res.status(409).json({ message: 'User already exists in Keycloak' });
        }
        res.status(500).json({ message: error.message || 'Server Error' });
    }
};

// @desc    Get all clinics
// @route   GET /api/admin/clinics
// @access  Private/Admin
const getClinics = async (req, res) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search || '';
        const specialization = req.query.specialization || '';

        let query = { isDeleted: { $ne: true } };

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }

        if (specialization) {
            query.specialization = specialization;
        }

        const total = await Clinic.countDocuments(query);
        const clinics = await Clinic.find(query)
            .select('-password')
            .skip(skip)
            .limit(limit);

        res.json({
            data: clinics,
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

// @desc    Archive/Delete a clinic (Soft delete + Keycloak sync)
// @route   DELETE /api/admin/clinics/:id
// @access  Private/Admin
const deleteClinic = async (req, res) => {
    try {
        const clinic = await Clinic.findById(req.params.id);

        if (clinic) {
            // 1. Permanently delete from Keycloak (prevent login)
            try {
                const kcAdmin = await initKeycloakAdmin();
                await kcAdmin.users.del({ id: clinic.keycloakId });
                console.log(`✅ Permanently deleted Keycloak user for: ${clinic.email}`);
            } catch (kcError) {
                console.error("Keycloak deletion fallback:", kcError.message);
                // Continue if user already deleted in Keycloak
            }

            // 2. Soft-delete in MongoDB (preserve history)
            clinic.isDeleted = true;
            clinic.deletedAt = new Date();
            await clinic.save();

            res.json({ message: 'Clinic archived and access revoked.' });
        } else {
            res.status(404).json({ message: 'Clinic not found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get clinic history (last 30 days) with detailed stats, search, and sort
// @route   GET /api/admin/history
// @access  Private/Admin
const getClinicHistory = async (req, res) => {
    try {
        const { search, sortBy } = req.query;
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        let matchQuery = {
            $or: [
                { createdAt: { $gte: thirtyDaysAgo } },
                { deletedAt: { $gte: thirtyDaysAgo } },
                { isDeleted: true }
            ]
        };

        if (search) {
            matchQuery.$and = [
                {
                    $or: [
                        { name: { $regex: search, $options: 'i' } },
                        { email: { $regex: search, $options: 'i' } }
                    ]
                }
            ];
        }

        let sortQuery = { createdAt: -1 };
        if (sortBy) {
            if (sortBy === 'name') sortQuery = { name: 1 };
            else if (sortBy === 'patients') sortQuery = { totalPatients: -1 };
            else if (sortBy === 'appointments') sortQuery = { totalAppointments: -1 };
            else if (sortBy === 'revenue') sortQuery = { totalRevenue: -1 };
            else if (sortBy === 'deletedAt') sortQuery = { deletedAt: -1 };
        }

        // Use aggregation to fetch clinics and compute stats in one go
        const history = await Clinic.aggregate([
            { $match: matchQuery },
            {
                $lookup: {
                    from: 'patients',
                    localField: '_id',
                    foreignField: 'clinics',
                    as: 'patients'
                }
            },
            {
                $lookup: {
                    from: 'appointments',
                    localField: '_id',
                    foreignField: 'clinic',
                    as: 'appointments'
                }
            },
            {
                $lookup: {
                    from: 'payments',
                    localField: '_id',
                    foreignField: 'clinic',
                    as: 'payments'
                }
            },
            {
                $project: {
                    name: 1,
                    email: 1,
                    specialization: 1,
                    isDeleted: 1,
                    createdAt: 1,
                    deletedAt: 1,
                    totalPatients: { $size: '$patients' },
                    totalAppointments: { $size: '$appointments' },
                    totalRevenue: {
                        $sum: {
                            $map: {
                                input: {
                                    $filter: {
                                        input: '$payments',
                                        as: 'p',
                                        cond: { $in: ['$$p.status', ['captured', 'paid']] }
                                    }
                                },
                                as: 'p',
                                in: '$$p.amount'
                            }
                        }
                    }
                }
            },
            { $sort: sortQuery }
        ]);

        res.json(history);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Update a clinic
// @route   PUT /api/admin/clinics/:id
// @access  Private/Admin
const updateClinic = async (req, res) => {
    try {
        const { name, address, phone, consultationFee, specialization, rating, isVerified } = req.body;
        const clinic = await Clinic.findById(req.params.id);

        if (clinic) {
            clinic.name = name || clinic.name;
            clinic.address = address || clinic.address;
            clinic.phone = phone || clinic.phone;
            clinic.consultationFee = consultationFee || clinic.consultationFee;
            clinic.specialization = specialization || clinic.specialization;
            clinic.rating = rating !== undefined ? rating : clinic.rating;
            clinic.isVerified = isVerified !== undefined ? isVerified : clinic.isVerified;

            const updatedClinic = await clinic.save();
            res.json(updatedClinic);
        } else {
            res.status(404).json({ message: 'Clinic not found' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Seed a random clinic (for testing)
// @route   POST /api/admin/clinics/seed
// @access  Private/Admin
const seedClinic = async (req, res) => {
    try {
        const specs = ['General Medicine', 'Cardiology', 'Dental', 'Dermatology', 'Neurology', 'Pediatrics', 'Orthopedics'];
        const name = faker.company.name() + ' Clinic';
        const email = faker.internet.email().toLowerCase();
        const password = '1234'; // Default for randoms
        const address = faker.location.streetAddress();
        const phone = faker.phone.number();

        // Use createClinic logic internally or replicate
        const kcAdmin = await initKeycloakAdmin();
        const username = email; // Use email for reliability

        // Check if clinic exists in DB first (like patient logic)
        const clinicExists = await Clinic.findOne({ email });
        if (clinicExists) {
            return res.status(409).json({ message: 'Randomly generated email already exists' });
        }

        const newUser = await kcAdmin.users.create({
            username: username,
            email: email,
            enabled: true,
            emailVerified: true,
            credentials: [{ type: 'password', value: password, temporary: false }],
        });

        // Robust ID retrieval
        let keycloakId = newUser.id;
        if (!keycloakId) {
            const createdUsers = await kcAdmin.users.find({ email });
            keycloakId = createdUsers[0]?.id;
        }

        if (!keycloakId) throw new Error('Failed to retrieve Keycloak User ID');

        // Set password explicitly
        await kcAdmin.users.resetPassword({
            id: keycloakId,
            credential: { type: 'password', value: password, temporary: false },
        });

        console.log(`✅ Seeded Clinic in Keycloak: ${username}`);

        const allRoles = await kcAdmin.roles.find();
        const role = allRoles.find(r => r.name === 'clinic');

        if (role) {
            await kcAdmin.users.addRealmRoleMappings({
                id: keycloakId,
                roles: [{ id: role.id, name: role.name }],
            });
        }

        const clinic = await Clinic.create({
            name,
            email,
            keycloakId,
            address,
            phone,
            consultationFee: faker.number.int({ min: 200, max: 2000 }),
            specialization: specs[Math.floor(Math.random() * specs.length)],
            rating: faker.number.float({ min: 3, max: 5, multipleOf: 0.1 }),
            isVerified: Math.random() > 0.5
        });

        res.status(201).json(clinic);
    } catch (error) {
        console.error("Seed Error:", error);
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getSystemStats,
    createClinic,
    getClinics,
    deleteClinic,
    updateClinic,
    seedClinic,
    getClinicHistory
};
