const Staff = require('../models/Staff');
const Clinic = require('../models/Clinic');
const { initKeycloakAdmin } = require('../config/keycloakAdmin');

// Helper to get clinic ID
const getClinicId = async (keycloakId) => {
    console.log(`getClinicId looking for keycloakId: ${keycloakId}`);
    try {
        const clinic = await Clinic.findOne({ keycloakId });
        console.log(`getClinicId found: ${clinic ? clinic._id : 'null'}`);
        return clinic ? clinic._id : null;
    } catch (err) {
        console.error("getClinicId DB Error:", err);
        throw err;
    }
};

// @desc    Add new staff member (Doctor, Nurse, Receptionist)
// @route   POST /api/clinic/staff
const createStaff = async (req, res) => {
    console.log("createStaff called with body:", req.body);
    try {
        const { name, email, role, specialization, phone } = req.body;

        console.log("User sub:", req.user?.sub);
        // 1. Verify Clinic
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic profile not found' });

        // 2. Default Password for staff
        const defaultPassword = '1234';

        // 3. Check if email exists in Mongo
        const existingStaff = await Staff.findOne({ email });
        if (existingStaff) {
            return res.status(409).json({ message: 'Staff with this email already exists' });
        }

        // 4. Initialize Keycloak
        console.log("Initializing Keycloak Admin...");
        const kcAdmin = await initKeycloakAdmin();
        const username = email;

        let keycloakId;

        // Check Keycloak if user exists
        const existingUsers = await kcAdmin.users.find({ email: email });
        if (existingUsers.length > 0) {
            console.warn("User exists in Keycloak:", email);
            return res.status(409).json({ message: 'User with this email already exists in the system' });
        }

        // 5. Create Keycloak User
        console.log("Creating Keycloak User...");
        const newUser = await kcAdmin.users.create({
            username: username,
            email: email,
            firstName: name.split(' ')[0],
            lastName: name.split(' ').slice(1).join(' ') || '',
            enabled: true,
            emailVerified: true,
            credentials: [{
                type: 'password',
                value: defaultPassword,
                temporary: false,
            }],
        });
        keycloakId = newUser.id;
        console.log("Keycloak User Created, ID:", keycloakId);

        // 6. Assign Role - SKIPPED
        // Due to Service Account permission limits, we skip Keycloak assignment.
        // Role authorization is now handled by roleMiddleware looking up the DB.
        console.log(`Role '${role}' will be assigned via Database Mapping (Middleware).`);

        // 7. Create in MongoDB
        console.log("Creating Staff in MongoDB...");
        const newStaff = await Staff.create({
            keycloakId,
            clinic: clinicId,
            name,
            email,
            role,
            specialization: role === 'doctor' ? specialization : undefined,
            phone
        });

        console.log("Staff Created Successfully");
        res.status(201).json(newStaff);

    } catch (error) {
        console.error("Create Staff Error:", error);
        if (error.response?.status === 409) {
            return res.status(409).json({ message: 'User already exists in system' });
        }
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get all staff for this clinic
// @route   GET /api/clinic/staff
const getStaff = async (req, res) => {
    try {
        const clinicId = await getClinicId(req.user.sub);
        if (!clinicId) return res.status(404).json({ message: 'Clinic not found' });

        const staff = await Staff.find({ clinic: clinicId }).sort({ createdAt: -1 });
        res.json(staff);
    } catch (error) {
        console.error("getStaff Error:", error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Delete/Deactivate Staff
// @route   DELETE /api/clinic/staff/:id
const deleteStaff = async (req, res) => {
    console.log("deleteStaff called for ID:", req.params.id);
    try {
        const clinicId = await getClinicId(req.user.sub);
        const { id } = req.params;

        const staff = await Staff.findOne({ _id: id, clinic: clinicId });
        if (!staff) return res.status(404).json({ message: 'Staff member not found' });

        // 1. Delete from MongoDB
        await Staff.findByIdAndDelete(id);

        // 2. Delete/Disable in Keycloak
        try {
            const kcAdmin = await initKeycloakAdmin();
            await kcAdmin.users.del({ id: staff.keycloakId });
            console.log("Keycloak user deleted.");
        } catch (err) {
            console.error("Failed to delete Keycloak user:", err.message);
        }

        res.json({ message: 'Staff member removed' });
    } catch (error) {
        console.error("deleteStaff Error:", error);
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    createStaff,
    getStaff,
    deleteStaff
};
