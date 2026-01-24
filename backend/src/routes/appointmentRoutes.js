const express = require('express');
const router = express.Router();
const {
    getClinicsForDiscovery,
    getAvailableSlots,
    bookAppointment,
    getPatientAppointments,
    cancelAppointment,
    rejectAppointment
} = require('../controllers/appointmentController');
const verifyToken = require('../middleware/authMiddleware');
const { checkPermission } = require('../middleware/roleMiddleware');
const { PERMISSIONS } = require('../config/permissions');

router.use(verifyToken);

// Public/Patient Discovery (Logged in users)
router.get('/clinics', getClinicsForDiscovery);
router.get('/slots', getAvailableSlots);

// Patient specific
router.post('/book', bookAppointment); // Anyone can likely book if logged in? Or specific role? Assuming Patient/Staff
router.get('/my', getPatientAppointments);

// Clinic Management Actions
router.put('/:id/cancel', checkPermission(PERMISSIONS.APPOINTMENT_CANCEL), cancelAppointment);
router.put('/:id/reject', checkPermission(PERMISSIONS.APPOINTMENT_MANAGE), rejectAppointment);
router.put('/:id/reschedule', checkPermission(PERMISSIONS.APPOINTMENT_MANAGE), require('../controllers/appointmentController').rescheduleAppointment);

module.exports = router;
