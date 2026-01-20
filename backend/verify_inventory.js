const mongoose = require('mongoose');
const Inventory = require('./src/models/Inventory');
require('dotenv').config();

const verifyInventory = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('Connected to DB');

        // Mock Clinic ID
        const clinic = new mongoose.Types.ObjectId();
        console.log('Testing with Clinic ID:', clinic);

        // 1. Create Item
        const item = new Inventory({
            clinic,
            name: 'Test Medicine',
            category: 'Medicine',
            batchNumber: 'BATCH-001',
            expiryDate: new Date('2025-12-31'),
            quantity: 50,
            lowStockThreshold: 10,
            unit: 'strips'
        });
        await item.save();
        console.log('✅ Created Inventory Item:', item.name);

        // 2. Add Low Stock Item
        const lowItem = new Inventory({
            clinic,
            name: 'Low Stock Med',
            quantity: 5,
            lowStockThreshold: 10,
            unit: 'vials'
        });
        await lowItem.save();
        console.log('✅ Created Low Stock Item');

        // 3. Query & Verify Logic (simulating controller logic)
        const items = await Inventory.find({ clinic });
        items.forEach(i => {
            const isLow = i.quantity <= i.lowStockThreshold;
            console.log(`Item: ${i.name}, Qty: ${i.quantity}, LowStock: ${isLow}`);
            if (i.name === 'Low Stock Med' && !isLow) throw new Error('Low stock calulation failed');
        });

        // 4. Dispense (Update)
        item.quantity -= 10;
        await item.save();
        console.log('✅ Dispensed 10 units. New Qty:', item.quantity);

        // Clean up
        await Inventory.deleteMany({ clinic });
        console.log('✅ Cleaned up test data');

        console.log('ALL TESTS PASSED');
        process.exit(0);
    } catch (err) {
        console.error('TEST FAILED:', err);
        process.exit(1);
    }
};

verifyInventory();
