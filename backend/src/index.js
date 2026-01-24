const express = require('express');
const cors = require('cors');
const http = require('http'); // Required for Socket.io
const dotenv = require('dotenv');
const connectDB = require('./config/db');

dotenv.config();

// Connect to Database
connectDB();

// Connect to Redis
const { connectRedis } = require('./config/redis');
connectRedis();

const app = express();
const server = http.createServer(app); // Create HTTP server for Socket.io
const { initSocket } = require('./socket');

// Initialize Socket.io
initSocket(server);

// Initialize Background Jobs
const { initCronJobs } = require('./services/cronService');
initCronJobs();

// Middleware
app.use(cors());
app.use(express.json());

// Routes
// Routes
// Routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/clinic', require('./routes/clinicRoutes'));
app.use('/api/clinic/staff', require('./routes/staffRoutes'));
app.use('/api/patient', require('./routes/patientRoutes'));
app.use('/api/appointments', require('./routes/appointmentRoutes'));
app.use('/api/inventory', require('./routes/inventoryRoutes'));
app.use('/api/payments', require('./routes/paymentRoutes'));
app.use('/api/tests', require('./routes/testRoutes'));
app.use('/api/chat', require('./routes/chatRoutes'));

app.get('/', (req, res) => {
    res.send('Doctor-Patient Management System API is running...');
});

const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

// Force restart for env update
