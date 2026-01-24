const Patient = require('../models/Patient');
const Visit = require('../models/Visit');
const { generatePatientHealthInsight, chatWithPatientAI } = require('../services/aiService');
const { getOrSetCache, invalidateCache } = require('../utils/cache');

// @desc    Get patient profile
// @route   GET /api/patient/profile
// @access  Private/Patient
const getProfile = async (req, res) => {
    try {
        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) {
            return res.status(404).json({ message: 'Patient profile not found' });
        }
        res.json(patient);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get patient medical records (visits)
// @route   GET /api/patient/records
// @access  Private/Patient
const getRecords = async (req, res) => {
    try {
        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) {
            return res.status(404).json({ message: 'Patient profile not found' });
        }

        // Query Params
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;
        const search = req.query.search || '';
        const sortOrder = req.query.order === 'asc' ? 1 : -1; // Default to desc (newest first)

        let query = { patient: patient._id };

        if (search) {
            query.$or = [
                { diagnosis: { $regex: search, $options: 'i' } },
                { notes: { $regex: search, $options: 'i' } }
            ];
        }

        const total = await Visit.countDocuments(query);

        // Cache the first page if no search
        const isDefaultView = page === 1 && !search && sortOrder === -1;

        if (isDefaultView) {
            const cachedData = await getOrSetCache(`patient:records:${patient._id}`, async () => {
                const visits = await Visit.find(query)
                    .populate('clinic', 'name address')
                    .populate('prescriptions')
                    .sort({ date: sortOrder })
                    .skip(skip)
                    .limit(limit);

                return {
                    data: visits,
                    pagination: {
                        total,
                        page,
                        pages: Math.ceil(total / limit)
                    }
                };
            }, 600);
            return res.json(cachedData);
        }

        const visits = await Visit.find(query)
            .populate('clinic', 'name address')
            .populate('prescriptions')
            .sort({ date: sortOrder })
            .skip(skip)
            .limit(limit);

        res.json({
            data: visits,
            pagination: {
                total,
                page,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Pay for a visit record
// @route   POST /api/patient/pay-visit/:id
// @access  Private/Patient
const payVisit = async (req, res) => {
    try {
        const visit = await Visit.findById(req.params.id);
        if (!visit) return res.status(404).json({ message: 'Visit record not found' });

        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient || visit.patient.toString() !== patient._id.toString()) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        if (visit.paymentStatus === 'paid') {
            return res.status(400).json({ message: 'Visit is already paid' });
        }

        // --- SIMULATE PAYMENT ---
        const Payment = require('../models/Payment');
        const mockOrderId = `order_visit_${Date.now()}`;

        await Payment.create({
            orderId: mockOrderId,
            patient: patient._id,
            clinic: visit.clinic,
            amount: visit.billAmount,
            status: 'captured',
            paymentId: `pay_visit_${Date.now()}`,
            invoiceNumber: `INV-VISIT-${Date.now()}`
        });

        visit.paymentStatus = 'paid';
        await visit.save();

        // Invalidate Patient Records Cache
        await invalidateCache(`patient:records:${patient._id}`);
        // Invalidate Admin Stats (Revenue changed)
        await invalidateCache('admin:stats');
        // Invalidate Clinic Stats (Revenue changed)
        await invalidateCache(`clinic:stats:${visit.clinic}`);

        // --- EMAIL NOTIFICATION WITH ATTACHMENTS ---
        try {
            console.log('Attempting to send email. Configured User:', process.env.EMAIL_USER ? process.env.EMAIL_USER.substring(0, 3) + '***' : 'NOT SET');

            const { generatePdfBuffer } = require('../utils/pdfGenerator');
            const { sendEmail } = require('../utils/emailService');

            // 1. Generate Invoice PDF
            const invoiceData = {
                invoiceNumber: `INV-${mockOrderId}`,
                date: new Date().toLocaleString(),
                patient: { name: patient.name, email: patient.email },
                clinic: {
                    name: visit.clinic.name || 'MediFlow Clinic',
                    address: visit.clinic.address || ''
                },
                items: [{
                    description: `Medical Service - Visit #${visit._id.toString().slice(-6)}`,
                    subDescription: visit.diagnosis,
                    amount: visit.billAmount
                }],
                totalAmount: visit.billAmount
            };
            const invoiceBuffer = await generatePdfBuffer('invoice', invoiceData);

            // 2. Generate Prescription PDF
            // Need to populate prescriptions for PDF data as they might not be part of 'visit' var if not populated
            const fullVisit = await Visit.findById(visit._id).populate('prescriptions').lean();
            const rxData = {
                id: visit._id.toString().slice(-8).toUpperCase(),
                date: new Date(visit.date).toLocaleDateString(),
                clinic: {
                    name: visit.clinic?.name || 'MediFlow Clinic',
                    address: visit.clinic?.address || ''
                },
                patient: {
                    name: patient.name,
                    email: patient.email
                },
                diagnosis: visit.diagnosis,
                notes: visit.notes,
                medicines: fullVisit.prescriptions?.[0]?.medicines || [],
                noMedicines: !fullVisit.prescriptions?.[0]?.medicines?.length,
                generatedAt: new Date().toLocaleString()
            };
            const rxBuffer = await generatePdfBuffer('prescription', rxData);

            // 3. Send Email
            await sendEmail(
                patient.email,
                `Payment Receipt & Medical Records - ${visit.clinic.name}`,
                `<p>Dear ${patient.name},</p>
                 <p>Thank you for your payment of <strong>₹${visit.billAmount}</strong>.</p>
                 <p>Please find attached your <strong>Invoice</strong> and <strong>Prescription</strong>.</p>
                 <p>Regards,<br>${visit.clinic.name}</p>`,
                [
                    { filename: `Invoice_${invoiceData.invoiceNumber}.pdf`, content: invoiceBuffer },
                    { filename: `Prescription_${rxData.id}.pdf`, content: rxBuffer }
                ]
            );

        } catch (emailErr) {
            console.error('Failed to send payment email:', emailErr);
            // Non-blocking
        }

        res.json({ message: 'Payment successful', visit });

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const { generatePdfBuffer } = require('../utils/pdfGenerator');

const generatePrescriptionPdf = async (req, res) => {
    try {
        const visit = await Visit.findById(req.params.id)
            .populate('clinic', 'name address')
            .populate('prescriptions')
            .lean();

        if (!visit) return res.status(404).json({ message: 'Record not found' });

        // Security check
        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient || visit.patient.toString() !== patient._id.toString()) {
            return res.status(403).json({ message: 'Not authorized' });
        }

        if (visit.paymentStatus !== 'paid') {
            return res.status(403).json({ message: 'Payment required to download prescription' });
        }

        const data = {
            id: visit._id.toString().slice(-8).toUpperCase(),
            date: new Date(visit.date).toLocaleDateString(),
            clinic: {
                name: visit.clinic?.name || 'MediFlow Clinic',
                address: visit.clinic?.address || ''
            },
            patient: {
                name: patient.name,
                email: patient.email
            },
            diagnosis: visit.diagnosis,
            notes: visit.notes,
            medicines: visit.prescriptions?.[0]?.medicines || [],
            noMedicines: !visit.prescriptions?.[0]?.medicines?.length,
            generatedAt: new Date().toLocaleString()
        };

        const pdfBuffer = await generatePdfBuffer('prescription', data);

        res.set('Content-Type', 'application/pdf');
        res.set('Content-Disposition', `attachment; filename=prescription_${data.id}.pdf`);
        res.send(pdfBuffer);

    } catch (err) {
        console.error("PDF Gen Error:", err);
        res.status(500).json({ message: 'PDF Generation Failed' });
    }
};

// @desc    Get AI Health Tips
// @route   GET /api/patient/insight
// @access  Private/Patient
const getPatientInsight = async (req, res) => {
    try {
        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

        // Get last 5 visits for context
        const visits = await Visit.find({ patient: patient._id })
            .populate({
                path: 'prescriptions',
                populate: { path: 'medicines' } // Assuming medicines is an array of objects, this might just work if it's schema
            })
            .sort({ date: -1 })
            .limit(5);

        let historyText = `Patient Age: ${new Date().getFullYear() - new Date(patient.dateOfBirth).getFullYear()}\nGender: ${patient.gender}\n\nRecent Medical Visits:\n`;

        if (visits.length === 0) {
            historyText += "No recent medical visits recorded. General wellness advice needed.";
        } else {
            visits.forEach((v, i) => {
                const meds = v.prescriptions?.[0]?.medicines?.map(m => m.name).join(', ') || 'None';
                historyText += `${i + 1}. Date: ${v.date.toDateString()}\n   Diagnosis: ${v.diagnosis}\n   Medicines: ${meds}\n`;
            });
        }

        const insight = await generatePatientHealthInsight(patient._id, historyText);
        res.json({ insight });

    } catch (error) {
        console.error("Insight Error:", error);
        res.status(500).json({ message: error.message });
    }
};

// @desc    Ask AI a question
// @route   POST /api/patient/ask-ai
// @access  Private/Patient
const askAI = async (req, res) => {
    try {
        const { question } = req.body;
        if (!question) return res.status(400).json({ message: 'Question is required' });

        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) return res.status(404).json({ message: 'Patient profile not found' });

        // Get context (last 5 visits)
        const visits = await Visit.find({ patient: patient._id })
            .populate({ path: 'prescriptions', populate: { path: 'medicines' } })
            .sort({ date: -1 })
            .limit(5);

        let historyContext = `Patient Age: ${new Date().getFullYear() - new Date(patient.dateOfBirth).getFullYear()}\nGender: ${patient.gender}\n`;
        if (visits.length > 0) {
            historyContext += "Recent Visits:\n";
            visits.forEach((v, i) => {
                const meds = v.prescriptions?.[0]?.medicines?.map(m => m.name).join(', ') || 'None';
                historyContext += `- ${v.diagnosis} (Meds: ${meds})\n`;
            });
        }

        const answer = await chatWithPatientAI(patient._id, question, historyContext);
        res.json({ answer });

    } catch (error) {
        console.error("AskAI Error:", error);
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    getProfile,
    getRecords,
    payVisit,
    generatePrescriptionPdf,
    getPatientInsight,
    askAI
};
