const mongoose = require('mongoose');

const inventorySchema = new mongoose.Schema({
    clinic: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Clinic',
        required: true
    },
    name: {
        type: String,
        required: true,
        trim: true
    },
    category: {
        type: String,
        required: true,
        enum: ['Medicine', 'Vaccine', 'Equipment', 'Consumable', 'Other'],
        default: 'Medicine'
    },
    batchNumber: {
        type: String,
        trim: true
    },
    expiryDate: {
        type: Date
    },
    quantity: {
        type: Number,
        required: true,
        min: 0
    },
    lowStockThreshold: {
        type: Number,
        default: 10
    },
    unit: {
        type: String,
        required: true,
        default: 'units' // e.g., tablets, bottles, boxes
    },
    notes: {
        type: String
    }
}, {
    timestamps: true
});

// Add an index for faster queries by clinic
inventorySchema.index({ clinic: 1 });
// Unique index to prevent duplicates
inventorySchema.index({ clinic: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Inventory', inventorySchema);
