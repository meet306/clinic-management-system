const Inventory = require('../models/Inventory');
const Clinic = require('../models/Clinic'); // Import Clinic model
const { getOrSetCache, invalidateCache } = require('../utils/cache');

// Helper to get clinic ID from authenticated user
const getClinicId = async (keycloakId) => {
    const clinic = await Clinic.findOne({ keycloakId });
    return clinic ? clinic._id : null;
};

// Get all inventory items for the logged-in clinic
exports.getInventory = async (req, res) => {
    try {
        const clinic = await getClinicId(req.user.sub);
        if (!clinic) return res.status(404).json({ message: 'Clinic profile not found' });

        const items = await getOrSetCache(`inventory:${clinic}`, async () => {
            const rawItems = await Inventory.find({ clinic }).sort({ createdAt: -1 });

            // Process items to add status flags dynamically
            return rawItems.map(item => {
                const itemObj = item.toObject ? item.toObject() : item;

                const isLowStock = item.quantity <= item.lowStockThreshold;

                let isExpiringSoon = false;
                if (item.expiryDate) {
                    const today = new Date();
                    const expiry = new Date(item.expiryDate);
                    const daysToExpiry = Math.ceil((expiry - today) / (1000 * 60 * 60 * 24));
                    isExpiringSoon = daysToExpiry <= 30 && daysToExpiry > 0; // Warn if expiring within 30 days
                }

                return { ...itemObj, isLowStock, isExpiringSoon };
            });
        }, 600); // 10 mins cache

        res.json(items);
    } catch (error) {
        console.error('Error fetching inventory:', error);
        res.status(500).json({ message: 'Server error fetching inventory' });
    }
};

// Add a new inventory item
exports.addItem = async (req, res) => {
    try {
        const clinic = await getClinicId(req.user.sub);
        if (!clinic) return res.status(404).json({ message: 'Clinic profile not found' });

        const { name, category, batchNumber, expiryDate, quantity, lowStockThreshold, unit, notes } = req.body;

        const newItem = new Inventory({
            clinic,
            name,
            category,
            batchNumber,
            expiryDate,
            quantity,
            lowStockThreshold,
            unit,
            notes
        });

        const savedItem = await newItem.save();
        await invalidateCache(`inventory:${clinic}`);
        res.status(201).json(savedItem);
    } catch (error) {
        console.error('Error adding inventory item:', error);
        res.status(500).json({ message: 'Server error adding item' });
    }
};

// Update an inventory item
exports.updateItem = async (req, res) => {
    try {
        const { id } = req.params;
        const clinic = await getClinicId(req.user.sub);
        if (!clinic) return res.status(404).json({ message: 'Clinic profile not found' });

        const item = await Inventory.findOne({ _id: id, clinic });
        if (!item) {
            return res.status(404).json({ message: 'Item not found' });
        }

        const updates = req.body;
        Object.keys(updates).forEach(key => {
            item[key] = updates[key];
        });

        const updatedItem = await item.save();
        await invalidateCache(`inventory:${clinic}`);
        res.json(updatedItem);
    } catch (error) {
        console.error('Error updating inventory item:', error);
        res.status(500).json({ message: 'Server error updating item' });
    }
};

// Delete an inventory item
exports.deleteItem = async (req, res) => {
    try {
        const { id } = req.params;
        const clinic = await getClinicId(req.user.sub);
        if (!clinic) return res.status(404).json({ message: 'Clinic profile not found' });

        const result = await Inventory.findOneAndDelete({ _id: id, clinic });
        if (!result) {
            return res.status(404).json({ message: 'Item not found' });
        }

        await invalidateCache(`inventory:${clinic}`);
        res.json({ message: 'Item deleted successfully' });
    } catch (error) {
        console.error('Error deleting inventory item:', error);
        res.status(500).json({ message: 'Server error deleting item' });
    }
};

// Dispense item (reduce quantity)
exports.dispenseItem = async (req, res) => {
    try {
        const { id } = req.params;
        const { quantityDecor } = req.body; // quantityDecor is the amount to reduce by
        const clinic = await getClinicId(req.user.sub);
        if (!clinic) return res.status(404).json({ message: 'Clinic profile not found' });

        const item = await Inventory.findOne({ _id: id, clinic });
        if (!item) {
            return res.status(404).json({ message: 'Item not found' });
        }

        if (item.quantity < quantityDecor) {
            return res.status(400).json({ message: 'Insufficient quantity' });
        }

        item.quantity -= quantityDecor;
        const updatedItem = await item.save();
        await invalidateCache(`inventory:${clinic}`);

        res.json(updatedItem);
    } catch (error) {
        console.error('Error dispensing item:', error);
        res.status(500).json({ message: 'Server error dispensing item' });
    }
};
