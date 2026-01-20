const express = require('express');
const router = express.Router();
const testController = require('../controllers/testController');
const verifyToken = require('../middleware/authMiddleware');
const checkRole = require('../middleware/roleMiddleware');

// Base auth validation for all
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
