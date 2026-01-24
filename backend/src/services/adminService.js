const Clinic = require('../models/Clinic');
const Patient = require('../models/Patient');
const Visit = require('../models/Visit');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');

const getSystemStats = async () => {
    const [totalClinics, totalPatients, totalVisits, totalAppointments] = await Promise.all([
        Clinic.countDocuments(),
        Patient.countDocuments(),
        Visit.countDocuments(),
        Appointment.countDocuments()
    ]);

    // 1. Total System Revenue
    const revenueAgg = await Payment.aggregate([
        { $match: { status: { $in: ['captured', 'paid'] } } },
        { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const totalRevenue = revenueAgg.length > 0 ? revenueAgg[0].total : 0;

    // 2. Appointment Trends (Last 7 Days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const appointmentTrend = await Appointment.aggregate([
        { $match: { date: { $gte: sevenDaysAgo } } },
        {
            $group: {
                _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
                count: { $sum: 1 },
                revenue: { $sum: "$billAmount" }
            }
        },
        { $sort: { "_id": 1 } }
    ]);

    // 3. Appointments by Status
    const statusDist = await Appointment.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } }
    ]);
    const appointmentStatus = {
        confirmed: statusDist.find(s => s._id === 'confirmed')?.count || 0,
        cancelled: statusDist.find(s => s._id === 'cancelled')?.count || 0,
        pending: statusDist.find(s => s._id === 'pending')?.count || 0
    };

    // 4. Global traffic analysis (last 14 days)
    const twoWeeksAgo = new Date();
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

    const globalTraffic = await Visit.aggregate([
        { $match: { date: { $gte: twoWeeksAgo } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } }, count: { $sum: 1 } } },
        { $sort: { "_id": 1 } }
    ]);

    // 5. Recent Activity Feed
    const [recentClinics, recentAppts] = await Promise.all([
        Clinic.find().sort({ createdAt: -1 }).limit(5),
        Appointment.find().populate('clinic', 'name').sort({ createdAt: -1 }).limit(5)
    ]);

    const recentActivity = [
        ...recentClinics.map(c => ({ title: 'New Clinic Registered', desc: `${c.name} joined the platform.`, time: c.createdAt, type: 'clinic' })),
        ...recentAppts.map(a => ({ title: 'New Appointment', desc: `Booking at ${a.clinic?.name || 'Unknown Clinic'}`, time: a.createdAt, type: 'appt' }))
    ].sort((a, b) => new Date(b.time) - new Date(a.time)).slice(0, 5);

    return {
        totalClinics,
        totalPatients,
        totalVisits,
        totalAppointments,
        totalRevenue,
        appointmentTrend,
        appointmentStatus,
        globalTraffic,
        recentActivity
    };
};

module.exports = {
    getSystemStats
};
