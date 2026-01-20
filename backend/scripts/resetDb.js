const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');

// Load env vars
dotenv.config({ path: path.join(__dirname, '../.env') });

const connectDB = async () => {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log('MongoDB Connected for cleaning...');
    } catch (err) {
        console.error('Connection error:', err.message);
        process.exit(1);
    }
};

const clearCollections = async () => {
    await connectDB();

    const collections = [
        'appointments',
        'clinics',
        'notifications',
        'patients',
        'payments',
        'prescriptions',
        'reviews',
        'visits'
    ];

    console.log('Starting database cleanup...');

    try {
        const collectionsInDb = await mongoose.connection.db.listCollections().toArray();
        const collectionNames = collectionsInDb.map(c => c.name);

        for (const target of collections) {
            if (collectionNames.includes(target)) {
                await mongoose.connection.db.collection(target).deleteMany({});
                console.log(`- Cleared: ${target}`);
            } else {
                console.log(`- Skipping: ${target} (not found in DB)`);
            }
        }

        console.log('\nSUCCESS: Database reset complete. All test data removed.');
    } catch (err) {
        console.error('Error clearing database:', err.message);
    } finally {
        mongoose.connection.close();
        process.exit();
    }
};

clearCollections();
