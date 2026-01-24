const cron = require('node-cron');
const Appointment = require('../models/Appointment');
const Inventory = require('../models/Inventory');
const Notification = require('../models/Notification');
const Patient = require('../models/Patient');
const Clinic = require('../models/Clinic');
const { sendEmail } = require('../utils/emailService');
const { getIo } = require('../socket');
const mongoose = require('mongoose');

const initCronJobs = () => {
    console.log('⏰ Initializing Background Jobs...');

    // Job 1: Daily Reminder (24h before) - Runs at 8:00 AM
    cron.schedule('0 8 * * *', async () => {
        console.log('🔍 Running Job: Daily Appointment Reminders');
        await sendAppointmentReminders();
    });

    // Job 2: Urgent Reminder (30 mins before) - Runs every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
        // console.log('🔍 Running Job: Urgent 30-min Reminders'); // Commented out to reduce noise
        await sendUpcomingAppointmentReminders();
    });

    // Job 3: Low Stock Alerts (Every 6 hours)
    cron.schedule('0 */6 * * *', async () => {
        console.log('🔍 Running Job: Low Stock Alerts');
        await checkLowStock();
    });

    // Job 4: Cleanup Expired Pending Appointments (Daily at Midnight)
    cron.schedule('0 0 * * *', async () => {
        console.log('🔍 Running Job: Cleanup Expired Appointments');
        await cleanupExpiredAppointments();
    });
};

const sendAppointmentReminders = async () => {
    try {
        const windowEnd = new Date();
        windowEnd.setDate(windowEnd.getDate() + 1); // Look 24 hours ahead

        const appointments = await Appointment.find({
            status: 'confirmed',
            reminderSent: false,
            date: {
                $lte: windowEnd,
                $gte: new Date()
            }
        }).populate('patient clinic');

        for (const appt of appointments) {
            if (!appt.patient || !appt.patient.email) continue;

            // 1. Send Email
            const emailHtml = `
                <div style="font-family: sans-serif; padding: 20px; color: #333;">
                    <h2 style="color: #2563eb;">Appointment Reminder</h2>
                    <p>Hello <strong>${appt.patient.name}</strong>,</p>
                    <p>This is a reminder for your upcoming appointment at <strong>${appt.clinic.name}</strong>.</p>
                    <div style="background: #f3f4f6; padding: 15px; border-radius: 8px; margin: 20px 0;">
                        <p style="margin: 5px 0;">📅 <strong>Date:</strong> ${new Date(appt.date).toDateString()}</p>
                        <p style="margin: 5px 0;">⏰ <strong>Time:</strong> ${appt.timeslot}</p>
                        <p style="margin: 5px 0;">📍 <strong>Clinic:</strong> ${appt.clinic.name}</p>
                    </div>
                    <p>If you need to reschedule, please contact the clinic or visit your dashboard.</p>
                    <p>See you soon!</p>
                </div>
            `;

            await sendEmail(appt.patient.email, `Appointment Reminder: ${appt.clinic.name}`, emailHtml);

            // 2. Create Notification
            const notification = await Notification.create({
                recipient: appt.patient._id,
                title: 'Upcoming Appointment Reminder',
                message: `You have an appointment at ${appt.clinic.name} tomorrow at ${appt.timeslot}.`,
                type: 'info'
            });

            // 3. Socket Notification
            try {
                const io = getIo();
                if (appt.patient.keycloakId) {
                    io.to(appt.patient.keycloakId).emit('receive_notification', notification);
                }
            } catch (err) {
                console.log('Socket notification failed (likely patient not online)');
            }

            // 4. Mark as sent
            appt.reminderSent = true;
            await appt.save();
        }
    } catch (error) {
        console.error('Error in sendAppointmentReminders:', error);
    }
};

const sendUpcomingAppointmentReminders = async () => {
    try {
        const now = new Date();
        // Since appointments store Date (midnight) and Timeslot (String), we have to be clever or scan active appointments.
        // Strategy: Find appointments for "Today" and manually parse the time.

        // 1. Get appointments for today
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);

        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        const appointments = await Appointment.find({
            status: 'confirmed',
            shortTermReminderSent: false, // New flag
            date: {
                $gte: startOfDay,
                $lte: endOfDay
            }
        }).populate('patient clinic');

        const THIRTY_MINUTES_MS = 30 * 60 * 1000;
        const WINDOW_MS = 10 * 60 * 1000; // 10 minute buffer (send if 25-35 mins away)

        for (const appt of appointments) {
            if (!appt.patient || !appt.patient.email) continue;

            const [hours, minutes] = appt.timeslot.split(':').map(Number);
            const apptTime = new Date(appt.date); // This is midnight of that day
            apptTime.setHours(hours, minutes, 0, 0);

            const timeDiff = apptTime.getTime() - now.getTime();

            // Check if it's within roughly 30 minutes (e.g., between 20 and 40 mins)
            // Or strictly: if it is less than 35 mins away and greater than 25 mins away.
            // Let's say: send if it's happening in 20-35 minutes.
            if (timeDiff > (20 * 60 * 1000) && timeDiff < (35 * 60 * 1000)) {

                // Send Email
                const emailHtml = `
                    <div style="font-family: sans-serif; padding: 20px; color: #333;">
                        <h2 style="color: #d97706;">Appointment Starting Soon</h2>
                        <p>Hello <strong>${appt.patient.name}</strong>,</p>
                        <p>Your appointment at <strong>${appt.clinic.name}</strong> is starting in about <strong>30 minutes</strong>.</p>
                        <div style="background: #fff7ed; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #fed7aa;">
                            <p style="margin: 5px 0;">⏰ <strong>Time:</strong> ${appt.timeslot}</p>
                            <p style="margin: 5px 0;">📍 <strong>Clinic:</strong> ${appt.clinic.name}</p>
                            <p style="margin: 5px 0;">🚘 <strong>Address:</strong> ${appt.clinic.address}</p>
                        </div>
                        <p>Please ensure you are ready or on your way.</p>
                    </div>
                `;

                await sendEmail(appt.patient.email, `Reminder: Appointment in 30 Minutes - ${appt.clinic.name}`, emailHtml);

                // Update Flag
                appt.shortTermReminderSent = true;
                await appt.save();
                // console.log(`Sent 30-min reminder to ${appt.patient.email}`);
            }
        }
    } catch (error) {
        console.error('Error in sendUpcomingAppointmentReminders:', error);
    }
};

const checkLowStock = async () => {
    try {
        const lowStockItems = await Inventory.find({
            $expr: { $lte: ["$quantity", "$lowStockThreshold"] }
        }).populate('clinic');

        for (const item of lowStockItems) {
            if (!item.clinic || !item.clinic._id) {
                continue;
            }

            // 1. Notify Staff via DB/Socket
            const Staff = mongoose.model('Staff');
            const staffs = await Staff.find({ clinic: item.clinic._id });

            // Also get Clinic Owner email (from Clinic model)
            const clinicEmail = item.clinic.email;

            // Prepare Email Content
            const emailHtml = `
                <div style="font-family: sans-serif; padding: 20px; color: #333;">
                    <h2 style="color: #dc2626;">Low Stock Alert</h2>
                    <p>The following item has reached the low stock threshold:</p>
                    <div style="background: #fee2e2; padding: 15px; border-radius: 8px; margin: 20px 0; border: 1px solid #fecaca;">
                        <p style="margin: 5px 0;">📦 <strong>Item:</strong> ${item.name}</p>
                        <p style="margin: 5px 0;">📉 <strong>Quantity Remaining:</strong> ${item.quantity} ${item.unit}</p>
                        <p style="margin: 5px 0;">⚠️ <strong>Threshold:</strong> ${item.lowStockThreshold}</p>
                    </div>
                    <p>Please restock immediately.</p>
                </div>
            `;

            // Helper to track if we emailed this clinic for this item batch run?
            // For now, simpler: Send to clinic email.
            if (clinicEmail) {
                await sendEmail(clinicEmail, `Low Stock Alert: ${item.name}`, emailHtml);
            }

            for (const staff of staffs) {
                // In a real app, we might check if 'staff' has INVENTORY_READ permission before spamming them,
                // but usually all staff should know.

                const notification = await Notification.create({
                    recipient: staff._id, // Staff ID
                    title: 'Low Stock Alert ⚠️',
                    message: `Inventory item "${item.name}" is low (${item.quantity} ${item.unit} remaining).`,
                    type: 'warning'
                });

                // Socket
                // ... (socket emitting logic if staff connected)
            }
        }
    } catch (error) {
        console.error('Error in checkLowStock:', error);
    }
};

const cleanupExpiredAppointments = async () => {
    try {
        const now = new Date();
        const result = await Appointment.updateMany(
            {
                status: 'pending',
                date: { $lt: now }
            },
            {
                $set: {
                    status: 'cancelled',
                    cancellationReason: 'Appointment expired (system cleanup)',
                    cancelledBy: 'clinic'
                }
            }
        );
        if (result.modifiedCount > 0) {
            console.log(`🧹 Cleaned up ${result.modifiedCount} expired pending appointments`);
        }
    } catch (error) {
        console.error('Error in cleanupExpiredAppointments:', error);
    }
};

module.exports = { initCronJobs, sendAppointmentReminders, checkLowStock, cleanupExpiredAppointments, sendUpcomingAppointmentReminders };
