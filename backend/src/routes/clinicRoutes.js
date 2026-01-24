const express = require('express');
const router = express.Router();
const {
    getPatients,
    createPatient,
    getPatientDetails,
    addVisit,
    getAppointments,
    getClinicStats,
    updatePatient,
    deletePatient,
    getClinicInsight,
    updateVisit,
    deleteVisit
} = require('../controllers/clinicController');
const { getMyReviews, replyToReview } = require('../controllers/reviewController');
const { generateAIPriscription } = require('../controllers/aiController');
const verifyToken = require('../middleware/authMiddleware');
const { checkPermission, checkRole } = require('../middleware/roleMiddleware'); // Import checkPermission
const { aiRateLimiter } = require('../middleware/rateLimiter');
const { PERMISSIONS } = require('../config/permissions');

// Protected Routes
router.use(verifyToken);
// REMOVED: router.use(checkRole(['clinic'])); -> Now applying granular permissions

// Patients
router.route('/patients')
    .get(checkPermission(PERMISSIONS.PATIENT_READ), getPatients)
    .post(checkPermission(PERMISSIONS.PATIENT_CREATE), createPatient);

router.post('/patients/seed', checkRole(['clinic']), require('../controllers/clinicController').seedPatient); // Keep role check for seeding as it's admin/owner specific

router.route('/patients/:id')
    .get(checkPermission(PERMISSIONS.PATIENT_READ), getPatientDetails)
    .put(checkPermission(PERMISSIONS.PATIENT_UPDATE), updatePatient)
    .delete(checkPermission(PERMISSIONS.PATIENT_DELETE), deletePatient);

// Visits & Medical Records
router.post('/patients/:id/visits', checkPermission(PERMISSIONS.MEDICAL_RECORD_WRITE), addVisit);
router.route('/visits/:visitId')
    .put(checkPermission(PERMISSIONS.MEDICAL_RECORD_WRITE), updateVisit)
    .delete(checkPermission(PERMISSIONS.MEDICAL_RECORD_WRITE), deleteVisit);

// AI / Prescriptions (Doctors Only usually)
router.post('/ai/generate-prescription', aiRateLimiter, checkPermission(PERMISSIONS.RX_WRITE), generateAIPriscription);

// General Clinic Data
router.get('/appointments', checkPermission(PERMISSIONS.APPOINTMENT_READ), getAppointments);
router.get('/stats', checkPermission(PERMISSIONS.ANALYTICS_READ), getClinicStats);
router.get('/stats/insight', aiRateLimiter, checkPermission(PERMISSIONS.ANALYTICS_READ), getClinicInsight);

// Review Management (Owner/Admin)
router.get('/reviews', checkPermission(PERMISSIONS.CLINIC_MANAGE), getMyReviews);
router.post('/reviews/:id/reply', checkPermission(PERMISSIONS.CLINIC_MANAGE), replyToReview);

module.exports = router;
