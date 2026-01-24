const Clinic = require('../models/Clinic');
const Appointment = require('../models/Appointment');
const Patient = require('../models/Patient');
const { getOrSetCache, invalidateCache } = require('../utils/cache');

// @desc    Get all clinics for discovery
// @route   GET /api/appointments/clinics
const getClinicsForDiscovery = async (req, res) => {
    try {
        const { search, city } = req.query;

        // Cache if no specific query or simple query
        const cacheKey = `discovery:clinics:${search || ''}:${city || ''}`;

        const clinics = await getOrSetCache(cacheKey, async () => {
            let query = {};

            if (search) {
                query.$or = [
                    { name: { $regex: search, $options: 'i' } },
                    { address: { $regex: search, $options: 'i' } }
                ];
            }

            if (city) {
                if (query.$or) {
                    query = {
                        $and: [
                            query,
                            { address: { $regex: city, $options: 'i' } }
                        ]
                    };
                } else {
                    query.address = { $regex: city, $options: 'i' };
                }
            }

            return await Clinic.find(query, 'name email address phone consultationFee');
        }, 300); // 5 mins

        res.json(clinics);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get available slots for a clinic on a specific date
// @route   GET /api/appointments/slots?clinicId=...&date=...
const getAvailableSlots = async (req, res) => {
    const { clinicId, date } = req.query;
    if (!clinicId || !date) return res.status(400).json({ message: 'Missing parameters' });

    try {
        const searchDate = new Date(date);
        searchDate.setHours(0, 0, 0, 0);

        // Define standard slots (9 AM to 5 PM, every 30 mins)
        const allSlots = [
            "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
            "12:00", "12:30", "14:00", "14:30", "15:00", "15:30",
            "16:00", "16:30"
        ];

        // Find existing non-cancelled appointments for this clinic and date
        const bookedAppointments = await Appointment.find({
            clinic: clinicId,
            date: searchDate,
            status: { $ne: 'cancelled' }
        });

        const bookedSlots = bookedAppointments.map(app => app.timeslot);

        const availability = allSlots.map(slot => ({
            time: slot,
            available: !bookedSlots.includes(slot)
        }));

        res.json(availability);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Book an appointment
// @route   POST /api/appointments/book
// @desc    Book an appointment
// @route   POST /api/appointments/book
const bookAppointment = async (req, res) => {
    const { clinicId, date, timeslot, reason } = req.body;
    console.log(`[BOOKING START] User: ${req.user.sub}, Clinic: ${clinicId}, Slot: ${date} ${timeslot}`);

    try {
        // Get patient ID from Keycloak sub
        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) {
            console.error('[BOOKING ERROR] Patient profile not found for sub:', req.user.sub);
            return res.status(404).json({ message: 'Patient profile not found in system. Please contact your clinic.' });
        }

        const searchDate = new Date(date);
        searchDate.setHours(0, 0, 0, 0);

        // Check if slot is taken
        const existing = await Appointment.findOne({ clinic: clinicId, date: searchDate, timeslot, status: { $ne: 'cancelled' } });
        if (existing) {
            console.warn('[BOOKING WARN] Slot already booked:', existing._id);
            return res.status(400).json({ message: 'This slot is already booked' });
        }

        // Fetch Clinic to get consultation fee
        const clinic = await Clinic.findById(clinicId);
        if (!clinic) return res.status(404).json({ message: 'Clinic not found' });

        const appointment = await Appointment.create({
            patient: patient._id,
            clinic: clinicId,
            date: searchDate,
            timeslot,
            reason,
            billAmount: clinic.consultationFee || 500,
            status: 'confirmed',       // Auto-confirm
            paymentStatus: 'paid'      // Auto-pay
        });

        console.log('[BOOKING SUCCESS] Appointment created:', appointment._id);

        // Also add clinic to patient's clinic list if not already there
        if (!patient.clinics.includes(clinicId)) {
            patient.clinics.push(clinicId);
            await patient.save();
        }

        // --- PAYMENT RECORD CREATION (Auto-Captured) ---
        const Razorpay = require('razorpay');
        const Payment = require('../models/Payment');

        // Simulating a "Cash" or "Direct" payment since Razorpay is bypassed
        const amount = appointment.billAmount * 100;
        const mockOrderId = `order_direct_${Date.now()}`;

        // Create Payment Record as CAPTURED
        await Payment.create({
            orderId: mockOrderId,
            patient: patient._id,
            clinic: clinicId,
            appointment: appointment._id,
            amount: appointment.billAmount,
            status: 'captured', // Mark as captured immediately
            paymentId: `pay_direct_${Date.now()}`,
            invoiceNumber: `INV-${Date.now()}`
        });

        // Invalidate Stats Caches
        await invalidateCache('admin:stats');
        await invalidateCache(`clinic:stats:${clinicId}`);

        // Return appointment details
        res.status(201).json({
            appointment,
            message: 'Appointment booked and payment recorded successfully'
        });
        // --- END PAYMENT CREATION ---

    } catch (error) {
        console.error("Booking Error (Detailed):", error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get patient's appointments with Pagination, Sort, Search
// @route   GET /api/appointments/my
const getPatientAppointments = async (req, res) => {
    try {
        console.log(`[GET APPT] Request by User: ${req.user.sub}`);

        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) {
            console.warn(`[GET APPT] Patient profile not found for sub: ${req.user.sub}`);
            return res.status(404).json({ message: 'Patient profile not found' });
        }

        console.log(`[GET APPT] Found Patient: ${patient._id}`);

        // Query Parameters
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search || '';
        const sortField = req.query.sortBy || 'date';
        const sortOrder = req.query.order === 'desc' ? -1 : 1;
        const status = req.query.status;

        // Build Query
        let query = { patient: patient._id };

        if (status) {
            query.status = status;
        }

        if (search) {
            query.reason = { $regex: search, $options: 'i' };
        }

        console.log('[GET APPT] Query:', JSON.stringify(query));

        const total = await Appointment.countDocuments(query);
        const appointments = await Appointment.find(query)
            .populate('clinic', 'name address')
            .sort({ [sortField]: sortOrder })
            .skip(skip)
            .limit(limit);

        console.log(`[GET APPT] Found ${appointments.length} appointments (Total: ${total})`);

        res.json({
            data: appointments,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        console.error("[GET APPT] Error:", error);
        res.status(500).json({ message: error.message });
    }
};


// @desc    Cancel appointment (Patient)
// @route   PUT /api/appointments/:id/cancel
const cancelAppointment = async (req, res) => {
    try {
        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

        // Verify Patient Ownership
        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient || appointment.patient.toString() !== patient._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to cancel this appointment' });
        }

        if (appointment.status === 'cancelled') {
            return res.status(400).json({ message: 'Appointment is already cancelled' });
        }

        appointment.status = 'cancelled';
        appointment.cancelledBy = 'patient'; // Explicitly set cancelledBy
        if (req.body.cancellationReason) {
            appointment.cancellationReason = req.body.cancellationReason;
        }

        // Refund Logic
        if (appointment.paymentStatus === 'paid') {
            appointment.paymentStatus = 'refunded';
            const Payment = require('../models/Payment');
            await Payment.findOneAndUpdate(
                { appointment: appointment._id },
                { status: 'refunded' }
            );
        }

        await appointment.save();

        // Invalidate Stats Caches
        await invalidateCache('admin:stats');
        await invalidateCache(`clinic:stats:${appointment.clinic}`);

        res.json({ message: 'Appointment cancelled successfully', appointment });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Reject appointment (Clinic)
// @route   PUT /api/appointments/:id/reject
const rejectAppointment = async (req, res) => {
    try {
        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

        // Verify Clinic Ownership (assuming clinic user is authenticated as a "clinic" role or similar)
        // For simplicity in this mock, we assume the route is protected for clinics

        if (appointment.status === 'cancelled') {
            return res.status(400).json({ message: 'Appointment is already cancelled' });
        }

        appointment.status = 'cancelled';
        appointment.cancelledBy = 'clinic'; // Explicitly set cancelledBy
        if (req.body.cancellationReason) {
            appointment.cancellationReason = req.body.cancellationReason;
        }

        // Refund Logic
        if (appointment.paymentStatus === 'paid') {
            appointment.paymentStatus = 'refunded';
            const Payment = require('../models/Payment');
            await Payment.findOneAndUpdate(
                { appointment: appointment._id },
                { status: 'refunded' }
            );
        }

        await appointment.save();

        // Invalidate Stats Caches
        await invalidateCache('admin:stats');
        await invalidateCache(`clinic:stats:${appointment.clinic}`);

        // Notify Patient about Rejection
        try {
            const Patient = require('../models/Patient');
            const { sendEmail } = require('../utils/emailService');

            const patient = await Patient.findById(appointment.patient);
            if (patient && patient.email) {
                const reasonText = req.body.cancellationReason ? `<p><strong>Reason:</strong> ${req.body.cancellationReason}</p>` : '';
                await sendEmail(
                    patient.email,
                    `Appointment Cancelled - ${appointment.clinic.name || 'MediFlow Clinic'}`,
                    `<p>Dear ${patient.name},</p>
                     <p>Your appointment scheduled for <strong>${new Date(appointment.date).toDateString()} at ${appointment.timeslot}</strong> has been cancelled by the clinic.</p>
                     ${reasonText}
                     <p>Please contact the clinic for further assistance or book a new slot.</p>`
                );
            }
        } catch (mailErr) {
            console.error("Email notification failed:", mailErr);
        }

        res.json({ message: 'Appointment rejected (cancelled), refund initiated if applicable', appointment });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Reschedule appointment (Clinic)
// @route   PUT /api/appointments/:id/reschedule
const rescheduleAppointment = async (req, res) => {
    const { date, timeslot } = req.body;
    try {
        const appointment = await Appointment.findById(req.params.id);
        if (!appointment) return res.status(404).json({ message: 'Appointment not found' });

        // Logic check: Is new slot available?
        const searchDate = new Date(date);
        searchDate.setHours(0, 0, 0, 0);

        const existing = await Appointment.findOne({
            clinic: appointment.clinic, // Same clinic
            date: searchDate,
            timeslot,
            status: { $ne: 'cancelled' },
            _id: { $ne: appointment._id } // Exclude current appointment
        });

        if (existing) {
            return res.status(400).json({ message: 'Selected slot is already booked' });
        }

        // Capture old details for email
        const oldDate = new Date(appointment.date).toDateString();
        const oldTime = appointment.timeslot;

        // Update
        appointment.date = searchDate;
        appointment.timeslot = timeslot;
        // Status remains 'confirmed' or 'pending'
        if (appointment.status === 'cancelled') {
            return res.status(400).json({ message: 'Cannot reschedule a cancelled appointment. Please book a new one.' });
        }

        await appointment.save();

        // Invalidate Stats Caches
        await invalidateCache('admin:stats');
        await invalidateCache(`stats:${appointment.clinic}`);


        // Notify Patient about Reschedule
        try {
            const Patient = require('../models/Patient');
            const { sendEmail } = require('../utils/emailService');

            // Need to populate clinic name if not available, usually we can just mention 'The Clinic'
            // or fetch it. appointment.clinic is just ID here.

            const patient = await Patient.findById(appointment.patient);
            if (patient && patient.email) {
                await sendEmail(
                    patient.email,
                    `Appointment Rescheduled`,
                    `<p>Dear ${patient.name},</p>
                     <p>Your appointment has been <strong>rescheduled</strong> by the clinic.</p>
                     <div style="border:1px solid #ddd; padding:10px; margin:10px 0;">
                        <p><strong>Previous Time:</strong> ${oldDate} at ${oldTime}</p>
                        <p><strong>New Time:</strong> ${searchDate.toDateString()} at ${timeslot}</p>
                     </div>
                     <p>Please check your dashboard for details.</p>`
                );
            }
        } catch (mailErr) {
            console.error("Email notification failed:", mailErr);
        }

        res.json({ message: 'Appointment rescheduled successfully', appointment });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getClinicsForDiscovery,
    getAvailableSlots,
    bookAppointment,
    getPatientAppointments,
    cancelAppointment,
    rejectAppointment,
    rescheduleAppointment
};
