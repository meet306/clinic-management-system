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
const checkRole = require('../middleware/roleMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');

// Protected Routes
router.use(verifyToken);
router.use(checkRole(['clinic']));

router.route('/patients').get(getPatients).post(createPatient);
router.post('/patients/seed', require('../controllers/clinicController').seedPatient);
router.route('/patients/:id').get(getPatientDetails).put(updatePatient).delete(deletePatient);
router.post('/patients/:id/visits', addVisit);
router.route('/visits/:visitId').put(updateVisit).delete(deleteVisit);
router.post('/ai/generate-prescription', aiRateLimiter, generateAIPriscription);
router.get('/appointments', getAppointments);
router.get('/stats', getClinicStats);
router.get('/stats/insight', aiRateLimiter, getClinicInsight);

// Review Management
router.get('/reviews', getMyReviews);
router.post('/reviews/:id/reply', replyToReview);

module.exports = router;
