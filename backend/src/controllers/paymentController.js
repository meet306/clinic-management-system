const Razorpay = require('razorpay');
const crypto = require('crypto');
const Payment = require('../models/Payment');
const Visit = require('../models/Visit');
const Appointment = require('../models/Appointment');
const TestReport = require('../models/TestReport');

const { generatePdfBuffer } = require('../utils/pdfGenerator');
const { invalidateCache } = require('../utils/cache');

// ... imports

const createOrder = async (req, res) => {
    try {
        const { visitId, appointmentId, reportId } = req.body;
        let target, amount;

        if (visitId) {
            target = await Visit.findById(visitId).populate('patient clinic');
            if (!target) return res.status(404).json({ message: 'Visit record not found' });
            if (target.paymentStatus === 'paid') return res.status(400).json({ message: 'Bill already paid' });
            amount = target.billAmount * 100;
        } else if (appointmentId) {
            target = await Appointment.findById(appointmentId).populate('patient clinic');
            if (!target) return res.status(404).json({ message: 'Appointment record not found' });
            if (target.paymentStatus === 'paid') return res.status(400).json({ message: 'Appointment already paid' });
            amount = target.billAmount * 100;
        } else if (reportId) {
            target = await TestReport.findById(reportId).populate('patientId clinicId').exec();
            // Mongoose populate path fix: model fields are patientId/clinicId but we need populated objects
            // To simplify, let's map them to standard patient/clinic fields for uniform access below
            if (target) {
                target.patient = target.patientId;
                target.clinic = target.clinicId;
            }

            if (!target) return res.status(404).json({ message: 'Report record not found' });
            if (target.paymentStatus === 'Paid') return res.status(400).json({ message: 'Report already paid' });
            if (!target.price) return res.status(400).json({ message: 'No price associated with this report' });
            amount = target.price * 100;
        } else {
            return res.status(400).json({ message: 'Missing target ID' });
        }

        // Validate Populated Fields
        if (!target.patient) return res.status(500).json({ message: 'System Error: Patient record missing in transaction target.' });
        if (!target.clinic) return res.status(500).json({ message: 'System Error: Clinic record missing in transaction target.' });

        // ... existing mock/razorpay logic ...
        const isMock = !process.env.RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID.includes('YOUR_KEY');
        let order;

        if (isMock) {
            const uniqueSuffix = Math.random().toString(36).substring(2, 9);
            order = {
                id: `order_mock_${Date.now()}_${uniqueSuffix}`,
                amount: amount,
                currency: 'INR'
            };
        } else {
            const options = {
                amount: amount,
                currency: 'INR',
                receipt: `inv_${Date.now()}`,
            };
            order = await razorpay.orders.create(options);
        }

        // Save payment record as created
        await Payment.create({
            orderId: order.id,
            patient: target.patient._id,
            clinic: target.clinic._id,
            visit: visitId || null,
            appointment: appointmentId || null,
            report: reportId || null,
            amount: amount / 100,
            status: 'created',
            invoiceNumber: `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`
        });

        res.json({
            orderId: order.id,
            amount: order.amount,
            currency: order.currency,
            key: isMock ? 'mock_key' : process.env.RAZORPAY_KEY_ID
        });
    } catch (error) {
        console.error("Payment Init Error:", error);
        res.status(500).json({ message: `Payment Init Failed: ${error.message}` });
    }
};

// @desc    Verify Razorpay Payment
// @route   POST /api/payments/verify
const verifyPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        let isValid = false;

        if (razorpay_order_id.startsWith('order_mock_')) {
            isValid = true; // Always valid for mock
        } else {
            const body = razorpay_order_id + "|" + razorpay_payment_id;
            const expectedSignature = crypto
                .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET || 'dummy_secret')
                .update(body.toString())
                .digest('hex');
            isValid = expectedSignature === razorpay_signature;
        }

        if (isValid) {
            const payment = await Payment.findOneAndUpdate(
                { orderId: razorpay_order_id },
                { status: 'captured', paymentId: razorpay_payment_id },
                { new: true }
            );

            if (payment) {
                if (payment.visit) await Visit.findByIdAndUpdate(payment.visit, { paymentStatus: 'paid' });
                if (payment.appointment) await Appointment.findByIdAndUpdate(payment.appointment, { paymentStatus: 'paid', status: 'confirmed' });
                if (payment.report) await TestReport.findByIdAndUpdate(payment.report, { paymentStatus: 'Paid' });

                // Invalidate Stats Caches
                await invalidateCache(`stats:${payment.clinic}`);
                await invalidateCache('admin:stats');

            }

            res.json({ message: 'Payment verified successfully', success: true });
        } else {
            res.status(400).json({ message: 'Payment verification failed', success: false });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get Invoice details
// @route   GET /api/payments/invoice/:id
const getInvoice = async (req, res) => {
    try {
        // Find current patient to ensure ownership
        let patientId = null;
        if (req.user && req.user.sub) {
            const patientProfile = await Patient.findOne({ keycloakId: req.user.sub });
            if (patientProfile) {
                patientId = patientProfile._id;
            }
        }

        const query = {
            $or: [{ visit: req.params.id }, { appointment: req.params.id }, { report: req.params.id }],
            status: 'captured'
        };

        // Enforce ownership if patient is identified
        if (patientId) {
            query.patient = patientId;
        }

        const payment = await Payment.findOne(query).populate('patient clinic visit appointment report');

        if (!payment) return res.status(404).json({ message: 'Invoice not found or access denied (Ensure payment is completed)' });

        // Populate report fields specifically if needed (optional since we have report object)
        if (payment.report) {
            const reportDetails = await TestReport.findById(payment.report).select('testName price');
            payment.report = reportDetails; // Attach specific fields if populate failed or verify
        }

        res.json(payment);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Generate Invoice PDF
// @route   GET /api/payments/invoice/:id/download
const generateInvoicePdf = async (req, res) => {
    try {
        console.log("Generating Invoice PDF for ID:", req.params.id);

        // Debugging: Log query content
        const query = {
            $or: [{ visit: req.params.id }, { appointment: req.params.id }, { report: req.params.id }],
            status: 'captured'
        };
        console.log("Invoice Query:", JSON.stringify(query));

        let payment = await Payment.findOne(query).populate('patient clinic visit appointment report');

        if (!payment) {
            console.log("Invoice not found for ID:", req.params.id);
            // Try finding WITHOUT status check to see if it exists but status is wrong
            const debugPayment = await Payment.findOne({
                $or: [{ visit: req.params.id }, { appointment: req.params.id }, { report: req.params.id }]
            });
            if (debugPayment) {
                console.log("Payment found but status is:", debugPayment.status);
            } else {
                console.log("No payment record found at all linked to this ID.");
            }

            return res.status(404).json({ message: 'Invoice not found. Ensure payment is completed.' });
        }

        // Prepare Data for Template
        const data = {
            invoiceNumber: payment.invoiceNumber || `INV-${payment._id}`,
            date: new Date(payment.date || Date.now()).toLocaleString(),
            patient: { name: payment.patient.name, email: payment.patient.email },
            clinic: {
                name: payment.clinic?.name || 'MediFlow Clinic',
                address: payment.clinic?.address || ''
            },
            items: [],
            totalAmount: payment.amount
        };

        if (payment.visit) {
            data.items.push({
                description: `Medical Service - Visit #${payment.visit._id.toString().slice(-6)}`,
                subDescription: payment.visit.diagnosis || 'Consultation',
                amount: payment.amount
            });
        }
        if (payment.appointment) {
            data.items.push({
                description: `Appointment Consultation`,
                subDescription: `Reason: ${payment.appointment.reason || 'General Checkup'}`,
                amount: payment.amount
            });
        }
        if (payment.report) {
            // Fetch report details if not fully populated (though populate should work)
            // or use existing populated data
            const testName = payment.report.testName || 'Lab Test';
            data.items.push({
                description: `Lab Test: ${testName}`,
                subDescription: `Report # ${payment.report._id.toString().slice(-6)}`,
                amount: payment.amount
            });
        }

        const pdfBuffer = await generatePdfBuffer('invoice', data);

        res.set('Content-Type', 'application/pdf');
        res.set('Content-Disposition', `attachment; filename=invoice_${data.invoiceNumber}.pdf`);
        res.send(pdfBuffer);

    } catch (error) {
        console.error("PDF Gen Error:", error);
        res.status(500).json({ message: 'PDF Generation Failed' });
    }
};

module.exports = {
    createOrder,
    verifyPayment,
    getInvoice,
    generateInvoicePdf
};
