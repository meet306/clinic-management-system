import { useEffect, useState } from 'react';
import api from '../api/axios';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid, AreaChart, Area, PieChart, Pie, Cell, Legend } from 'recharts';
import {
    PlusCircle, Plus, Search, Calendar, User, FileText, CheckCircle, XCircle, Activity, Bot, Package,
    Edit2, Trash2, ClipboardList, MessageSquare, Database, Sparkles, RefreshCw, Users, Clock,
    UserPlus, Stethoscope, Syringe, Pill, FlaskConical, ClipboardCheck, ClipboardX, MessageCircle,
    Star, Reply
} from 'lucide-react';
import toast from 'react-hot-toast';
import './ClinicDashboard.css';
import Inventory from './Clinic/Inventory';
import LabManager from '../components/LabManager';
import StaffManagement from './Clinic/StaffManagement';

import { useAuth } from '../auth/AuthContext';
import { useNavigate } from 'react-router-dom';

const ClinicDashboard = () => {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [patients, setPatients] = useState([]);
    const [appointments, setAppointments] = useState([]);
    const [stats, setStats] = useState({ totalPatients: 0, totalVisits: 0, totalAppointments: 0, visitsByDay: [] });
    const [aiInsight, setAiInsight] = useState('');
    const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);

    // Pagination & Search States
    const [patientParams, setPatientParams] = useState({ page: 1, search: '', totalPages: 1 });
    const [apptParams, setApptParams] = useState({ page: 1, search: '', status: '', totalPages: 1 });

    const [viewMode, setViewMode] = useState('overview');

    const [selectedPatient, setSelectedPatient] = useState(null);
    const [loading, setLoading] = useState(true);
    const [rejectModal, setRejectModal] = useState({ show: false, appointmentId: null });

    // Form States
    const [newPatient, setNewPatient] = useState({ name: '', email: '', password: '', dateOfBirth: '', gender: '' });
    const [showRegisterModal, setShowRegisterModal] = useState(false);
    const [newVisit, setNewVisit] = useState({ diagnosis: '', notes: '', medicines: [], billAmount: 0 });
    const [currentMed, setCurrentMed] = useState({ name: '', dosage: '', frequency: '', duration: '' });

    // Reschedule State
    const [rescheduleModal, setRescheduleModal] = useState({ show: false, appointmentId: null, currentClinicId: null });
    const [rescheduleData, setRescheduleData] = useState({ date: '', slot: '' });
    const [availableRescheduleSlots, setAvailableRescheduleSlots] = useState([]);

    // Edit Patient State
    const [editPatientModal, setEditPatientModal] = useState({ show: false, patient: null });
    // Edit Visit State
    const [editVisitModal, setEditVisitModal] = useState({ show: false, visit: null });
    // Delete Confirmation State
    const [deleteModal, setDeleteModal] = useState({ show: false, type: '', id: null, title: '', message: '' });

    // AI Generation State
    const [isGeneratingAI, setIsGeneratingAI] = useState(false);
    const [aiCaseDescription, setAiCaseDescription] = useState('');

    // Review Management State
    const [reviews, setReviews] = useState([]);
    const [replyingTo, setReplyingTo] = useState(null);
    const [replyText, setReplyText] = useState('');

    useEffect(() => {
        fetchData();
        fetchStats();
    }, []);

    // Effect for Patient List Search/Pagination
    useEffect(() => {
        fetchPatients();
    }, [patientParams.page]); // Note: Search is manual trigger usually, but let's allow hook if needed. 
    // Ideally we put search in dependency if we have debounce. Here we'll trigger via function.

    // Effect for Appt List Status/Pagination
    // Effect for Appt List Status/Pagination/Search/Sort/Date
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchAppointments();
        }, 500); // Debounce search
        return () => clearTimeout(timer);
    }, [apptParams.page, apptParams.status, apptParams.search, apptParams.sortBy, apptParams.order, apptParams.date]);


    const fetchPatients = async () => {
        try {
            const { page, search } = patientParams;
            const res = await api.get(`/clinic/patients?page=${page}&search=${search}`);
            setPatients(res.data.data);
            setPatientParams(prev => ({ ...prev, totalPages: res.data.pagination.pages }));
        } catch (err) { console.error(err); }
    };

    const fetchAppointments = async () => {
        try {
            const { page, status, search, sortBy, order, date } = apptParams;
            const res = await api.get(`/clinic/appointments?page=${page}&status=${status || ''}&search=${search || ''}&sortBy=${sortBy || 'date'}&order=${order || 'asc'}&date=${date || ''}`);
            setAppointments(res.data.data);
            setApptParams(prev => ({ ...prev, totalPages: res.data.pagination.pages }));
        } catch (err) { console.error(err); }
    };

    const fetchStats = async () => {
        try {
            const res = await api.get('/clinic/stats');
            setStats(res.data);
        } catch (err) { console.error(err); }
    };


    const fetchInsight = async () => {
        setIsGeneratingInsight(true);
        try {
            const res = await api.get('/clinic/stats/insight');
            setAiInsight(res.data.insight);
        } catch (err) {
            console.error("AI Insight Failed", err);
            const errorMsg = err.response?.status === 429
                ? "AI busy (Daily limit reached). Please try again later."
                : "AI services are currently unreachable.";
            setAiInsight(errorMsg);
            toast.error(errorMsg);
        } finally {
            setIsGeneratingInsight(false);
        }
    };

    const fetchReviews = async () => {
        try {
            const res = await api.get('/clinic/reviews');
            setReviews(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchData = async () => {
        setLoading(true);
        // Removed fetchInsight from automatic load to save quota
        await Promise.all([fetchPatients(), fetchAppointments(), fetchStats(), fetchReviews()]);
        setLoading(false);
    };

    const handlePatientSearchRaw = (e) => {
        if (e.key === 'Enter') {
            setPatientParams(p => ({ ...p, page: 1 }));
            fetchPatients();
        }
    };

    const handlePatientClick = async (id) => {
        const loadToast = toast.loading('Loading patient profile...');
        try {
            const res = await api.get(`/clinic/patients/${id}`);
            setSelectedPatient(res.data);
            setViewMode('patient-detail');
            toast.dismiss(loadToast);
        } catch (err) {
            toast.error('Could not load patient');
        }
    };

    const handleCreatePatient = async (e) => {
        e.preventDefault();
        try {
            await api.post('/clinic/patients', newPatient);
            setNewPatient({ name: '', email: '', password: '', dateOfBirth: '', gender: '' });
            setShowRegisterModal(false);
            fetchData();
            toast.success('Patient registered');
        } catch (err) {
            toast.error('Registration failed');
        }
    };

    const handleSeedPatient = async () => {
        const loadToast = toast.loading('Generating fake patient...');
        try {
            await api.post('/clinic/patients/seed');
            fetchData();
            toast.success('Fake patient added', { id: loadToast });
        } catch (err) {
            toast.error('Seeding failed', { id: loadToast });
        }
    };

    const handleAddVisit = async (e) => {
        e.preventDefault();
        try {
            await api.post(`/clinic/patients/${selectedPatient.patient._id}/visits`, newVisit);
            setNewVisit({ diagnosis: '', notes: '', medicines: [], billAmount: 0 });
            // Refresh patient details to show new visit
            handlePatientClick(selectedPatient.patient._id);
            // Refresh global stats and AI insight
            fetchStats();
            fetchInsight();
            toast.success('Encounter recorded');
        } catch (err) {
            toast.error('Failed to save record');
        }
    };

    const initiateReject = (id) => setRejectModal({ show: true, appointmentId: id });

    const handleRejectSubmit = async (reason) => {
        try {
            await api.put(`/appointments/${rejectModal.appointmentId}/reject`, { cancellationReason: reason });
            toast.success('Appointment rejected');
            setRejectModal({ show: false, appointmentId: null });
            fetchData();
        } catch (err) {
            toast.error('Rejection failed');
        }
    };

    const addMedicine = () => {
        if (!currentMed.name || !currentMed.dosage || !currentMed.frequency) return toast.error('Please enter name, dosage and frequency');
        setNewVisit({ ...newVisit, medicines: [...newVisit.medicines, currentMed] });
        setCurrentMed({ name: '', dosage: '', frequency: '', duration: '' });
    };

    const initiateReschedule = (appt) => {
        setRescheduleModal({ show: true, appointmentId: appt._id, currentClinicId: appt.clinic });
        // Note: appt.clinic is populated as object, so we need appt.clinic._id or just depend on the fact we are the clinic (but we need ID for /slots endpoint if we want to be generic)
        // Actually, we are the clinic logged in, so we can use `stats.clinicId` if we had it, or just use the appointment's clinic ID.
        // The appointment object has `clinic` populated? Yes, see controller getAppointments.
        // Wait, getAppointments populates 'patient', but 'clinic' is just the ID in the Schema unless populated.
        // clinicController `getAppointments` does NOT populate clinic. So `a.clinic` is the ID (String/ObjectId).
        // BUT wait, in PatientDashboard it WAS populated. In ClinicDashboard `getAppointments` line 187: .populate('patient', 'name email').
        // So `a.clinic` is the ID. Perfect.
        setRescheduleData({ date: '', slot: '' });
        setAvailableRescheduleSlots([]);
    };

    const fetchRescheduleSlots = async (date) => {
        if (!date) return;
        try {
            // We need our own clinic ID. We can get it from the appointment being rescheduled or just assume 'my' clinic.
            // Since `initiateReschedule` sets `currentClinicId` from the appointment, we can use that.
            const res = await api.get(`/appointments/slots?clinicId=${rescheduleModal.currentClinicId}&date=${date}`);
            setAvailableRescheduleSlots(res.data);
        } catch (err) {
            toast.error('Could not load slots');
        }
    };

    const handleRescheduleSubmit = async (e) => {
        e.preventDefault();
        try {
            await api.put(`/appointments/${rescheduleModal.appointmentId}/reschedule`, {
                date: rescheduleData.date,
                timeslot: rescheduleData.slot
            });
            toast.success('Appointment Rescheduled');
            setRescheduleModal({ show: false, appointmentId: null });
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Reschedule failed');
        }
    };

    const handleUpdatePatient = async (e) => {
        e.preventDefault();
        try {
            await api.put(`/clinic/patients/${editPatientModal.patient._id}`, {
                name: editPatientModal.patient.name,
                dateOfBirth: editPatientModal.patient.dateOfBirth,
                gender: editPatientModal.patient.gender
            });
            toast.success('Patient updated');
            setEditPatientModal({ show: false, patient: null });
            fetchData();
            if (selectedPatient?.patient._id === editPatientModal.patient._id) {
                handlePatientClick(selectedPatient.patient._id);
            }
        } catch (err) {
            toast.error('Failed to update patient');
        }
    };

    const handleDeletePatientConfirm = async () => {
        try {
            await api.delete(`/clinic/patients/${deleteModal.id}`);
            toast.success('Patient unlinked');
            setDeleteModal({ show: false, type: '', id: null });
            setViewMode('overview');
            setSelectedPatient(null);
            fetchData();
        } catch (err) {
            toast.error('Failed to unlink patient');
        }
    };

    const handleUpdateVisit = async (e) => {
        e.preventDefault();
        try {
            await api.put(`/clinic/visits/${editVisitModal.visit._id}`, {
                diagnosis: editVisitModal.visit.diagnosis,
                notes: editVisitModal.visit.notes,
                billAmount: editVisitModal.visit.billAmount
            });
            toast.success('Clinical record updated');
            setEditVisitModal({ show: false, visit: null });
            handlePatientClick(selectedPatient.patient._id);
            fetchStats();
        } catch (err) {
            toast.error('Failed to update record');
        }
    };

    const handleDeleteVisitConfirm = async () => {
        try {
            await api.delete(`/clinic/visits/${deleteModal.id}`);
            toast.success('Medical history entry deleted');
            setDeleteModal({ show: false, type: '', id: null });
            handlePatientClick(selectedPatient.patient._id);
            fetchStats();
            fetchInsight();
        } catch (err) {
            toast.error('Failed to delete history item');
        }
    };

    const confirmDelete = (type, id, title, message) => {
        setDeleteModal({ show: true, type, id, title, message });
    };

    const handleGenerateAI = async () => {
        if (!aiCaseDescription.trim()) return toast.error("Please describe the patient's condition first");

        setIsGeneratingAI(true);
        try {
            const { data } = await api.post('/clinic/ai/generate-prescription', { caseDescription: aiCaseDescription });

            if (data && typeof data === 'object' && !data.message) {
                // Populate all fields from AI response
                setNewVisit(prev => ({
                    ...prev,
                    diagnosis: data.diagnosis || prev.diagnosis,
                    notes: data.notes || prev.notes,
                    billAmount: data.suggestedBill || prev.billAmount,
                    medicines: data.medicines && Array.isArray(data.medicines)
                        ? [...prev.medicines, ...data.medicines]
                        : prev.medicines
                }));
                toast.success('AI Generated Full Encounter Details!');
                setAiCaseDescription(''); // Clear after success
            } else if (data?.message) {
                toast.error(data.message);
            } else {
                toast.error('AI returned unexpected format');
            }
        } catch (err) {
            const errorMsg = err.response?.status === 429
                ? "AI busy (Daily limit reached). Please wait a moment."
                : (err.response?.data?.message || 'AI Generation Failed');
            toast.error(errorMsg);
        } finally {
            setIsGeneratingAI(false);
        }
    };

    const handleReplySubmit = async (e, reviewId) => {
        e.preventDefault();
        try {
            await api.post(`/clinic/reviews/${reviewId}/reply`, { reply: replyText });
            toast.success('Reply submitted');
            setReplyText('');
            setReplyingTo(null);
            fetchReviews();
        } catch (err) {
            toast.error('Reply failed');
        }
    };

    return (
        <div className="clinic-container">
            {/* Left Sidebar: Navigation & Patient List */}
            <aside className="clinic-sidebar">
                <div style={{ marginBottom: '2rem' }}>
                    <h2 style={{ color: 'var(--primary)', fontWeight: 800, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Activity /> MediFlow
                    </h2>
                </div>

                <div style={{ marginBottom: '1.5rem' }}>
                    <button
                        onClick={() => { setViewMode('overview'); setSelectedPatient(null); }}
                        className={`sidebar-nav-btn ${viewMode === 'overview' ? 'active' : ''}`}
                    >
                        <Activity size={18} /> Dashboard Overview
                    </button>

                    {/* ... inside the component ... */}
                    <button
                        onClick={() => { setViewMode('reviews'); setSelectedPatient(null); }}
                        className={`sidebar-nav-btn ${viewMode === 'reviews' ? 'active' : ''}`}
                    >
                        <Bot size={18} /> Reviews & Feedback
                    </button>
                    <button
                        onClick={() => { setViewMode('inventory'); setSelectedPatient(null); }}
                        className={`sidebar-nav-btn ${viewMode === 'inventory' ? 'active' : ''}`}
                    >
                        <Package size={18} /> Inventory & Stock
                    </button>
                    <button
                        onClick={() => { setViewMode('lab'); setSelectedPatient(null); }}
                        className={`sidebar-nav-btn ${viewMode === 'lab' ? 'active' : ''}`}
                    >
                        <ClipboardList size={18} /> Lab Management
                    </button>
                    <button
                        onClick={() => { setViewMode('staff'); setSelectedPatient(null); }}
                        className={`sidebar-nav-btn ${viewMode === 'staff' ? 'active' : ''}`}
                    >
                        <Users size={18} /> Staff & Roster
                    </button>
                    <button
                        onClick={() => navigate('/chat')}
                        className={`sidebar-nav-btn`}
                    >
                        <MessageSquare size={18} /> Messages
                    </button>
                </div>

                <div className="patient-list-search">
                    <input
                        className="search-input"
                        placeholder="Search patients..."
                        value={patientParams.search}
                        onChange={e => setPatientParams({ ...patientParams, search: e.target.value })}
                        onKeyDown={handlePatientSearchRaw}
                    />
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingRight: '0.5rem' }}>
                    <span style={{ fontWeight: 600, color: 'var(--text-light)', fontSize: '0.85rem' }}>PATIENT REGISTRY</span>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button
                            onClick={handleSeedPatient}
                            style={{ background: 'none', border: 'none', color: '#8b5cf6', cursor: 'pointer' }}
                            title="Quick Add Fake Patient"
                        >
                            <Database size={18} />
                        </button>
                        <button
                            onClick={() => setShowRegisterModal(true)}
                            style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer' }}
                            title="Register New Patient"
                        >
                            <PlusCircle size={18} />
                        </button>
                    </div>
                </div>

                <div className="patient-scroll-list">
                    {patients.map(p => (
                        <div
                            key={p._id}
                            onClick={() => handlePatientClick(p._id)}
                            className={`patient-list-item ${selectedPatient?.patient._id === p._id ? 'selected' : ''}`}
                        >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                                <div>
                                    <span className="patient-name-list">{p.name}</span>
                                    <span className="patient-email-list">{p.email}</span>
                                </div>
                                <div className="patient-actions" style={{ display: 'flex', gap: '0.2rem' }}>
                                    <button className="action-icon-btn edit" onClick={(e) => { e.stopPropagation(); setEditPatientModal({ show: true, patient: p }); }} title="Edit Profile">
                                        <Edit2 size={16} />
                                    </button>
                                    <button className="action-icon-btn delete" onClick={(e) => { e.stopPropagation(); confirmDelete('patient', p._id, 'Unlink Patient', `Are you sure you want to unlink ${p.name}? All medical history for this clinic will be removed.`); }} title="Unlink Patient">
                                        <Trash2 size={16} />
                                    </button>
                                </div>
                            </div>
                        </div>
                    ))}
                    {/* Tiny Pagination for Sidebar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0.5rem', marginTop: 'auto' }}>
                        <button
                            disabled={patientParams.page <= 1}
                            onClick={() => setPatientParams(p => ({ ...p, page: p.page - 1 }))}
                            style={{ fontSize: '0.8rem', background: 'none', border: 'none', cursor: 'pointer', color: patientParams.page <= 1 ? '#ccc' : 'var(--primary)' }}
                        >
                            &lt; Prev
                        </button>
                        <span style={{ fontSize: '0.8rem', color: '#888' }}>{patientParams.page}</span>
                        <button
                            disabled={patientParams.page >= patientParams.totalPages}
                            onClick={() => setPatientParams(p => ({ ...p, page: p.page + 1 }))}
                            style={{ fontSize: '0.8rem', background: 'none', border: 'none', cursor: 'pointer', color: patientParams.page >= patientParams.totalPages ? '#ccc' : 'var(--primary)' }}
                        >
                            Next &gt;
                        </button>
                    </div>
                </div>


            </aside>

            {/* Main Content Area */}
            <main className="clinic-main">
                {viewMode === 'inventory' && <Inventory />}
                {viewMode === 'lab' && <LabManager />}
                {viewMode === 'staff' && <StaffManagement />}
                {viewMode === 'overview' && (
                    <>
                        <h1 className="page-title">Clinic Analytics</h1>

                        <div className="stats-grid" style={{ marginTop: '1.5rem' }}>
                            <div className="stat-card">
                                <div className="stat-info">
                                    <h3>Total Collection</h3>
                                    <p className="stat-value">₹{stats.totalRevenue?.toLocaleString() || 0}</p>
                                </div>
                                <div className="stat-icon" style={{ background: '#ecfdf5', color: '#10b981' }}><Activity size={24} /></div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-info">
                                    <h3>Total Patients</h3>
                                    <p className="stat-value">{stats.totalPatients}</p>
                                </div>
                                <div className="stat-icon"><Users size={24} /></div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-info">
                                    <h3>Total Visits</h3>
                                    <p className="stat-value">{stats.totalVisits}</p>
                                </div>
                                <div className="stat-icon"><ClipboardList size={24} /></div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-info">
                                    <h3>Appointments</h3>
                                    <p className="stat-value">{stats.totalAppointments}</p>
                                </div>
                                <div className="stat-icon"><Calendar size={24} /></div>
                            </div>
                        </div>

                        {/* CHARTS SECTION */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', marginTop: '2rem', marginBottom: '2rem' }}>
                            {/* Revenue Trend */}
                            <div className="card" style={{ minHeight: '350px' }}>
                                <h3 style={{ marginBottom: '1.5rem' }}>Revenue Trend (Last 7 Days)</h3>
                                <ResponsiveContainer width="100%" height={250}>
                                    <AreaChart data={stats.revenueByDay || []}>
                                        <defs>
                                            <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#8884d8" stopOpacity={0.8} />
                                                <stop offset="95%" stopColor="#8884d8" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <XAxis dataKey="_id" tick={{ fontSize: 12 }} />
                                        <YAxis />
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <Tooltip formatter={(value) => [`₹${value}`, 'Revenue']} />
                                        <Area type="monotone" dataKey="amount" stroke="#8884d8" fillOpacity={1} fill="url(#colorRevenue)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Payment Status Distribution */}
                            <div className="card" style={{ minHeight: '350px' }}>
                                <h3 style={{ marginBottom: '1.5rem' }}>Payment Status</h3>
                                <div style={{ height: '250px', display: 'flex', justifyContent: 'center' }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={[
                                                    { name: 'Paid', value: stats.paymentStatus?.paid || 0 },
                                                    { name: 'Pending', value: stats.paymentStatus?.pending || 0 },
                                                    { name: 'Refunded', value: stats.paymentStatus?.refunded || 0 }
                                                ]}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={60}
                                                outerRadius={80}
                                                paddingAngle={5}
                                                dataKey="value"
                                            >
                                                <Cell fill="#10b981" /> {/* Paid */}
                                                <Cell fill="#f59e0b" /> {/* Pending */}
                                                <Cell fill="#ef4444" /> {/* Refunded */}
                                            </Pie>
                                            <Tooltip />
                                            <Legend verticalAlign="bottom" height={36} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div style={{ textAlign: 'center', marginTop: '-10px', fontSize: '0.9rem', color: 'var(--text-light)' }}>
                                    Pending Payments: <span style={{ fontWeight: 'bold', color: '#f59e0b' }}>{stats.paymentStatus?.pending || 0}</span>
                                </div>
                            </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '2rem' }}>
                            <div className="card">
                                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                                    <h3>Upcoming Schedule</h3>
                                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                                        {/* Date Filter */}
                                        <input
                                            type="date"
                                            value={apptParams.date || ''}
                                            onChange={e => setApptParams({ ...apptParams, date: e.target.value, page: 1 })}
                                            style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #ddd', fontSize: '0.9rem' }}
                                        />

                                        {/* Search Input */}
                                        <div style={{ position: 'relative' }}>
                                            <input
                                                type="text"
                                                placeholder="Search Patient..."
                                                value={apptParams.search || ''}
                                                onChange={e => setApptParams({ ...apptParams, search: e.target.value, page: 1 })}
                                                style={{ padding: '0.35rem 0.5rem', paddingLeft: '1.8rem', borderRadius: '4px', border: '1px solid #ddd', fontSize: '0.9rem' }}
                                            />
                                            <Search size={14} style={{ position: 'absolute', left: '0.5rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                                        </div>

                                        {/* Status Filter */}
                                        <select
                                            style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #ddd', fontSize: '0.9rem' }}
                                            value={apptParams.status}
                                            onChange={e => setApptParams({ ...apptParams, status: e.target.value, page: 1 })}
                                        >
                                            <option value="">All Status</option>
                                            <option value="confirmed">Confirmed</option>
                                            <option value="cancelled">Cancelled</option>
                                            <option value="pending">Pending</option>
                                        </select>

                                        {/* Sort Control */}
                                        <select
                                            style={{ padding: '0.35rem', borderRadius: '4px', border: '1px solid #ddd', fontSize: '0.9rem' }}
                                            value={`${apptParams.sortBy}-${apptParams.order}`}
                                            onChange={e => {
                                                const [sortBy, order] = e.target.value.split('-');
                                                setApptParams({ ...apptParams, sortBy, order, page: 1 });
                                            }}
                                        >
                                            <option value="date-asc">Date (Oldest)</option>
                                            <option value="date-desc">Date (Newest)</option>
                                        </select>
                                    </div>
                                </div>

                                {appointments.length === 0 ? <p className="text-light">No appointments found.</p> : (
                                    <>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                            {appointments.map(a => (
                                                <div key={a._id} className="appt-card" style={{ opacity: a.status === 'cancelled' ? 0.6 : 1 }}>
                                                    <div className="appt-time-strip" style={{ backgroundColor: a.status === 'cancelled' ? '#94a3b8' : 'var(--primary)' }}></div>
                                                    <div className="appt-content">
                                                        <div>
                                                            <div style={{ fontWeight: 600, fontSize: '1.05rem', color: '#1e293b' }}>{a.patient?.name}</div>
                                                            <div style={{ fontSize: '0.9rem', color: 'var(--text-light)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.25rem' }}>
                                                                <Clock size={14} /> {a.timeslot} • {new Date(a.date).toLocaleDateString()}
                                                            </div>
                                                        </div>

                                                        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                                                            {a.paymentStatus === 'paid' && <span className="status-chip status-paid">PAID</span>}
                                                            {a.paymentStatus === 'refunded' && <span className="status-chip status-refunded">REFUNDED</span>}
                                                            {a.status === 'cancelled' && <span className="status-chip status-cancelled">CANCELLED</span>}

                                                            {a.status !== 'cancelled' && (
                                                                <>
                                                                    <button
                                                                        onClick={() => initiateReschedule(a)}
                                                                        style={{ padding: '0.4rem 0.6rem', borderRadius: 'var(--radius-md)', background: '#f1f5f9', color: 'var(--primary)', border: 'none', fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                                                    >
                                                                        <Edit2 size={14} /> Edit
                                                                    </button>
                                                                    <button
                                                                        onClick={() => initiateReject(a._id)}
                                                                        style={{ padding: '0.4rem 0.6rem', borderRadius: 'var(--radius-md)', background: 'var(--danger-bg)', color: 'var(--danger)', border: 'none', fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem' }}
                                                                    >
                                                                        Reject
                                                                    </button>

                                                                    {a.status === 'confirmed' && (
                                                                        <button
                                                                            onClick={() => navigate(`/video-call/${a._id}`)}
                                                                            style={{ padding: '0.4rem 0.6rem', borderRadius: 'var(--radius-md)', background: '#8b5cf6', color: 'white', border: 'none', fontWeight: 600, cursor: 'pointer', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.3rem' }}
                                                                        >
                                                                            <Activity size={14} /> Join Video
                                                                        </button>
                                                                    )}
                                                                </>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                        {/* Appt Pagination */}
                                        <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '1.5rem' }}>
                                            <button
                                                className="btn-secondary"
                                                disabled={apptParams.page <= 1}
                                                onClick={() => setApptParams(p => ({ ...p, page: p.page - 1 }))}
                                                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
                                            >
                                                Prev
                                            </button>
                                            <span style={{ alignSelf: 'center', fontSize: '0.8rem' }}>Page {apptParams.page}</span>
                                            <button
                                                className="btn-secondary"
                                                disabled={apptParams.page >= apptParams.totalPages}
                                                onClick={() => setApptParams(p => ({ ...p, page: p.page + 1 }))}
                                                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }}
                                            >
                                                Next
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>

                            <div className="card">
                                <h3 style={{ marginBottom: '1rem' }}>Quick Actions</h3>
                                <button onClick={() => setShowRegisterModal(true)} className="action-btn" style={{ width: '100%', marginBottom: '1rem', justifyContent: 'center' }}>
                                    <PlusCircle size={20} /> Register Patient
                                </button>
                                <div style={{ background: '#f1f5f9', padding: '1rem', borderRadius: 'var(--radius-md)' }}>
                                    <h4 style={{ fontSize: '0.9rem', marginBottom: '0.5rem', display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                                        <Bot size={16} color="var(--primary)" /> Smart Practice Insight
                                    </h4>
                                    <p style={{ fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: 1.5, fontStyle: aiInsight ? 'normal' : 'italic', marginBottom: '1rem' }}>
                                        {aiInsight || "Click generate to analyze your clinic data and get AI-driven practice insights."}
                                    </p>
                                    <button
                                        onClick={fetchInsight}
                                        disabled={isGeneratingInsight}
                                        className="btn-secondary"
                                        style={{ width: '100%', fontSize: '0.8rem', display: 'flex', justifyContent: 'center', gap: '0.5rem' }}
                                    >
                                        {isGeneratingInsight ? (
                                            <><RefreshCw size={14} className="animate-spin" /> Analyzing...</>
                                        ) : (
                                            <><Sparkles size={14} /> Generate Insight</>
                                        )}
                                    </button>
                                </div>
                            </div>
                        </div>
                    </>
                )}

                {viewMode === 'patient-detail' && selectedPatient && (
                    <>
                        <div className="patient-hero">
                            <div>
                                <div className="hero-tags">
                                    <span className="hero-tag">{selectedPatient.patient.gender}</span>
                                    <span className="hero-tag">{new Date().getFullYear() - new Date(selectedPatient.patient.dateOfBirth).getFullYear()} Years Old</span>
                                </div>
                                <h1 className="hero-name">{selectedPatient.patient.name}</h1>
                                <p style={{ opacity: 0.9 }}>Patient ID: {selectedPatient.patient._id}</p>
                            </div>
                            <div style={{ textAlign: 'right' }}>
                                <p style={{ fontSize: '2.5rem', fontWeight: 700, margin: 0 }}>{selectedPatient.visits.length}</p>
                                <p style={{ opacity: 0.9 }}>Total Visits</p>
                            </div>
                        </div>

                        <div className="grid-form">
                            <div className="card" style={{ gridColumn: 'span 2' }}>
                                <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <ClipboardList className="text-primary" /> New Clinical Encounter
                                </h3>

                                <div style={{
                                    background: 'linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 100%)',
                                    padding: '1.5rem',
                                    borderRadius: '16px',
                                    marginBottom: '2rem',
                                    border: '1px solid #bae6fd',
                                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05), 0 2px 4px -1px rgba(0, 0, 0, 0.03)',
                                    position: 'relative',
                                    overflow: 'hidden'
                                }}>
                                    <div style={{ position: 'absolute', top: '-10px', right: '-10px', opacity: 0.1 }}>
                                        <Sparkles size={80} color="#0284c7" />
                                    </div>

                                    <h4 style={{ fontSize: '1rem', marginBottom: '1rem', color: '#0369a1', display: 'flex', alignItems: 'center', gap: '0.6rem', fontWeight: 700 }}>
                                        <Sparkles size={18} /> AI CLINICAL ASSISTANT
                                    </h4>

                                    <p style={{ fontSize: '0.85rem', color: '#0c4a6e', marginBottom: '1rem', opacity: 0.8 }}>
                                        Describe symptoms or observations. AI will auto-fill diagnosis, notes, billing, and prescription.
                                    </p>

                                    <textarea
                                        className="form-input"
                                        rows="3"
                                        placeholder="e.g. 'Patient has mild fever, body ache since 2 days, chest congestion observed...'"
                                        value={aiCaseDescription}
                                        onChange={e => setAiCaseDescription(e.target.value)}
                                        style={{
                                            marginBottom: '1rem',
                                            background: 'rgba(255, 255, 255, 0.8)',
                                            border: '1px solid #7dd3fc',
                                            fontSize: '0.95rem',
                                            lineHeight: '1.5',
                                            borderRadius: '12px'
                                        }}
                                    />

                                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                                        <button
                                            type="button"
                                            onClick={handleGenerateAI}
                                            disabled={isGeneratingAI}
                                            className="action-btn"
                                            style={{
                                                padding: '0.6rem 1.5rem',
                                                fontSize: '0.9rem',
                                                background: 'linear-gradient(to right, #0284c7, #0369a1)',
                                                border: 'none',
                                                borderRadius: '10px',
                                                boxShadow: '0 4px 12px rgba(2, 132, 199, 0.2)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '0.5rem'
                                            }}
                                        >
                                            {isGeneratingAI ? (
                                                <><RefreshCw size={18} className="animate-spin" /> Analyzing Case...</>
                                            ) : (
                                                <><Sparkles size={18} /> Magic Auto-Fill Encounter</>
                                            )}
                                        </button>
                                    </div>
                                </div>

                                <form onSubmit={handleAddVisit}>
                                    <div className="grid-form">
                                        <div className="form-group">
                                            <label className="form-label">Diagnosis</label>
                                            <input className="form-input" value={newVisit.diagnosis} onChange={e => setNewVisit({ ...newVisit, diagnosis: e.target.value })} placeholder="Primary diagnosis" required />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">Bill Amount (₹)</label>
                                            <input className="form-input" type="number" value={newVisit.billAmount} onChange={e => setNewVisit({ ...newVisit, billAmount: e.target.value })} placeholder="0.00" />
                                        </div>
                                        <div className="form-group col-span-2">
                                            <label className="form-label">Clinical Notes</label>
                                            <textarea className="form-input" rows="3" value={newVisit.notes} onChange={e => setNewVisit({ ...newVisit, notes: e.target.value })} placeholder="Detailed observations..." />
                                        </div>
                                    </div>

                                    <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: 'var(--radius-md)', marginBottom: '1.5rem' }}>
                                        <h4 style={{ fontSize: '0.9rem', marginBottom: '1rem', color: 'var(--text-light)' }}>PRESCRIPTION</h4>
                                        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1rem', flexWrap: 'wrap' }}>
                                            <input className="form-input" placeholder="Medicine Name" value={currentMed.name} onChange={e => setCurrentMed({ ...currentMed, name: e.target.value })} style={{ flex: 2, minWidth: '150px' }} />
                                            <input className="form-input" placeholder="Dosage (e.g. 500mg)" value={currentMed.dosage} onChange={e => setCurrentMed({ ...currentMed, dosage: e.target.value })} style={{ flex: 1, minWidth: '100px' }} />
                                            <input className="form-input" placeholder="Freq (e.g. 1-0-1)" value={currentMed.frequency} onChange={e => setCurrentMed({ ...currentMed, frequency: e.target.value })} style={{ flex: 1, minWidth: '100px' }} />
                                            <input className="form-input" placeholder="Duration (e.g. 5 days)" value={currentMed.duration} onChange={e => setCurrentMed({ ...currentMed, duration: e.target.value })} style={{ flex: 1, minWidth: '100px' }} />
                                            <button type="button" onClick={addMedicine} className="btn-secondary" style={{ minWidth: '60px' }}>Add</button>
                                        </div>
                                        <div>
                                            {newVisit.medicines.map((m, i) => (
                                                <div key={i} className="medicine-row" style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr auto', gap: '0.5rem', alignItems: 'center' }}>
                                                    <span style={{ fontWeight: 500 }}>{m.name}</span>
                                                    <span style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>{m.dosage}</span>
                                                    <span style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>{m.frequency}</span>
                                                    <span style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>{m.duration}</span>
                                                    <Trash2 size={16} color="var(--danger)" style={{ cursor: 'pointer' }} onClick={() => setNewVisit({ ...newVisit, medicines: newVisit.medicines.filter((_, idx) => idx !== i) })} />
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    <div style={{ textAlign: 'right' }}>
                                        <button type="submit" className="action-btn">Save Encounter Record</button>
                                    </div>
                                </form>
                            </div>

                            <div style={{ display: 'flex', gap: '1rem' }}>
                                <button className="action-btn" onClick={() => setShowRegisterModal(true)}>
                                    <Plus size={20} />
                                    <span>Register Patient</span>
                                </button>
                                <button
                                    className="action-btn"
                                    style={{ background: '#7c3aed' }}
                                    onClick={() => {
                                        if (stats?.clinicId) {
                                            window.open(`/video-call/instant-${stats.clinicId}`, '_blank');
                                        } else {
                                            toast.error("Clinic Profile loading...");
                                        }
                                    }}
                                >
                                    <Activity size={20} />
                                    <span>Start Instant Call</span>
                                </button>
                            </div>
                            <div className="card col-span-2">
                                <h3 style={{ marginBottom: '2rem' }}>Medical History</h3>
                                <div style={{ paddingLeft: '1rem' }}>
                                    {selectedPatient.visits.map(v => (
                                        <div key={v._id} className="timeline-check">
                                            <div className="timeline-dot"></div>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', alignItems: 'flex-start' }}>
                                                <div>
                                                    <h4 style={{ fontSize: '1.1rem', margin: 0 }}>{v.diagnosis}</h4>
                                                    <span style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>{new Date(v.date).toLocaleDateString()}</span>
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                    <button className="action-icon-btn edit" onClick={() => setEditVisitModal({ show: true, visit: v })} title="Edit Encounter">
                                                        <Edit2 size={18} />
                                                    </button>
                                                    <button className="action-icon-btn delete" onClick={() => confirmDelete('visit', v._id, 'Delete Medical Record', 'Are you sure you want to delete this specific encounter record? This cannot be undone.')} title="Delete Record">
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </div>
                                            <p style={{ color: 'var(--text-main)', lineHeight: 1.6, marginBottom: '1rem' }}>{v.notes}</p>

                                            {v.prescriptions?.[0]?.medicines.length > 0 && (
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                                    {v.prescriptions[0].medicines.map((m, i) => (
                                                        <span key={i} style={{ fontSize: '0.8rem', padding: '0.2rem 0.6rem', background: '#e0e7ff', color: 'var(--primary)', borderRadius: '4px', fontWeight: 500 }}>
                                                            {m.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </>
                )}
                {viewMode === 'reviews' && (
                    <>
                        <h1 className="page-title">Reviews & Patient Feedback</h1>
                        <div className="stats-grid" style={{ marginTop: '1.5rem' }}>
                            <div className="stat-card">
                                <div className="stat-info">
                                    <h3>Average Rating</h3>
                                    <p className="stat-value">{stats.clinicRating || 'N/A'} / 5.0</p>
                                </div>
                                <div className="stat-icon" style={{ background: '#fef3c7', color: '#fbbf24' }}><Sparkles size={24} /></div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-info">
                                    <h3>Total Reviews</h3>
                                    <p className="stat-value">{reviews.length}</p>
                                </div>
                                <div className="stat-icon"><ClipboardList size={24} /></div>
                            </div>
                        </div>

                        <div className="card">
                            {reviews.length === 0 ? (
                                <p style={{ color: 'var(--text-light)', fontStyle: 'italic', textAlign: 'center', padding: '2rem' }}>
                                    No reviews yet. Ratings will appear here once patients share their feedback.
                                </p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                                    {reviews.map(review => (
                                        <div key={review._id} style={{ padding: '1.5rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)', background: '#f8fafc' }}>
                                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1rem' }}>
                                                <div>
                                                    <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>{review.patient?.name}</div>
                                                    <div style={{ fontSize: '0.85rem', color: 'var(--text-light)' }}>
                                                        {new Date(review.createdAt).toLocaleDateString()} • {review.patient?.gender}
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', color: '#fbbf24', gap: '0.2rem' }}>
                                                    {[1, 2, 3, 4, 5].map(star => (
                                                        <Sparkles key={star} size={16} fill={star <= review.rating ? '#fbbf24' : 'none'} color={star <= review.rating ? '#fbbf24' : '#cbd5e1'} />
                                                    ))}
                                                </div>
                                            </div>

                                            <div style={{ padding: '1rem', background: 'white', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '1rem' }}>
                                                <p style={{ margin: 0, lineHeight: 1.6, color: '#334155' }}>"{review.comment}"</p>
                                            </div>

                                            {review.clinicReply ? (
                                                <div style={{ padding: '1rem', background: '#f0f9ff', borderRadius: '8px', borderLeft: '4px solid var(--primary)', marginLeft: '1rem' }}>
                                                    <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--primary)', marginBottom: '0.5rem' }}>Your Response ({new Date(review.repliedAt).toLocaleDateString()}):</div>
                                                    <p style={{ margin: 0, fontSize: '0.9rem', color: '#0369a1' }}>{review.clinicReply}</p>
                                                    <button
                                                        onClick={() => { setReplyingTo(review._id); setReplyText(review.clinicReply); }}
                                                        style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontSize: '0.8rem', padding: 0, marginTop: '0.5rem', fontWeight: 600 }}
                                                    >
                                                        Edit Response
                                                    </button>
                                                </div>
                                            ) : (
                                                <div style={{ textAlign: 'right' }}>
                                                    {replyingTo === review._id ? (
                                                        <form onSubmit={(e) => handleReplySubmit(e, review._id)} style={{ marginTop: '1rem' }}>
                                                            <textarea
                                                                className="form-input"
                                                                rows="3"
                                                                placeholder="Write a professional response to this feedback..."
                                                                value={replyText}
                                                                onChange={e => setReplyText(e.target.value)}
                                                                required
                                                                style={{ background: 'white', marginBottom: '0.5rem' }}
                                                            />
                                                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                                                <button type="button" className="btn-secondary" onClick={() => { setReplyingTo(null); setReplyText(''); }}>Cancel</button>
                                                                <button type="submit" className="action-btn" style={{ fontSize: '0.85rem' }}>Post Reply</button>
                                                            </div>
                                                        </form>
                                                    ) : (
                                                        <button
                                                            onClick={() => setReplyingTo(review._id)}
                                                            className="btn-secondary"
                                                            style={{ fontSize: '0.85rem', borderColor: 'var(--primary)', color: 'var(--primary)' }}
                                                        >
                                                            Reply to Patient
                                                        </button>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </main>

            {/* Reject Modal */}
            {
                rejectModal.show && (
                    <div className="modal-overlay">
                        <div className="card" style={{ maxWidth: '400px', width: '100%' }}>
                            <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>Reject Appointment?</h3>
                            <p style={{ marginBottom: '1.5rem', color: 'var(--text-light)' }}>This action will cancel the appointment and initiate a refund if applicable.</p>
                            <form onSubmit={(e) => { e.preventDefault(); handleRejectSubmit(e.target.reason.value); }}>
                                <textarea name="reason" className="form-input" style={{ width: '100%', minHeight: '80px', marginBottom: '1rem' }} placeholder="Reason for rejection (Internal)" />
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                    <button type="button" className="btn-secondary" onClick={() => setRejectModal({ show: false, appointmentId: null })}>Cancel</button>
                                    <button type="submit" className="action-btn" style={{ background: 'var(--danger)' }}>Confirm Reject</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Reschedule Modal */}
            {
                rescheduleModal.show && (
                    <div className="modal-overlay">
                        <div className="card" style={{ maxWidth: '450px', width: '100%' }}>
                            <h3 style={{ marginBottom: '1rem', color: 'var(--primary)' }}>Reschedule Appointment</h3>
                            <p style={{ marginBottom: '1.5rem', color: 'var(--text-light)' }}>Choose a new date and time for this appointment.</p>

                            <form onSubmit={handleRescheduleSubmit}>
                                <div className="form-group" style={{ marginBottom: '1rem' }}>
                                    <label className="form-label">New Date</label>
                                    <input
                                        className="form-input"
                                        type="date"
                                        value={rescheduleData.date}
                                        min={new Date().toISOString().split('T')[0]}
                                        onChange={e => {
                                            setRescheduleData({ ...rescheduleData, date: e.target.value, slot: '' });
                                            fetchRescheduleSlots(e.target.value);
                                        }}
                                        required
                                    />
                                </div>

                                <div className="form-group" style={{ marginBottom: '2rem' }}>
                                    <label className="form-label">Available Slots</label>
                                    {rescheduleData.date ? (
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', maxHeight: '150px', overflowY: 'auto' }}>
                                            {availableRescheduleSlots.length > 0 ? availableRescheduleSlots.map(slotObj => (
                                                <button
                                                    type="button"
                                                    key={slotObj.time}
                                                    disabled={!slotObj.available}
                                                    onClick={() => setRescheduleData({ ...rescheduleData, slot: slotObj.time })}
                                                    style={{
                                                        padding: '0.5rem',
                                                        borderRadius: '4px',
                                                        border: rescheduleData.slot === slotObj.time ? '2px solid var(--primary)' : '1px solid #e2e8f0',
                                                        background: !slotObj.available ? '#f1f5f9' : (rescheduleData.slot === slotObj.time ? '#eff6ff' : 'white'),
                                                        color: !slotObj.available ? '#94a3b8' : 'var(--text-main)',
                                                        cursor: !slotObj.available ? 'not-allowed' : 'pointer',
                                                        fontSize: '0.9rem'
                                                    }}
                                                >
                                                    {slotObj.time}
                                                </button>
                                            )) : <p style={{ gridColumn: 'span 3', color: 'var(--text-light)', fontSize: '0.9rem' }}>Loading slots...</p>}
                                        </div>
                                    ) : (
                                        <p style={{ color: 'var(--text-light)', fontSize: '0.9rem', fontStyle: 'italic' }}>Please select a date first.</p>
                                    )}
                                </div>

                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                    <button type="button" className="btn-secondary" onClick={() => setRescheduleModal({ show: false, appointmentId: null })}>Cancel</button>
                                    <button type="submit" disabled={!rescheduleData.date || !rescheduleData.slot} className="action-btn">Confirm Reschedule</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Register Patient Modal */}
            {
                showRegisterModal && (
                    <div className="modal-overlay">
                        <div className="card" style={{ maxWidth: '500px', width: '100%' }}>
                            <h2 style={{ marginBottom: '1.5rem' }}>Register New Patient</h2>
                            <form onSubmit={handleCreatePatient}>
                                <div className="form-group" style={{ marginBottom: '1rem' }}>
                                    <label className="form-label">Full Name</label>
                                    <input className="form-input" value={newPatient.name} onChange={e => setNewPatient({ ...newPatient, name: e.target.value })} required />
                                </div>
                                <div className="form-group" style={{ marginBottom: '1rem' }}>
                                    <label className="form-label">Email</label>
                                    <input className="form-input" type="email" value={newPatient.email} onChange={e => setNewPatient({ ...newPatient, email: e.target.value })} required />
                                </div>
                                <div className="form-group" style={{ marginBottom: '1rem' }}>
                                    <label className="form-label">Password</label>
                                    <input className="form-input" type="password" value={newPatient.password} onChange={e => setNewPatient({ ...newPatient, password: e.target.value })} required />
                                </div>
                                <div className="grid-form" style={{ marginBottom: '1.5rem', gap: '1rem' }}>
                                    <div className="form-group">
                                        <label className="form-label">DOB</label>
                                        <input className="form-input" type="date" value={newPatient.dateOfBirth} onChange={e => setNewPatient({ ...newPatient, dateOfBirth: e.target.value })} required />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Gender</label>
                                        <select className="form-input" value={newPatient.gender} onChange={e => setNewPatient({ ...newPatient, gender: e.target.value })} required>
                                            <option value="">Select</option>
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                        </select>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                    <button type="button" className="btn-secondary" onClick={() => setShowRegisterModal(false)}>Cancel</button>
                                    <button type="submit" className="action-btn">Register Patient</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Edit Patient Modal */}
            {
                editPatientModal.show && (
                    <div className="modal-overlay">
                        <div className="card" style={{ maxWidth: '500px', width: '100%' }}>
                            <h2 style={{ marginBottom: '1.5rem' }}>Update Patient Profile</h2>
                            <form onSubmit={handleUpdatePatient}>
                                <div className="form-group" style={{ marginBottom: '1rem' }}>
                                    <label className="form-label">Full Name</label>
                                    <input className="form-input" value={editPatientModal.patient.name} onChange={e => setEditPatientModal({ ...editPatientModal, patient: { ...editPatientModal.patient, name: e.target.value } })} required />
                                </div>
                                <div className="grid-form" style={{ marginBottom: '1.5rem', gap: '1rem' }}>
                                    <div className="form-group">
                                        <label className="form-label">DOB</label>
                                        <input className="form-input" type="date" value={editPatientModal.patient.dateOfBirth?.split('T')[0]} onChange={e => setEditPatientModal({ ...editPatientModal, patient: { ...editPatientModal.patient, dateOfBirth: e.target.value } })} required />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Gender</label>
                                        <select className="form-input" value={editPatientModal.patient.gender} onChange={e => setEditPatientModal({ ...editPatientModal, patient: { ...editPatientModal.patient, gender: e.target.value } })} required>
                                            <option value="Male">Male</option>
                                            <option value="Female">Female</option>
                                            <option value="Other">Other</option>
                                        </select>
                                    </div>
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                    <button type="button" className="btn-secondary" onClick={() => setEditPatientModal({ show: false, patient: null })}>Cancel</button>
                                    <button type="submit" className="action-btn">Save Changes</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Edit Visit Modal */}
            {
                editVisitModal.show && (
                    <div className="modal-overlay">
                        <div className="card" style={{ maxWidth: '600px', width: '100%' }}>
                            <h2 style={{ marginBottom: '1.5rem' }}>Edit Clinical Encounter</h2>
                            <form onSubmit={handleUpdateVisit}>
                                <div className="grid-form" style={{ marginBottom: '1rem' }}>
                                    <div className="form-group">
                                        <label className="form-label">Diagnosis</label>
                                        <input className="form-input" value={editVisitModal.visit.diagnosis} onChange={e => setEditVisitModal({ ...editVisitModal, visit: { ...editVisitModal.visit, diagnosis: e.target.value } })} required />
                                    </div>
                                    <div className="form-group">
                                        <label className="form-label">Bill Amount (₹)</label>
                                        <input className="form-input" type="number" value={editVisitModal.visit.billAmount} onChange={e => setEditVisitModal({ ...editVisitModal, visit: { ...editVisitModal.visit, billAmount: e.target.value } })} />
                                    </div>
                                </div>
                                <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                                    <label className="form-label">Clinical Notes</label>
                                    <textarea className="form-input" rows="5" value={editVisitModal.visit.notes} onChange={e => setEditVisitModal({ ...editVisitModal, visit: { ...editVisitModal.visit, notes: e.target.value } })} required />
                                </div>
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                    <button type="button" className="btn-secondary" onClick={() => setEditVisitModal({ show: false, visit: null })}>Cancel</button>
                                    <button type="submit" className="action-btn">Update Entry</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Delete Confirmation Modal */}
            {
                deleteModal.show && (
                    <div className="modal-overlay">
                        <div className="card" style={{ maxWidth: '400px', width: '100%' }}>
                            <h3 style={{ color: 'var(--danger)', marginBottom: '0.5rem' }}>{deleteModal.title}</h3>
                            <p style={{ marginBottom: '1.5rem', color: 'var(--text-light)', lineHeight: 1.5 }}>{deleteModal.message}</p>
                            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                <button className="btn-secondary" onClick={() => setDeleteModal({ show: false, type: '', id: null })}>Cancel</button>
                                <button
                                    className="action-btn"
                                    style={{ background: 'var(--danger)' }}
                                    onClick={deleteModal.type === 'patient' ? handleDeletePatientConfirm : handleDeleteVisitConfirm}
                                >
                                    Confirm Delete
                                </button>
                            </div>
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default ClinicDashboard;
