const express = require('express');
const router = express.Router();
const protect = require('../middleware/authMiddleware');
const Staff = require('../models/Staff');
const Clinic = require('../models/Clinic');
const Patient = require('../models/Patient');

router.get('/me', protect, async (req, res) => {
    try {
        const keycloakId = req.user.sub;

        // 1. Check if user is a Clinic
        const clinic = await Clinic.findOne({ keycloakId });
        if (clinic) {
            return res.json({
                type: 'clinic',
                profile: clinic,
                role: 'clinic'
            });
        }

        // 2. Check if user is a Staff member
        const staff = await Staff.findOne({ keycloakId });
        if (staff) {
            return res.json({
                type: 'staff',
                profile: staff,
                role: staff.role // doctor, nurse, etc.
            });
        }

        // 3. Check if user is a Patient
        const patient = await Patient.findOne({ keycloakId });
        if (patient) {
            return res.json({
                type: 'patient',
                profile: patient,
                role: 'patient'
            });
        }

        // 4. Default Keycloak roles if not found in our DB
        res.json({
            type: 'unknown',
            role: req.user.realm_access?.roles?.includes('admin') ? 'admin' : 'user'
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
});

module.exports = router;
