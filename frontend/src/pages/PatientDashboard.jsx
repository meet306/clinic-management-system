import React, { useEffect, useState, useRef } from 'react';
import api from '../api/axios';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Plus, Calendar, Clock, FileText, Activity, LogOut, Building, Search, Filter, Send, MessageSquare, Star, User, Sparkles, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import PatientReports from '../components/PatientReports';
import './PatientDashboard.css';

const PatientDashboard = () => {
    const { user, login, logout } = useAuth();
    const navigate = useNavigate();
    const [stats, setStats] = useState({ upcomingAppointments: 0, pendingReports: 0 });
    const [appointments, setAppointments] = useState([]);
    const [medicalRecords, setMedicalRecords] = useState([]);
    const [clinics, setClinics] = useState([]);
    const [aiInsight, setAiInsight] = useState('');
    const [isGeneratingInsight, setIsGeneratingInsight] = useState(false);

    // Pagination & Search States
    const [apptParams, setApptParams] = useState({ page: 1, search: '', status: '', sortBy: 'date', order: 'desc', totalPages: 1 });
    const [recordParams, setRecordParams] = useState({ page: 1, search: '', totalPages: 1 });

    const [activeTab, setActiveTab] = useState('overview');
    const [showBookingModal, setShowBookingModal] = useState(false);
    const [cancelModal, setCancelModal] = useState({ show: false, appointmentId: null });

    // Booking Wizard State
    const [bookingStep, setBookingStep] = useState(1);
    const [selectedClinic, setSelectedClinic] = useState(null);
    const [selectedDate, setSelectedDate] = useState('');
    const [selectedSlot, setSelectedSlot] = useState('');
    const [appointmentType, setAppointmentType] = useState('in-person');
    const [reason, setReason] = useState('');


    // Booking Wizard - Clinic Search
    const [clinicSearchTerm, setClinicSearchTerm] = useState('');

    // AI Chat State
    const [chatQuestion, setChatQuestion] = useState('');
    const [chatHistory, setChatHistory] = useState([]); // Array of {question, answer} objects
    const [chatLoading, setChatLoading] = useState(false);
    const chatHistoryRef = useRef(null);

    // Auto-scroll to latest message
    useEffect(() => {
        if (chatHistoryRef.current) {
            chatHistoryRef.current.scrollTop = chatHistoryRef.current.scrollHeight;
        }
    }, [chatHistory, chatLoading]);

    const handleAskAI = async (e) => {
        e.preventDefault();
        if (!chatQuestion.trim()) return;

        const currentQuestion = chatQuestion;
        setChatQuestion(''); // Clear input immediately
        setChatLoading(true);

        try {
            const res = await api.post('/patient/ask-ai', { question: currentQuestion });
            // Add to chat history
            setChatHistory(prev => [...prev, {
                question: currentQuestion,
                answer: res.data.answer
            }]);
        } catch (err) {
            console.error(err);
            const errorMsg = err.response?.status === 429
                ? 'AI Busy (Daily limit reached). Please try again soon.'
                : 'Failed to get answer';
            toast.error(errorMsg);
            // Still add to history with error message
            setChatHistory(prev => [...prev, {
                question: currentQuestion,
                answer: errorMsg
            }]);
        } finally {
            setChatLoading(false);
        }
    };

    const filteredClinics = clinics.filter(c =>
        c.name.toLowerCase().includes(clinicSearchTerm.toLowerCase()) ||
        (c.address && c.address.toLowerCase().includes(clinicSearchTerm.toLowerCase()))
    );

    useEffect(() => {
        fetchClinics();
        // Removed fetchInsight from mount to save quota
    }, []);

    // Effect to refetch when params change (debouncing could be added for search)
    useEffect(() => {
        fetchAppointments();
    }, [apptParams.page, apptParams.status, apptParams.sortBy, apptParams.order]); // Don't put search here if you want manual trigger or debounce

    useEffect(() => {
        fetchRecords();
    }, [recordParams.page]);

    const fetchClinics = async () => {
        try {
            const res = await api.get('/appointments/clinics');
            setClinics(res.data);
        } catch (err) {
            console.error("Fetch Clinics Error:", err);
            toast.error('Failed to load clinics');
        }
    };

    const [availableSlots, setAvailableSlots] = useState([]);
    const [availableSlotsLoading, setAvailableSlotsLoading] = useState(false);

    useEffect(() => {
        if (selectedClinic && selectedDate) {
            fetchAvailableSlots();
        } else {
            setAvailableSlots([]);
        }
    }, [selectedClinic, selectedDate]);

    const fetchAvailableSlots = async () => {
        setAvailableSlotsLoading(true);
        try {
            const res = await api.get(`/appointments/slots?clinicId=${selectedClinic._id}&date=${selectedDate}`);
            setAvailableSlots(res.data);
        } catch (err) {
            toast.error('Failed to load slots');
        } finally {
            setAvailableSlotsLoading(false);
        }
    };

    const fetchAppointments = async () => {
        try {
            const { page, search, status, sortBy, order } = apptParams;
            const res = await api.get(`/appointments/my?page=${page}&search=${search}&status=${status}&sortBy=${sortBy}&order=${order}`);
            setAppointments(res.data.data);
            setApptParams(prev => ({ ...prev, totalPages: res.data.pagination.pages }));
        } catch (err) { console.error(err); }
    };

    const fetchRecords = async () => {
        try {
            const { page, search } = recordParams;
            const res = await api.get(`/patient/records?page=${page}&search=${search}`);
            setMedicalRecords(res.data.data);
            setRecordParams(prev => ({ ...prev, totalPages: res.data.pagination.pages }));
        } catch (err) { console.error(err); }
    };

    const handleApptSearch = (e) => {
        e.preventDefault();
        setApptParams(prev => ({ ...prev, page: 1 }));
        fetchAppointments();
    };

    const handleRecordSearch = (e) => {
        e.preventDefault();
        setRecordParams(prev => ({ ...prev, page: 1 }));
        fetchRecords();
    };

    const fetchInsight = async () => {
        setIsGeneratingInsight(true);
        try {
            const res = await api.get('/patient/insight');
            setAiInsight(res.data.insight);
        } catch (err) {
            console.error(err);
            const errorMsg = err.response?.status === 429
                ? "AI Busy (Daily limit reached). Please try again later."
                : "Failed to generate health insight";
            toast.error(errorMsg);
        } finally {
            setIsGeneratingInsight(false);
        }
    };

    const fetchData = async () => {
        // Wrapper for legacy calls if needed, but we use effects now
        // fetchInsight is now manual
        await Promise.all([fetchAppointments(), fetchRecords()]);
    };

    const handleDownloadInvoice = async (appointment) => {
        const loadToast = toast.loading('Generating Invoice PDF...');
        try {
            const res = await api.get(`/payments/invoice/${appointment._id}/download`, {
                responseType: 'blob'
            });

            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `invoice_${appointment.invoiceNumber || appointment._id}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success('Invoice Downloaded!', { id: loadToast });
        } catch (err) {
            console.error(err);
            toast.error('Failed to download invoice', { id: loadToast });
        }
    };

    const handleBooking = async () => {
        const loadToast = toast.loading('Booking Appointment...');
        try {
            const data = {
                clinicId: selectedClinic._id,
                date: selectedDate,
                timeslot: selectedSlot,
                type: appointmentType, // Include type
                reason: reason
            };

            // Step 1: Create Appointment
            const res = await api.post('/appointments/book', data);

            // Step 2: Skip Razorpay, Directly Confirm
            toast.success('Appointment Booked Successfully!', { id: loadToast });
            setShowBookingModal(false);

            // Step 3: Download PDF Invoice
            // We use the response from book (res.data.appointment)
            const createdAppt = res.data.appointment || res.data;
            if (createdAppt && createdAppt._id) {
                await handleDownloadInvoice(createdAppt);
            }

            resetBooking();
            fetchData();

        } catch (err) {
            toast.error(err.response?.data?.message || 'Booking Failed', { id: loadToast });
        }
    };

    const resetBooking = () => {
        setBookingStep(1);
        setSelectedClinic(null);
        setSelectedDate('');
        setSelectedSlot('');
        setReason('');
    };

    const initiateCancel = (id) => setCancelModal({ show: true, appointmentId: id });

    const handleCancelSubmit = async (reason) => {
        try {
            await api.put(`/appointments/${cancelModal.appointmentId}/cancel`, { cancellationReason: reason });
            toast.success('Appointment cancelled');
            setCancelModal({ show: false, appointmentId: null });
            fetchData();
        } catch (err) {
            toast.error('Cancellation failed');
        }
    };

    const handleVisitPayment = async (visitId, amount) => {
        const loadToast = toast.loading(`Processing payment of ₹${amount}...`);
        try {
            await api.post(`/patient/pay-visit/${visitId}`);
            toast.success('Payment Successful!', { id: loadToast });
            fetchData(); // Refresh to update status
        } catch (err) {
            toast.error(err.response?.data?.message || 'Payment Failed', { id: loadToast });
        }
    };



    const downloadPrescription = async (visit) => {
        const loadToast = toast.loading('Generating Prescription PDF...');
        try {
            const res = await api.get(`/patient/records/${visit._id}/download`, {
                responseType: 'blob'
            });

            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `prescription_${visit._id.slice(-6)}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast.success('Downloaded!', { id: loadToast });
        } catch (err) {
            console.error(err);
            toast.error('Download Failed', { id: loadToast });
        }
    };

    const getStatusBadge = (status, paymentStatus) => {
        if (status === 'cancelled') return 'status-cancelled';
        if (paymentStatus === 'paid') return 'status-active';
        return 'status-pending';
    };



    // ... (existing state)

    return (
        <div className="patient-container">
            {/* Sidebar Navigation */}
            <aside className="patient-sidebar">
                <div style={{ marginBottom: '2rem' }}>
                    <h2 style={{ color: 'var(--primary)', fontWeight: 800, fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Activity /> MediFlow
                    </h2>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                    <button
                        onClick={() => setActiveTab('overview')}
                        style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', background: activeTab === 'overview' ? 'var(--primary-light)' : 'transparent', color: activeTab === 'overview' ? 'var(--primary)' : 'var(--text-main)', border: 'none', fontWeight: 600, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                        <Activity size={18} /> Overview
                    </button>
                    <button
                        onClick={() => setActiveTab('appointments')}
                        style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', background: activeTab === 'appointments' ? 'var(--primary-light)' : 'transparent', color: activeTab === 'appointments' ? 'var(--primary)' : 'var(--text-main)', border: 'none', fontWeight: 600, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                        <Calendar size={18} /> Appointments
                    </button>
                    <button
                        onClick={() => setActiveTab('history')}
                        style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', background: activeTab === 'history' ? 'var(--primary-light)' : 'transparent', color: activeTab === 'history' ? 'var(--primary)' : 'var(--text-main)', border: 'none', fontWeight: 600, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                        <FileText size={18} /> Medical Records
                    </button>
                    <button
                        onClick={() => setActiveTab('reports')}
                        style={{ padding: '0.75rem', borderRadius: 'var(--radius-md)', background: activeTab === 'reports' ? 'var(--primary-light)' : 'transparent', color: activeTab === 'reports' ? 'var(--primary)' : 'var(--text-main)', border: 'none', fontWeight: 600, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                    >
                        <Activity size={18} /> Lab Reports
                    </button>
                </div>

                <div style={{ marginTop: 'auto', paddingTop: '1rem', borderTop: '1px solid var(--border)' }}>
                    <div className="user-profile" style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>
                            {user?.name?.[0] || 'P'}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>{user?.name}</span>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>Patient</span>
                        </div>
                    </div>
                    <button onClick={logout} style={{ width: '100%', padding: '0.75rem', borderRadius: 'var(--radius-md)', color: 'var(--danger)', border: 'none', fontWeight: 600, cursor: 'pointer', textAlign: 'left', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <LogOut size={18} /> Sign Out
                    </button>
                </div>
            </aside>

            {/* Main Content */}
            <main className="patient-main">
                <header className="patient-header">
                    <div className="welcome-section">
                        <h1>{activeTab === 'overview' ? `Hello, ${user?.name?.split(' ')[0]} 👋` :
                            activeTab === 'appointments' ? 'My Appointments' :
                                activeTab === 'reports' ? 'Lab Reports' : 'Medical History'}</h1>
                        <p>{activeTab === 'overview' ? 'Manage your health journey and upcoming visits.' :
                            activeTab === 'appointments' ? 'View and manage your scheduled visits.' :
                                activeTab === 'reports' ? 'View and download your medical test reports.' : 'Your simplified medical timeline.'}</p>
                    </div>

                    <button onClick={() => setShowBookingModal(true)} className="action-btn" style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--primary)', color: 'white', padding: '0.5rem 1rem', borderRadius: 'var(--radius-md)', border: 'none', cursor: 'pointer', fontWeight: 600 }}>
                        <Plus size={20} /> New Appointment
                    </button>

                    <nav className="tab-nav">
                        <button className={`tab-btn ${activeTab === 'appointments' ? 'active' : ''}`} onClick={() => setActiveTab('appointments')}>
                            <Calendar size={18} /> My Appointments
                        </button>
                        <button className={`tab-btn ${activeTab === 'records' ? 'active' : ''}`} onClick={() => setActiveTab('records')}>
                            <FileText size={18} /> Medical Reports
                        </button>
                        <button className="tab-btn" onClick={() => navigate('/chat')}>
                            <MessageSquare size={18} /> Messages
                        </button>
                        <button className={`tab-btn ${activeTab === 'profile' ? 'active' : ''}`} onClick={() => setActiveTab('profile')}>
                            <User size={18} /> My Profile
                        </button>
                    </nav>
                </header>

                {activeTab === 'overview' && (
                    <>
                        <section className="ai-assistant-section">
                            {/* AI Health Assistant */}
                            <div className="card ai-card">
                                <h3 style={{ color: '#1e40af', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                    <span style={{ fontSize: '1.2rem' }}>✨</span> AI Health Assistant
                                </h3>
                                <div style={{ fontSize: '0.9rem', lineHeight: 1.6, color: '#1e3a8a', whiteSpace: 'pre-line', marginBottom: '1.2rem' }}>
                                    {aiInsight ? aiInsight : (
                                        <div style={{ color: '#64748b', fontStyle: 'italic' }}>
                                            Click the button below to analyze your medical records and generate a personalized health summary.
                                        </div>
                                    )}
                                </div>
                                <div style={{ display: 'flex', gap: '1rem', marginBottom: '1.5rem' }}>
                                    <button
                                        onClick={fetchInsight}
                                        disabled={isGeneratingInsight}
                                        className="btn-primary"
                                        style={{ background: isGeneratingInsight ? '#94a3b8' : 'linear-gradient(135deg, #0ea5e9, #3b82f6)', border: 'none' }}
                                    >
                                        {isGeneratingInsight ? 'Analyzing...' : 'Generate New Insight'}
                                        {!isGeneratingInsight && <Sparkles size={18} style={{ marginLeft: '8px' }} />}
                                    </button>

                                    <button
                                        onClick={() => navigate('/chat')}
                                        className="btn-primary"
                                        style={{ background: '#8b5cf6', border: 'none', display: 'flex', alignItems: 'center', gap: '8px' }}
                                    >
                                        <MessageSquare size={18} /> Chat with Clinics
                                    </button>
                                </div>

                                {isGeneratingInsight && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#2563eb', fontWeight: 600, marginBottom: '1.5rem' }}>
                                        <div className="spinner-small"></div> AI is analyzing your records...
                                    </div>
                                )}

                                {/* AI Chat Interface */}
                                {/* AI Chat Interface */}
                                <div className="chat-interface">
                                    <div className="chat-header">
                                        <MessageSquare size={18} />
                                        <span>Ask a follow-up question</span>
                                    </div>

                                    <div className="chat-history" ref={chatHistoryRef}>
                                        {chatHistory.map((msg, index) => (
                                            <React.Fragment key={index}>
                                                <div className="chat-bubble user">
                                                    <strong>You</strong>
                                                    {msg.question}
                                                </div>
                                                <div className="chat-bubble ai">
                                                    <strong>AI Assistant</strong>
                                                    {msg.answer}
                                                </div>
                                            </React.Fragment>
                                        ))}

                                        {/* Loading State Bubble */}
                                        {chatLoading && (
                                            <div className="chat-bubble ai">
                                                <div className="spinner-small"></div>
                                            </div>
                                        )}
                                    </div>

                                    <form onSubmit={handleAskAI} className="chat-input-form">
                                        <input
                                            className="chat-input"
                                            type="text"
                                            placeholder="Type your health question..."
                                            value={chatQuestion}
                                            onChange={e => setChatQuestion(e.target.value)}
                                            disabled={chatLoading}
                                        />
                                        <button
                                            type="submit"
                                            className="chat-submit-btn"
                                            disabled={chatLoading || !chatQuestion.trim()}
                                        >
                                            {chatLoading ? <RefreshCw className="animate-spin" size={18} /> : <Send size={18} />}
                                        </button>
                                    </form>
                                </div>
                            </div>
                        </section>

                        <section className="health-overview">
                            {/* ... Overview Cards ... */}
                            <div className="overview-card">
                                <div className="overview-icon" style={{ background: '#e0e7ff', color: '#4f46e5' }}><Calendar /></div>
                                <div className="overview-content">
                                    <h3>Appointments</h3>
                                    <p>{appointments.filter(a => a.status === 'confirmed').length}</p>
                                </div>
                            </div>
                            <div className="overview-card">
                                <div className="overview-icon" style={{ background: '#dcfce7', color: '#10b981' }}><Activity /></div>
                                <div className="overview-content">
                                    <h3>Consultations</h3>
                                    <p>{medicalRecords.length}</p>
                                </div>
                            </div>
                            <div className="overview-card">
                                <div className="overview-icon" style={{ background: '#fee2e2', color: '#ef4444' }}><FileText /></div>
                                <div className="overview-content">
                                    <h3>Pending Reports</h3>
                                    <p>0</p>
                                </div>
                            </div>
                        </section>

                        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1.5fr)', gap: '2rem' }}>
                            <div className="card">
                                <h3 style={{ marginBottom: '1.5rem' }}>Recent Activity</h3>
                                {/* Simple List for Overview */}
                                {appointments.slice(0, 3).map(appt => (
                                    <div key={appt._id} className="appt-item" style={{ marginBottom: '1rem' }}>
                                        <div style={{ display: 'flex', alignItems: 'center' }}>
                                            <div className="appt-date" style={{ minWidth: '60px', padding: '0.5rem' }}>
                                                <span className="date-day" style={{ fontSize: '1.2rem' }}>{new Date(appt.date).getDate()}</span>
                                                <span className="date-month" style={{ fontSize: '0.8rem' }}>{new Date(appt.date).toLocaleDateString('default', { month: 'short' })}</span>
                                            </div>
                                            <div className="appt-details" style={{ marginLeft: '1rem' }}>
                                                <div className="clinic-name" style={{ fontSize: '1rem' }}>{appt.clinic?.name || 'Clinic'}</div>
                                                <div className="doctor-name" style={{ fontSize: '0.85rem' }}>{appt.timeslot} • {appt.reason}</div>
                                            </div>
                                        </div>
                                        <span className={`status-badge ${getStatusBadge(appt.status, appt.paymentStatus)}`}>
                                            {appt.status === 'cancelled' ? 'CANCELLED' : (appt.paymentStatus === 'paid' ? 'CONFIRMED' : 'PENDING')}
                                        </span>
                                        {/* Join Video Call Button */}
                                        {appt.status !== 'cancelled' && (
                                            <button
                                                onClick={() => navigate(`/video-call/${appt._id}`)}
                                                style={{
                                                    marginLeft: '1rem',
                                                    padding: '0.4rem 0.8rem',
                                                    border: 'none',
                                                    background: '#ede9fe',
                                                    color: '#7c3aed',
                                                    borderRadius: '6px',
                                                    cursor: 'pointer',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: '0.4rem',
                                                    fontWeight: 600
                                                }}
                                            >
                                                <Video size={16} /> Join
                                            </button>
                                        )}
                                    </div>
                                ))}
                                {appointments.length === 0 && <p className="text-light">No recent activity.</p>}
                            </div>

                            {/* ... Maybe a small quick action or ad ... */}
                            <div className="card" style={{ background: 'var(--primary)', color: 'white' }}>
                                <h3 style={{ color: 'white', marginBottom: '1rem' }}>Need Help?</h3>
                                <p style={{ opacity: 0.9, lineHeight: 1.6, marginBottom: '2rem' }}>
                                    Find a top-rated clinic near you and book an appointment instantly.
                                </p>
                                <button onClick={() => setShowBookingModal(true)} style={{ background: 'white', color: 'var(--primary)', border: 'none', padding: '0.75rem 1.5rem', borderRadius: 'var(--radius-md)', fontWeight: 600, cursor: 'pointer', width: '100%' }}>Book Now</button>
                            </div>
                        </div>
                    </>
                )}


                {
                    activeTab === 'appointments' && (
                        <div className="dashboard-card fade-in">
                            <div className="action-bar">
                                <h2 style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: 'var(--primary)', margin: 0 }}>
                                    <Calendar /> My Appointments
                                </h2>

                                <form onSubmit={handleApptSearch} className="action-filters">
                                    {/* Sort By */}
                                    <select
                                        className="form-select"
                                        value={`${apptParams.sortBy}-${apptParams.order}`}
                                        onChange={e => {
                                            const [sortBy, order] = e.target.value.split('-');
                                            setApptParams(prev => ({ ...prev, sortBy, order, page: 1 }));
                                        }}
                                    >
                                        <option value="date-desc">Newest First</option>
                                        <option value="date-asc">Oldest First</option>
                                        <option value="status-asc">Status</option>
                                    </select>

                                    {/* Status Filter */}
                                    <select
                                        className="form-select"
                                        value={apptParams.status}
                                        onChange={e => setApptParams({ ...apptParams, status: e.target.value, page: 1 })}
                                    >
                                        <option value="">All Status</option>
                                        <option value="confirmed">Confirmed</option>
                                        <option value="cancelled">Cancelled</option>
                                    </select>

                                    {/* Search Input */}
                                    <div className="search-group">
                                        <input
                                            className="search-input"
                                            placeholder="Search reason..."
                                            value={apptParams.search}
                                            onChange={e => setApptParams(prev => ({ ...prev, search: e.target.value }))}
                                        />
                                        <button
                                            type="submit"
                                            className="search-btn"
                                        >
                                            Search
                                        </button>
                                    </div>
                                </form>
                            </div>

                            {appointments.length === 0 ? (
                                <div className="empty-state">
                                    <Calendar size={64} strokeWidth={1} style={{ color: 'var(--text-light)', opacity: 0.4, marginBottom: '1rem' }} />
                                    <h3>No Appointments Found</h3>
                                    <p>You haven't booked any appointments yet, or no appointments match your filters.</p>
                                    <button className="btn-primary" onClick={() => setShowBookingModal(true)}>Book New Appointment</button>
                                </div>
                            ) : (
                                <>
                                    <div className="appointments-grid">
                                        {appointments.map(appt => (
                                            <div key={appt._id} className="appointment-card">
                                                <div className="appt-header">
                                                    <span className="appt-date">
                                                        {new Date(appt.date).toLocaleDateString()}
                                                    </span>
                                                    <span className={`status-badge ${appt.status}`}>
                                                        {appt.status}
                                                    </span>
                                                </div>
                                                <div className="appt-body">
                                                    <h3>{appt.clinic?.name || 'Unknown Clinic'}</h3>
                                                    <p className="appt-time"><Clock size={14} /> {appt.timeslot}</p>
                                                    {appt.reason && <p className="appt-reason">"{appt.reason}"</p>}
                                                    <div className="appt-address">
                                                        <Building size={14} /> {appt.clinic?.address || 'Start a new booking to see address'}
                                                    </div>

                                                    {/* Cancellation Reason Display */}
                                                    {appt.status === 'cancelled' && (
                                                        <div style={{ marginTop: '0.8rem', padding: '0.5rem', background: '#fef2f2', borderRadius: '4px', border: '1px solid #fee2e2' }}>
                                                            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--danger)', fontWeight: 600 }}>
                                                                {appt.cancelledBy === 'clinic' ? `Rejected by ${appt.clinic?.name || 'Clinic'}` : 'Cancelled by You'}
                                                            </p>
                                                            {appt.cancellationReason && (
                                                                <p style={{ margin: '0.3rem 0 0', fontSize: '0.8rem', color: 'var(--text-light)' }}>
                                                                    Reason: {appt.cancellationReason}
                                                                </p>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="appt-footer">
                                                    {appt.status !== 'cancelled' && (
                                                        <button
                                                            className="btn-danger-outline"
                                                            onClick={() => initiateCancel(appt._id)}
                                                        >
                                                            Cancel
                                                        </button>
                                                    )}
                                                    {appt.paymentStatus === 'paid' && (
                                                        <button
                                                            className="btn-secondary-outline"
                                                            onClick={() => handleDownloadInvoice(appt)}
                                                            title="Download Invoice"
                                                        >
                                                            <FileText size={16} /> Invoice
                                                        </button>
                                                    )}

                                                    {appt.status === 'confirmed' && (
                                                        <button
                                                            onClick={() => navigate(`/video-call/${appt._id}`)}
                                                            className="action-btn"
                                                            style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'var(--primary)', color: 'white', border: 'none', padding: '0.4rem 0.8rem', borderRadius: '4px', cursor: 'pointer', fontWeight: 600 }}
                                                        >
                                                            <Video size={16} /> Join Call
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                    {/* Pagination Controls */}
                                    <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '2rem' }}>
                                        <button
                                            className="btn-secondary"
                                            disabled={apptParams.page <= 1}
                                            onClick={() => setApptParams(p => ({ ...p, page: p.page - 1 }))}
                                        >
                                            Previous
                                        </button>
                                        <span style={{ alignSelf: 'center' }}>Page {apptParams.page} of {apptParams.totalPages}</span>
                                        <button
                                            className="btn-secondary"
                                            disabled={apptParams.page >= apptParams.totalPages}
                                            onClick={() => setApptParams(p => ({ ...p, page: p.page + 1 }))}
                                        >
                                            Next
                                        </button>
                                    </div>
                                </>
                            )}
                        </div>
                    )
                }

                {
                    activeTab === 'history' && (
                        <div className="history-timeline">
                            {medicalRecords.length === 0 && <p style={{ color: 'var(--text-light)', fontStyle: 'italic' }}>No medical history records found.</p>}
                            {medicalRecords.map(visit => (
                                <div key={visit._id} className="history-card" style={{ borderLeft: visit.paymentStatus === 'unpaid' ? '4px solid #f59e0b' : '4px solid #10b981' }}>
                                    <div className="history-header">
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                            <span style={{ fontWeight: 700 }}>{visit.diagnosis}</span>
                                            {visit.paymentStatus === 'unpaid' && visit.billAmount > 0 && <span className="status-chip status-pending">Payment Pending</span>}
                                            {visit.paymentStatus === 'paid' && <span className="status-chip status-paid">Paid</span>}
                                        </div>
                                        <span style={{ color: 'var(--text-light)', fontSize: '0.9rem' }}>{new Date(visit.date).toLocaleDateString()}</span>
                                    </div>
                                    <p style={{ lineHeight: 1.6, color: 'var(--text-main)' }}>{visit.notes}</p>

                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                                        <div>
                                            {visit.prescriptions?.[0]?.medicines.length > 0 && (
                                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                                                    {visit.prescriptions[0].medicines.map((m, i) => (
                                                        <span key={i} style={{ fontSize: '0.8rem', background: '#e0e7ff', color: 'var(--primary)', padding: '0.25rem 0.5rem', borderRadius: '4px' }}>
                                                            {m.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>

                                        {visit.paymentStatus === 'unpaid' && visit.billAmount > 0 && (
                                            <button
                                                onClick={() => handleVisitPayment(visit._id, visit.billAmount)}
                                                style={{ background: '#10b981', color: 'white', border: 'none', padding: '0.4rem 0.8rem', borderRadius: '4px', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}
                                            >
                                                Pay ₹{visit.billAmount}
                                            </button>
                                        )}

                                        <button
                                            onClick={() => downloadPrescription(visit)}
                                            style={{ padding: '0.4rem 0.8rem', border: '1px solid var(--border)', borderRadius: '4px', background: 'white', color: 'var(--primary)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}
                                        >
                                            <FileText size={14} /> Download Rx
                                        </button>

                                        <button
                                            onClick={() => navigate(`/patient/clinic/${visit.clinic._id}`)}
                                            style={{ padding: '0.4rem 0.8rem', border: '1px solid var(--primary)', borderRadius: '4px', background: 'var(--primary-light)', color: 'var(--primary)', fontWeight: 600, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem' }}
                                        >
                                            <Star size={14} fill="var(--primary)" /> Rate Clinic
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )
                }

                {
                    activeTab === 'reports' && <PatientReports />
                }
            </main >

            {/* Cancel Modal */}
            {
                cancelModal.show && (
                    <div className="modal-overlay">
                        <div className="card" style={{ width: '400px' }}>
                            <h3 style={{ color: 'var(--danger)', marginBottom: '1rem' }}>cancel Appointment?</h3>
                            <p style={{ marginBottom: '1rem', color: 'var(--text-light)' }}>Are you sure you want to cancel? Refunds are processed automatically.</p>
                            <form onSubmit={(e) => { e.preventDefault(); handleCancelSubmit(e.target.reason.value); }}>
                                <textarea name="reason" className="form-input" style={{ marginBottom: '1rem', minHeight: '80px' }} placeholder="Reason for cancellation (Optional)" />
                                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                    <button type="button" className="btn-secondary" onClick={() => setCancelModal({ show: false, appointmentId: null })}>Back</button>
                                    <button type="submit" className="action-btn" style={{ background: 'var(--danger)' }}>Confirm Cancel</button>
                                </div>
                            </form>
                        </div>
                    </div>
                )
            }

            {/* Booking Modal */}
            {
                showBookingModal && (
                    <div className="modal-overlay">
                        <div className="card" style={{ width: '600px', maxHeight: '90vh', overflowY: 'auto' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem' }}>
                                <h2 style={{ fontSize: '1.5rem' }}>Book Appointment</h2>
                                <button onClick={() => { setShowBookingModal(false); resetBooking(); }} style={{ background: 'none', border: 'none', fontSize: '1.5rem', color: 'var(--text-light)', padding: 0 }}>&times;</button>
                            </div>

                            {bookingStep === 1 && (
                                <>
                                    <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>Select a Clinic</h3>

                                    {/* Appointment Type Selection */}
                                    <div style={{ marginBottom: '1.5rem', display: 'flex', gap: '1rem' }}>
                                        <button
                                            type="button"
                                            className={`flex-1 p-3 border rounded-lg flex items-center justify-center gap-2 transition-all ${appointmentType === 'in-person' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-200 hover:bg-gray-50'}`}
                                            onClick={() => setAppointmentType('in-person')}
                                        >
                                            <Building size={20} />
                                            <div className="text-left">
                                                <div className="font-semibold">In-Person</div>
                                                <div className="text-xs opacity-75">Visit Clinic</div>
                                            </div>
                                        </button>
                                        <button
                                            type="button"
                                            className={`flex-1 p-3 border rounded-lg flex items-center justify-center gap-2 transition-all ${appointmentType === 'video' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-gray-200 hover:bg-gray-50'}`}
                                            onClick={() => setAppointmentType('video')}
                                        >
                                            <Activity size={20} />
                                            <div className="text-left">
                                                <div className="font-semibold">Video Consult</div>
                                                <div className="text-xs opacity-75">Online Call</div>
                                            </div>
                                        </button>
                                    </div>

                                    {/* Clinic Search Bar */}
                                    <div style={{ position: 'relative', marginBottom: '1rem' }}>
                                        <input
                                            type="text"
                                            placeholder="Search by name, city, or address..."
                                            value={clinicSearchTerm}
                                            onChange={(e) => setClinicSearchTerm(e.target.value)}
                                            style={{
                                                width: '100%',
                                                padding: '0.6rem 0.6rem 0.6rem 2.2rem',
                                                borderRadius: 'var(--radius-md)',
                                                border: '1px solid var(--border)',
                                                fontSize: '0.9rem'
                                            }}
                                        />
                                        <Search size={16} style={{ position: 'absolute', left: '0.7rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-light)' }} />
                                    </div>

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', maxHeight: '300px', overflowY: 'auto' }}>
                                        {filteredClinics.length > 0 ? filteredClinics.map(c => (
                                            <div key={c._id} className={`clinic-search-item ${selectedClinic?._id === c._id ? 'selected' : ''}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '1rem', borderRadius: ' var(--radius-md)', border: '1px solid var(--border)', cursor: 'pointer', transition: 'all 0.2s', marginBottom: '0.5rem', background: selectedClinic?._id === c._id ? 'var(--primary-light)' : 'white' }} onClick={() => setSelectedClinic(c)}>
                                                <div>
                                                    <div style={{ fontWeight: 600 }}>{c.name}</div>
                                                    <div style={{ fontSize: '0.9rem', color: 'var(--text-light)' }}>{c.address} • ₹{c.consultationFee}</div>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.25rem', color: '#fbbf24' }}>
                                                        <Star size={14} fill="#fbbf24" /> {c.rating || 'No ratings'}
                                                    </div>
                                                </div>
                                                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); setSelectedClinic(c); setBookingStep(2); }}
                                                        className="action-btn"
                                                        style={{ flex: 1, padding: '0.4rem' }}
                                                    >
                                                        Book
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); window.open(`/video-call/instant-${c._id}`, '_blank'); }}
                                                        className="action-btn"
                                                        style={{ flex: 1, padding: '0.4rem', background: '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.3rem' }}
                                                        title="Join Instant Video Room"
                                                    >
                                                        <Activity size={16} /> Instant Call
                                                    </button>
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); navigate(`/patient/clinic/${c._id}`); }}
                                                        className="btn-secondary-outline"
                                                        style={{ padding: '0.4rem 0.8rem' }}
                                                    >
                                                        Profile
                                                    </button>
                                                </div>
                                            </div>
                                        )) : (
                                            <p style={{ textAlign: 'center', color: 'var(--text-light)', padding: '1rem' }}>No clinics found matching "{clinicSearchTerm}".</p>
                                        )}
                                    </div>
                                    <div style={{ textAlign: 'right', marginTop: '2rem' }}>
                                        <button onClick={() => setBookingStep(2)} disabled={!selectedClinic} className="action-btn">Next Step →</button>
                                    </div>
                                </>
                            )}

                            {bookingStep === 2 && (
                                <>
                                    <h3 style={{ fontSize: '1.1rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                        <Building size={18} /> {selectedClinic.name}
                                    </h3>

                                    <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                                        <label className="form-label">Preferred Date</label>
                                        <input type="date" className="form-input" value={selectedDate} min={new Date().toISOString().split('T')[0]} onChange={e => setSelectedDate(e.target.value)} />
                                    </div>

                                    <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                                        <label className="form-label">Available Slots</label>
                                        <div className="booking-grid">
                                            {availableSlotsLoading ? (
                                                <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-light)' }}>Loading slots...</p>
                                            ) : availableSlots.length > 0 ? (
                                                availableSlots.map(slotObj => (
                                                    <button
                                                        key={slotObj.time}
                                                        onClick={() => slotObj.available && setSelectedSlot(slotObj.time)}
                                                        className={`slot-btn ${selectedSlot === slotObj.time ? 'selected' : ''} ${!slotObj.available ? 'disabled' : ''}`}
                                                        disabled={!slotObj.available}
                                                        style={!slotObj.available ? { opacity: 0.5, cursor: 'not-allowed', background: '#f3f4f6', color: '#9ca3af' } : {}}
                                                    >
                                                        {slotObj.time}
                                                    </button>
                                                ))
                                            ) : (
                                                <p style={{ gridColumn: '1 / -1', textAlign: 'center', color: 'var(--text-light)' }}>Please select a date to view slots.</p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="form-group">
                                        <label className="form-label">Reason for Visit</label>
                                        <input className="form-input" placeholder="e.g. Fever, Consultation" value={reason} onChange={e => setReason(e.target.value)} />
                                    </div>

                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '2rem' }}>
                                        <button onClick={() => setBookingStep(1)} className="btn-secondary">← Back</button>
                                        <button onClick={handleBooking} disabled={!selectedDate || !selectedSlot} className="action-btn">Book & Pay ₹{selectedClinic.consultationFee}</button>
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                )
            }
        </div >
    );
};

export default PatientDashboard;
