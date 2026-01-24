const express = require('express');
const router = express.Router();
const {
    getSystemStats,
    getClinics,
    createClinic,
    deleteClinic,
    updateClinic,
    seedClinic,
    getClinicHistory,
} = require('../controllers/adminController');
const verifyToken = require('../middleware/authMiddleware');
const { checkRole } = require('../middleware/roleMiddleware');

// All routes here require Authentication and 'admin' role
router.use(verifyToken);
router.use(checkRole(['admin']));

router.get('/stats', getSystemStats);
router.get('/clinics/history', getClinicHistory);
router.post('/clinics/seed', seedClinic);
router.route('/clinics').get(getClinics).post(createClinic);
router.route('/clinics/:id')
    .put(updateClinic)
    .delete(deleteClinic);

module.exports = router;
