const Review = require('../models/Review');
const Clinic = require('../models/Clinic');
const Patient = require('../models/Patient');

// @desc    Add a review for a clinic
// @route   POST /api/patient/reviews
// @access  Private/Patient
const addReview = async (req, res) => {
    try {
        const { clinicId, rating, comment } = req.body;

        if (!clinicId || !rating) {
            return res.status(400).json({ message: 'Clinic ID and rating are required' });
        }

        const patient = await Patient.findOne({ keycloakId: req.user.sub });
        if (!patient) {
            return res.status(404).json({ message: 'Patient profile not found' });
        }

        const clinic = await Clinic.findById(clinicId);
        if (!clinic) {
            return res.status(404).json({ message: 'Clinic not found' });
        }

        // Check if patient already reviewed this clinic
        const existingReview = await Review.findOne({ clinic: clinicId, patient: patient._id });
        if (existingReview) {
            return res.status(400).json({ message: 'You have already reviewed this clinic' });
        }

        const review = await Review.create({
            clinic: clinicId,
            patient: patient._id,
            rating,
            comment,
        });

        // Update Clinic Rating
        const reviews = await Review.find({ clinic: clinicId });
        const avgRating = reviews.reduce((acc, item) => item.rating + acc, 0) / reviews.length;

        clinic.rating = parseFloat(avgRating.toFixed(1));
        await clinic.save();

        res.status(201).json(review);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get reviews for a clinic
// @route   GET /api/patient/clinics/:id/reviews
// @access  Public (or Private/Patient)
const getClinicReviews = async (req, res) => {
    try {
        const reviews = await Review.find({ clinic: req.params.id })
            .populate('patient', 'name')
            .sort({ createdAt: -1 });

        res.json(reviews);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Get reviews for the logged-in clinic
// @route   GET /api/clinic/reviews
// @access  Private/Clinic
const getMyReviews = async (req, res) => {
    try {
        const clinic = await Clinic.findOne({ keycloakId: req.user.sub });
        if (!clinic) return res.status(404).json({ message: 'Clinic not found' });

        const reviews = await Review.find({ clinic: clinic._id })
            .populate('patient', 'name email gender dateOfBirth')
            .sort({ createdAt: -1 });

        res.json(reviews);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Reply to a review
// @route   POST /api/clinic/reviews/:id/reply
// @access  Private/Clinic
const replyToReview = async (req, res) => {
    try {
        const { reply } = req.body;
        if (!reply) return res.status(400).json({ message: 'Reply content is required' });

        const clinic = await Clinic.findOne({ keycloakId: req.user.sub });
        if (!clinic) return res.status(404).json({ message: 'Clinic not found' });

        const review = await Review.findById(req.params.id);
        if (!review) return res.status(404).json({ message: 'Review not found' });

        if (review.clinic.toString() !== clinic._id.toString()) {
            return res.status(403).json({ message: 'Not authorized to reply to this review' });
        }

        review.clinicReply = reply;
        review.repliedAt = Date.now();
        await review.save();

        res.json(review);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = {
    addReview,
    getClinicReviews,
    getMyReviews,
    replyToReview,
};
