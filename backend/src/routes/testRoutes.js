const express = require('express');
const router = express.Router();
const testController = require('../controllers/testController');
const verifyToken = require('../middleware/authMiddleware');
const { checkRole } = require('../middleware/roleMiddleware');

// Base auth validation for all
// --- MANUAL JOB TRIGGERS (For Testing - PUBLIC) ---
const { sendUpcomingAppointmentReminders, checkLowStock } = require('../services/cronService');

router.get('/jobs/trigger-reminders', async (req, res) => {
    try {
        await sendUpcomingAppointmentReminders();
        res.json({ message: 'Urgent appointment reminders job triggered manually.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

router.get('/jobs/trigger-low-stock', async (req, res) => {
    try {
        await checkLowStock();
        res.json({ message: 'Low stock alert job triggered manually.' });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// --- EMAIL TEST (Connectivity Check - PUBLIC) ---
const { sendEmail } = require('../utils/emailService');
router.post('/email', async (req, res) => {
    const { to } = req.body || {};
    if (!to) return res.status(400).json({ message: 'Recipient email "to" is required' });

    try {
        const result = await sendEmail(to, 'Test Email System', '<h1>It Works!</h1><p>Your email configuration is correct.</p>');
        if (result) {
            res.json({ message: 'Email sent successfully!', messageId: result.messageId });
        } else {
            res.status(500).json({ message: 'Failed to send email. Check server logs.' });
        }
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Base auth validation for all PROTECTED routes
router.use(verifyToken);

const upload = require('../middleware/multerConfig');

// --- Clinic Routes ---
// These routes are only accessible by users with 'clinic' role
router.post('/', checkRole(['clinic']), testController.createTest);
router.get('/', checkRole(['clinic']), testController.getTests); // Get all tests for the logged-in clinic
router.delete('/:id', checkRole(['clinic']), testController.deleteTest);

// Create a report (Only clinics/doctors can create reports)
router.post('/report', checkRole(['clinic']), upload.single('reportFile'), testController.createReport);

// Get reports for a specific patient (Clinic sees their patients' reports)
router.get('/patient/:patientId', checkRole(['clinic']), testController.getClinicPatientReports);

// Get all reports created by the clinic
router.get('/reports/clinic', checkRole(['clinic']), testController.getClinicReports);

// Download Report PDF (Accessible by both)
router.get('/reports/:id/download', verifyToken, testController.downloadReportPdf);

// --- Patient Routes ---
// These routes are only accessible by users with 'patient' role
router.get('/my-reports', checkRole(['patient']), testController.getMyReports);



module.exports = router;
