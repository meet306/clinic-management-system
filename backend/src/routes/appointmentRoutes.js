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

router.use(verifyToken);

router.get('/clinics', getClinicsForDiscovery);
router.get('/slots', getAvailableSlots);
router.post('/book', bookAppointment);
router.get('/my', getPatientAppointments);
router.put('/:id/cancel', cancelAppointment);
router.put('/:id/reject', rejectAppointment);
router.put('/:id/reschedule', require('../controllers/appointmentController').rescheduleAppointment);

module.exports = router;
