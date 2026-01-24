const Patient = require('../models/Patient');
const Visit = require('../models/Visit');
const Appointment = require('../models/Appointment');
const Payment = require('../models/Payment');

const getClinicDashboardStats = async (clinicId) => {
    const totalPatients = await Patient.countDocuments({ clinics: clinicId });
    const totalVisits = await Visit.countDocuments({ clinic: clinicId });
    const totalAppointments = await Appointment.countDocuments({ clinic: clinicId });

    // 1. Visit Trends (Last 7 Days)
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const visitsByDay = await Visit.aggregate([
        { $match: { clinic: clinicId, date: { $gte: sevenDaysAgo } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } }, count: { $sum: 1 } } },
        { $sort: { "_id": 1 } }
    ]);

    // 2. Revenue Analytics
    const revenueStats = await Payment.aggregate([
        { $match: { clinic: clinicId, status: { $in: ['captured', 'paid'] } } },
        { $group: { _id: null, total: { $sum: "$amount" } } }
    ]);
    const totalRevenue = revenueStats.length > 0 ? revenueStats[0].total : 0;

    const revenueByDay = await Payment.aggregate([
        { $match: { clinic: clinicId, status: { $in: ['captured', 'paid'] }, date: { $gte: sevenDaysAgo } } },
        { $group: { _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } }, amount: { $sum: "$amount" } } },
        { $sort: { "_id": 1 } }
    ]);

    // 3. Status Distributions
    const appointmentStatus = await Appointment.aggregate([
        { $match: { clinic: clinicId } },
        { $group: { _id: "$status", count: { $sum: 1 } } }
    ]);

    const paymentStatus = await Appointment.aggregate([
        { $match: { clinic: clinicId } },
        { $group: { _id: "$paymentStatus", count: { $sum: 1 } } }
    ]);

    const formatStatus = (arr) => arr.reduce((acc, curr) => {
        acc[curr._id] = curr.count;
        return acc;
    }, {});

    return {
        clinicId,
        totalPatients,
        totalVisits,
        totalAppointments,
        totalRevenue,
        visitsByDay,
        revenueByDay,
        appointmentStatus: formatStatus(appointmentStatus),
        paymentStatus: formatStatus(paymentStatus)
    };
};

module.exports = { getClinicDashboardStats };
