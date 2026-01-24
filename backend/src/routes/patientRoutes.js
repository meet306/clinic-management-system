const express = require('express');
const router = express.Router();
const {
    getProfile,
    getRecords,
    payVisit,
    generatePrescriptionPdf,
    getPatientInsight,
    askAI
} = require('../controllers/patientController');
const { addReview, getClinicReviews } = require('../controllers/reviewController');
const verifyToken = require('../middleware/authMiddleware');
const { checkRole } = require('../middleware/roleMiddleware');
const { aiRateLimiter } = require('../middleware/rateLimiter');

// Protected Routes
router.use(verifyToken);
router.use(checkRole(['patient']));

router.get('/profile', getProfile);
router.get('/records', getRecords);
router.get('/records/:id/download', generatePrescriptionPdf);
router.get('/insight', aiRateLimiter, getPatientInsight);
router.post('/ask-ai', aiRateLimiter, askAI);
router.post('/pay-visit/:id', payVisit);

// Review & Clinic Info Routes
router.post('/reviews', addReview);
router.get('/clinics/:id/reviews', getClinicReviews);
router.get('/clinics/:id', async (req, res) => {
    try {
        const Clinic = require('../models/Clinic');
        const clinic = await Clinic.findById(req.params.id);
        if (!clinic) return res.status(404).json({ message: 'Clinic not found' });
        res.json(clinic);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
