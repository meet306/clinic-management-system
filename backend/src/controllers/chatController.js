const Message = require('../models/Message');

// @desc    Get chat history between two users
// @route   GET /api/chat/history/:otherUserId
// @access  Private
const getChatHistory = async (req, res) => {
    try {
        const myId = req.user.sub; // Or _id if we standardize
        // For now, let's assume we use the KEYCLOAK ID (sub) or MONGO ID consistently.
        // Frontend uses Mongo ID for clinics/patients usually.
        // Let's stick effectively to what the socket uses.
        // The socket uses whatever ID is passed to it.

        // Actually, we should probably rely on Query params for flexibility 
        // OR rely on the fact that `req.user.sub` is the sender Keycloak ID.
        // BUT our other models use Mongo ID.
        // This is the tricky part of Hybrid auth.

        // Let's use MONGO IDs for storage to match other References.
        // So the frontend must send the Mongo ID of the logged in user as 'sender' in socket?
        // No, socket shouldn't trust frontend.

        // SIMPLIFICATION:
        // We will store just strings for IDs for now, coming from the request.
        // Ideally we resolve req.user.sub to a Mongo ID first.

        const { otherUserId } = req.params;
        // We need OUR mongo ID.
        // We can't easily get it here without querying User/Clinic/Patient.
        // For MVP, allow passing "myId" in query or header? NO, insecure.

        // Let's assume the frontend sends IDs that match what's in the DB.
        // We will simply query for messages where (sender=Me AND receiver=Other) OR (sender=Other AND receiver=Me)

        // WAIT: Authentication.
        // req.user.sub is the Keycloak ID.
        // We need to resolve it to the Mongo ID (Patient or Clinic).
        // Let's import the helpers.

        // Actually, simpler approach:
        // Store Keycloak IDs (sub) in the Message model?
        // No, standard Mongo IDs are better for population.

        // Let's copy the logic from clinicController to resolve ID.

        // TEMP FIX: We will return messages based on the ID passed in query/param if it matches the token?
        // Let's just resolve it.

        const { getClinicId } = require('../controllers/clinicController'); // Helper we might need to export
        // Note: getClinicId is not exported usually.

        // Let's write a quick resolver here or import models.
        const Clinic = require('../models/Clinic');
        const Patient = require('../models/Patient');

        let myMongoId = null;
        let myModel = null;

        // Try to find as Clinic
        const clinic = await Clinic.findOne({ keycloakId: req.user.sub });
        if (clinic) {
            myMongoId = clinic._id.toString();
            myModel = 'Clinic';
        } else {
            // Try to find as Patient
            const patient = await Patient.findOne({ keycloakId: req.user.sub });
            if (patient) {
                myMongoId = patient._id.toString();
                myModel = 'Patient';
            }
        }

        if (!myMongoId) {
            return res.status(404).json({ message: "User profile not found for chat" });
        }

        const messages = await Message.find({
            $or: [
                { sender: myMongoId, receiver: otherUserId },
                { sender: otherUserId, receiver: myMongoId }
            ]
        }).sort({ timestamp: 1 });

        res.json(messages);

    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// @desc    Save a new message (Called usually via HTTP fallback or just for logs)
// @route   POST /api/chat/message
// @access  Private
const saveMessage = async (req, res) => {
    try {
        const { sender, receiver, message, senderModel, receiverModel } = req.body;

        const newMessage = await Message.create({
            sender,
            senderModel,
            receiver,
            receiverModel,
            message
        });

        res.status(201).json(newMessage);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const markMessagesAsRead = async (req, res) => {
    try {
        const { getClinicId } = require('../controllers/clinicController');
        const Clinic = require('../models/Clinic');
        const Patient = require('../models/Patient');

        const { otherUserId } = req.params;
        let myMongoId = null;

        // Resolve My ID (Copying logic from getHistory for now - ideally middleware does this)
        const clinic = await Clinic.findOne({ keycloakId: req.user.sub });
        if (clinic) {
            myMongoId = clinic._id.toString();
        } else {
            const patient = await Patient.findOne({ keycloakId: req.user.sub });
            if (patient) {
                myMongoId = patient._id.toString();
            }
        }

        if (!myMongoId) return res.status(404).json({ message: "User not found" });

        // Update: Set isRead=true where Sender=Other AND Receiver=Me
        await Message.updateMany(
            { sender: otherUserId, receiver: myMongoId, isRead: false },
            { $set: { isRead: true } }
        );

        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { getChatHistory, saveMessage, markMessagesAsRead };
