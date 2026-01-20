import { useEffect, useState } from 'react';
import api from '../api/axios';
import { Shield, Plus, Building2, BarChart3, LogOut, MoreVertical, TrendingUp, Users, Calendar, Star, CheckCircle, Download, RefreshCw, Activity, Search } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend, BarChart, Bar } from 'recharts';
import { useAuth } from '../auth/AuthContext';
import './AdminDashboard.css';
import toast from 'react-hot-toast';

const AdminDashboard = () => {
    const { logout, user } = useAuth();
    const [clinics, setClinics] = useState([]);
    const [clinicParams, setClinicParams] = useState({ page: 1, search: '', specialization: '', totalPages: 1 });
    const [history, setHistory] = useState([]);
    const [historyParams, setHistoryParams] = useState({ search: '', sortBy: 'createdAt' });
    const [stats, setStats] = useState({
        totalClinics: 0,
        totalPatients: 0,
        totalAppointments: 0,
        totalRevenue: 0,
        appointmentTrend: [],
        appointmentStatus: { confirmed: 0, cancelled: 0, pending: 0 }
    });
    const [activeTab, setActiveTab] = useState('overview'); // 'overview', 'clinics'
    const [showModal, setShowModal] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [isSeeding, setIsSeeding] = useState(false);
    const [newClinic, setNewClinic] = useState({
        name: '', email: '', password: '', address: '', phone: '', consultationFee: 500,
        specialization: 'General Medicine', rating: 0, isVerified: false
    });

    useEffect(() => {
        fetchStats();
        fetchClinics();
        fetchHistory();
    }, []);

    useEffect(() => {
        fetchClinics();
    }, [clinicParams.page, clinicParams.search, clinicParams.specialization]);

    useEffect(() => {
        fetchHistory();
    }, [historyParams.sortBy]);

    const fetchStats = async () => {
        try {
            const res = await api.get('/admin/stats');
            setStats(res.data);
        } catch (err) { console.error(err); }
    };

    const fetchClinics = async () => {
        try {
            const { page, search, specialization } = clinicParams;
            const res = await api.get(`/admin/clinics?page=${page}&search=${search}&specialization=${specialization}`);
            setClinics(res.data.data);
            setClinicParams(prev => ({ ...prev, totalPages: res.data.pagination.pages }));
        } catch (err) { console.error(err); }
    };

    const fetchHistory = async () => {
        try {
            const { search, sortBy } = historyParams;
            const res = await api.get(`/admin/clinics/history?search=${search}&sortBy=${sortBy}`);
            setHistory(res.data);
        } catch (err) { console.error(err); }
    };

    const handleHistorySearch = (e) => {
        e.preventDefault();
        fetchHistory();
    };

    const handleHistorySort = (key) => {
        setHistoryParams(prev => ({ ...prev, sortBy: key }));
    };

    const handleClinicSearch = (e) => {
        e.preventDefault();
        setClinicParams(p => ({ ...p, page: 1 }));
        fetchClinics();
    };

    const fetchData = async () => {
        // Redundant with individual fetchers, keeping for backwards compat if needed but simplified
        await Promise.all([fetchStats(), fetchClinics()]);
    };

    const handleCreateClinic = async (e) => {
        e.preventDefault();
        const loadToast = toast.loading(isEditing ? 'Updating clinic...' : 'Creating clinic...');
        try {
            if (isEditing) {
                await api.put(`/admin/clinics/${editingId}`, newClinic);
                toast.success('Clinic updated successfully', { id: loadToast });
            } else {
                await api.post('/admin/clinics', newClinic);
                toast.success('Clinic created successfully', { id: loadToast });
            }

            setNewClinic({ name: '', email: '', password: '', address: '', phone: '', consultationFee: 500 });
            setShowModal(false);
            setIsEditing(false);
            setEditingId(null);
            fetchData();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Operation failed', { id: loadToast });
        }
    };

    const handleDeleteClinic = async (id) => {
        if (!window.confirm('Are you sure you want to delete this clinic? This action cannot be undone.')) return;

        const loadToast = toast.loading('Deleting clinic...');
        try {
            await api.delete(`/admin/clinics/${id}`);
            toast.success('Clinic deleted', { id: loadToast });
            fetchData();
        } catch (err) {
            toast.error('Delete failed', { id: loadToast });
        }
    };

    const initiateEdit = (clinic) => {
        setNewClinic({
            name: clinic.name,
            email: clinic.email,
            password: '', // Password not editable directly here usually, but keeping structure
            address: clinic.address,
            phone: clinic.phone || '',
            consultationFee: clinic.consultationFee || 500,
            specialization: clinic.specialization || 'General Medicine',
            rating: clinic.rating || 0,
            isVerified: clinic.isVerified || false
        });
        setEditingId(clinic._id);
        setIsEditing(true);
        setShowModal(true);
    };

    const handleSeedClinic = async () => {
        const loadToast = toast.loading('Generating random clinic...');
        setIsSeeding(true);
        try {
            await api.post('/admin/clinics/seed');
            toast.success('Random clinic generated!', { id: loadToast });
            fetchData();
        } catch (err) {
            toast.error('Failed to generate clinic', { id: loadToast });
        } finally {
            setIsSeeding(false);
        }
    };

    const exportToCSV = () => {
        const headers = ['Name', 'Email', 'Specialization', 'Rating', 'Verified', 'Fee'];
        const rows = clinics.map(c => [
            c.name, c.email, c.specialization, c.rating, c.isVerified ? 'Yes' : 'No', `₹${c.consultationFee}`
        ]);

        const csvContent = "data:text/csv;charset=utf-8,"
            + headers.join(",") + "\n"
            + rows.map(e => e.join(",")).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "clinics_list.csv");
        document.body.appendChild(link);
        link.click();
        toast.success('CSV Exported!');
    };

    const exportHistoryToCSV = () => {
        const headers = ['Name', 'Email', 'Specialization', 'Status', 'Joined', 'Deleted', 'Patients', 'Appointments', 'Revenue'];
        const rows = history.map(c => [
            c.name,
            c.email,
            c.specialization,
            c.isDeleted ? 'Deleted' : 'Active',
            new Date(c.createdAt).toLocaleDateString(),
            c.isDeleted ? new Date(c.deletedAt).toLocaleDateString() : 'N/A',
            c.totalPatients,
            c.totalAppointments,
            `₹${c.totalRevenue}`
        ]);

        const csvContent = "data:text/csv;charset=utf-8,"
            + headers.join(",") + "\n"
            + rows.map(e => e.join(",")).join("\n");

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "system_history.csv");
        document.body.appendChild(link);
        link.click();
        toast.success('History Exported!');
    };

    const renderRating = (rating) => {
        return (
            <div style={{ display: 'flex', color: '#fbbf24' }}>
                {[...Array(5)].map((_, i) => (
                    <Star key={i} size={14} fill={i < Math.floor(rating) ? "#fbbf24" : "none"} />
                ))}
                <span style={{ marginLeft: '4px', fontSize: '0.8rem', color: 'var(--text-light)' }}>{rating?.toFixed(1) || 0}</span>
            </div>
        );
    };

    return (
        <div className="admin-container">
            {/* Sidebar Navigation */}
            <aside className="admin-sidebar">
                <div className="sidebar-header">
                    <Shield size={28} className="text-primary" style={{ color: 'var(--primary)' }} />
                    <span className="brand-text">AdminPanel</span>
                </div>

                <nav className="nav-links">
                    <button
                        className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
                        onClick={() => setActiveTab('overview')}
                    >
                        <BarChart3 size={20} /> Overview
                    </button>
                    <button
                        className={`nav-item ${activeTab === 'clinics' ? 'active' : ''}`}
                        onClick={() => setActiveTab('clinics')}
                    >
                        <Building2 size={20} /> Clinics
                    </button>
                    <button
                        className={`nav-item ${activeTab === 'history' ? 'active' : ''}`}
                        onClick={() => setActiveTab('history')}
                    >
                        <Activity size={20} /> History
                    </button>
                </nav>

                <div className="sidebar-footer">
                    <div className="user-profile" style={{ marginBottom: '1rem' }}>
                        <div className="avatar">A</div>
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontWeight: 600, fontSize: '0.9rem' }}>Administrator</span>
                            <span style={{ fontSize: '0.8rem', color: 'var(--text-light)' }}>System Root</span>
                        </div>
                    </div>
                    <button onClick={logout} className="nav-item" style={{ color: 'var(--danger)' }}>
                        <LogOut size={20} /> Sign Out
                    </button>
                </div>
            </aside>

            {/* Main Content Area */}
            <main className="admin-main">
                {activeTab === 'overview' && (
                    <>
                        <div className="page-header">
                            <div>
                                <h1 className="page-title">System Overview</h1>
                                <p style={{ color: 'var(--text-light)', marginTop: '0.5rem' }}>Welcome back, here's what's happening today.</p>
                            </div>
                        </div>

                        <div className="stats-grid">
                            <div className="stat-card">
                                <div className="stat-info">
                                    <h3>Total Revenue</h3>
                                    <p className="stat-value">₹{stats.totalRevenue?.toLocaleString() || 0}</p>
                                </div>
                                <div className="stat-icon" style={{ background: '#ecfdf5', color: '#10b981' }}><TrendingUp size={24} /></div>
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
                                    <h3>Total Appts</h3>
                                    <p className="stat-value">{stats.totalAppointments}</p>
                                </div>
                                <div className="stat-icon"><Calendar size={24} /></div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-info">
                                    <h3>Active Clinics</h3>
                                    <p className="stat-value">{stats.totalClinics}</p>
                                </div>
                                <div className="stat-icon"><Building2 size={24} /></div>
                            </div>
                        </div>

                        {/* ANALYTICS GRAPHS SECTION */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '2rem', marginTop: '2rem', marginBottom: '2rem' }}>

                            {/* Appointment Trend Chart */}
                            <div className="card" style={{ minHeight: '400px' }}>
                                <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <BarChart3 size={20} /> System Growth (7 Days)
                                </h3>
                                <ResponsiveContainer width="100%" height={300}>
                                    <AreaChart data={stats.appointmentTrend || []}>
                                        <defs>
                                            <linearGradient id="colorAppt" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.8} />
                                                <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <XAxis dataKey="_id" tick={{ fontSize: 12 }} />
                                        <YAxis />
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <Tooltip labelStyle={{ color: 'black' }} />
                                        <Area type="monotone" dataKey="count" name="Appointments" stroke="#4f46e5" fillOpacity={1} fill="url(#colorAppt)" />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Appointment Status Pie Chart */}
                            <div className="card" style={{ minHeight: '400px' }}>
                                <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <Shield size={20} /> Booking Status
                                </h3>
                                <div style={{ height: '280px', display: 'flex', justifyContent: 'center' }}>
                                    <ResponsiveContainer width="100%" height="100%">
                                        <PieChart>
                                            <Pie
                                                data={[
                                                    { name: 'Confirmed', value: stats.appointmentStatus?.confirmed || 0 },
                                                    { name: 'Cancelled', value: stats.appointmentStatus?.cancelled || 0 },
                                                    { name: 'Pending', value: stats.appointmentStatus?.pending || 0 }
                                                ]}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={60}
                                                outerRadius={80}
                                                paddingAngle={5}
                                                dataKey="value"
                                            >
                                                <Cell fill="#10b981" />   {/* Confirmed - Green */}
                                                <Cell fill="#ef4444" />   {/* Cancelled - Red */}
                                                <Cell fill="#fca5a5" />   {/* Pending - Yellow/Orange */}
                                            </Pie>
                                            <Tooltip />
                                            <Legend verticalAlign="bottom" height={36} />
                                        </PieChart>
                                    </ResponsiveContainer>
                                </div>
                                <div style={{ textAlign: 'center', fontSize: '0.9rem', color: 'var(--text-light)' }}>
                                    Total Cancelled: <span style={{ fontWeight: 'bold', color: '#ef4444' }}>{stats.appointmentStatus?.cancelled || 0}</span>
                                </div>
                            </div>
                        </div>

                        {/* RECENT ACTIVITY & SYSTEM PULSE */}
                        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1.2fr', gap: '2rem', marginTop: '1rem' }}>
                            <div className="card">
                                <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <Activity size={20} className="text-primary" /> Recent System Activity
                                </h3>
                                <div className="activity-list">
                                    {(stats.recentActivity || []).length > 0 ? (
                                        stats.recentActivity.map((act, i) => (
                                            <div key={i} className="activity-item" style={{ padding: '0.8rem 0', borderBottom: i < (stats.recentActivity?.length - 1) ? '1px solid #f3f4f6' : 'none', display: 'flex', gap: '1rem' }}>
                                                <div className="activity-dot" style={{ width: '8px', height: '8px', borderRadius: '50%', background: act.type === 'clinic' ? '#10b981' : 'var(--primary)', marginTop: '0.5rem' }}></div>
                                                <div>
                                                    <p style={{ fontSize: '0.9rem', fontWeight: 600, margin: 0 }}>{act.title}</p>
                                                    <p style={{ fontSize: '0.8rem', color: 'var(--text-light)', margin: '2px 0' }}>{act.desc}</p>
                                                    <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{new Date(act.time).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <p style={{ color: 'var(--text-light)', textAlign: 'center', padding: '2rem 0' }}>No recent activity found.</p>
                                    )}
                                </div>
                            </div>

                            <div className="card">
                                <h3 style={{ marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                    <TrendingUp size={20} /> Revenue Snapshot
                                </h3>
                                <ResponsiveContainer width="100%" height={250}>
                                    <BarChart data={stats.appointmentTrend || []}>
                                        <XAxis dataKey="_id" hide />
                                        <Tooltip labelStyle={{ color: 'black' }} />
                                        <Bar dataKey="revenue" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                                <p style={{ fontSize: '0.8rem', color: 'var(--text-light)', textAlign: 'center', marginTop: '0.5rem' }}>Revenue potential over last 7 days</p>
                            </div>
                        </div>
                    </>
                )}

                {activeTab === 'clinics' && (
                    <>
                        <div className="page-header">
                            <div>
                                <h1 className="page-title">Clinic Management</h1>
                                <p style={{ color: 'var(--text-light)', marginTop: '0.5rem' }}>Manage partner clinics and view their status.</p>
                            </div>
                            <div style={{ display: 'flex', gap: '1rem' }}>
                                <button className="btn-secondary" onClick={exportToCSV} title="Export to CSV">
                                    <Download size={18} />
                                </button>
                                <button className="btn-secondary" onClick={handleSeedClinic} disabled={isSeeding}>
                                    <RefreshCw size={18} className={isSeeding ? 'animate-spin' : ''} /> Random
                                </button>
                                <select
                                    style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd', marginRight: '0.5rem' }}
                                    value={clinicParams.specialization}
                                    onChange={e => setClinicParams({ ...clinicParams, specialization: e.target.value, page: 1 })}
                                >
                                    <option value="">All Specializations</option>
                                    {['General Medicine', 'Cardiology', 'Dental', 'Dermatology', 'Neurology', 'Pediatrics', 'Orthopedics'].map(s => (
                                        <option key={s} value={s}>{s}</option>
                                    ))}
                                </select>
                                <form onSubmit={handleClinicSearch} style={{ display: 'flex' }}>
                                    <input
                                        style={{ padding: '0.5rem', borderRadius: '4px', border: '1px solid #ddd', marginRight: '0.5rem' }}
                                        placeholder="Search..."
                                        value={clinicParams.search}
                                        onChange={e => setClinicParams({ ...clinicParams, search: e.target.value })}
                                    />
                                    <button type="submit" className="btn-secondary">Search</button>
                                </form>
                                <button className="action-btn" onClick={() => setShowModal(true)}>
                                    <Plus size={20} /> Add Clinic
                                </button>
                            </div>
                        </div>

                        <div className="table-container">
                            <table className="modern-table">
                                <thead>
                                    <tr>
                                        <th>Name</th>
                                        <th>Specialization</th>
                                        <th>Rating</th>
                                        <th>Contact</th>
                                        <th>Fee</th>
                                        <th>Status</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {clinics.map(clinic => (
                                        <tr key={clinic._id}>
                                            <td style={{ fontWeight: 500 }}>
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    {clinic.name}
                                                    {clinic.isVerified && <CheckCircle size={14} className="text-primary" />}
                                                </div>
                                                <div style={{ fontSize: '0.75rem', color: 'var(--text-light)', fontWeight: 400 }}>{clinic.email}</div>
                                            </td>
                                            <td>
                                                <span className="badge-spec">
                                                    {clinic.specialization || 'General'}
                                                </span>
                                            </td>
                                            <td>{renderRating(clinic.rating)}</td>
                                            <td>
                                                <div style={{ fontSize: '0.85rem' }}>{clinic.phone || 'N/A'}</div>
                                                <div style={{ fontSize: '0.7rem', color: 'var(--text-light)' }}>{clinic.address?.substring(0, 20)}...</div>
                                            </td>
                                            <td>₹{clinic.consultationFee}</td>
                                            <td>
                                                <span style={{ height: '8px', width: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block', marginRight: '4px' }}></span>
                                                Active
                                            </td>
                                            <td>
                                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                                    <button
                                                        onClick={() => initiateEdit(clinic)}
                                                        style={{ padding: '0.4rem', border: '1px solid var(--border)', borderRadius: '4px', background: 'white', cursor: 'pointer', color: 'var(--primary)' }}
                                                    >
                                                        Edit
                                                    </button>
                                                    <button
                                                        onClick={() => handleDeleteClinic(clinic._id)}
                                                        style={{ padding: '0.4rem', border: '1px solid #fee2e2', borderRadius: '4px', background: '#fee2e2', cursor: 'pointer', color: '#ef4444' }}
                                                    >
                                                        Delete
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {/* Pagination */}
                            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '1.5rem', paddingBottom: '1rem' }}>
                                <button
                                    className="btn-secondary"
                                    disabled={clinicParams.page <= 1}
                                    onClick={() => setClinicParams(p => ({ ...p, page: p.page - 1 }))}
                                >
                                    Previous
                                </button>
                                <span style={{ alignSelf: 'center' }}>Page {clinicParams.page} of {clinicParams.totalPages}</span>
                                <button
                                    className="btn-secondary"
                                    disabled={clinicParams.page >= clinicParams.totalPages}
                                    onClick={() => setClinicParams(p => ({ ...p, page: p.page + 1 }))}
                                >
                                    Next
                                </button>
                            </div>
                        </div>
                    </>
                )}
                {activeTab === 'history' && (
                    <>
                        <div className="page-header">
                            <div>
                                <h1 className="page-title">System History</h1>
                                <p style={{ color: 'var(--text-light)', marginTop: '0.5rem' }}>View comprehensive records of all clinics, including deleted ones.</p>
                            </div>
                            <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                                <form onSubmit={handleHistorySearch} className="search-bar" style={{ margin: 0 }}>
                                    <Search size={18} />
                                    <input
                                        type="text"
                                        placeholder="Search history..."
                                        value={historyParams.search}
                                        onChange={(e) => setHistoryParams(prev => ({ ...prev, search: e.target.value }))}
                                    />
                                    <button type="submit" style={{ display: 'none' }}></button>
                                </form>
                                <button className="btn-secondary" onClick={exportHistoryToCSV}>
                                    <Download size={18} /> Export History
                                </button>
                                <button className="btn-secondary" onClick={fetchHistory}>
                                    <RefreshCw size={18} /> Refresh
                                </button>
                            </div>
                        </div>

                        <div className="table-container">
                            <table className="modern-table">
                                <thead>
                                    <tr>
                                        <th onClick={() => handleHistorySort('name')} style={{ cursor: 'pointer' }}>Clinic Name {historyParams.sortBy === 'name' && '↑'}</th>
                                        <th>Email</th>
                                        <th>Status</th>
                                        <th onClick={() => handleHistorySort('patients')} style={{ cursor: 'pointer' }}>Patients {historyParams.sortBy === 'patients' && '↓'}</th>
                                        <th onClick={() => handleHistorySort('appointments')} style={{ cursor: 'pointer' }}>Appts {historyParams.sortBy === 'appointments' && '↓'}</th>
                                        <th onClick={() => handleHistorySort('revenue')} style={{ cursor: 'pointer' }}>Revenue {historyParams.sortBy === 'revenue' && '↓'}</th>
                                        <th onClick={() => handleHistorySort('createdAt')} style={{ cursor: 'pointer' }}>Joined At {historyParams.sortBy === 'createdAt' && '↓'}</th>
                                        <th onClick={() => handleHistorySort('deletedAt')} style={{ cursor: 'pointer' }}>Deleted At {historyParams.sortBy === 'deletedAt' && '↓'}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {history.map(c => (
                                        <tr key={c._id} style={{ opacity: c.isDeleted ? 0.7 : 1 }}>
                                            <td style={{ fontWeight: 600 }}>{c.name}</td>
                                            <td>{c.email}</td>
                                            <td>
                                                <span className={`badge ${c.isDeleted ? 'badge-warning' : 'badge-success'}`} style={{ fontSize: '0.7rem' }}>
                                                    {c.isDeleted ? 'DELETED' : 'ACTIVE'}
                                                </span>
                                            </td>
                                            <td style={{ textAlign: 'center' }}>{c.totalPatients}</td>
                                            <td style={{ textAlign: 'center' }}>{c.totalAppointments}</td>
                                            <td style={{ fontWeight: 700, color: 'var(--success)' }}>₹{c.totalRevenue}</td>
                                            <td>{new Date(c.createdAt).toLocaleDateString()}</td>
                                            <td>{c.isDeleted ? new Date(c.deletedAt).toLocaleDateString() : '—'}</td>
                                        </tr>
                                    ))}
                                    {history.length === 0 && (
                                        <tr>
                                            <td colSpan="8" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-light)' }}>No historical records found.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </main>

            {/* Create Clinic Modal */}
            {showModal && (
                <div className="modal-overlay">
                    <div className="card" style={{ width: '100%', maxWidth: '600px', padding: '2rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem' }}>
                            <h2 style={{ fontSize: '1.5rem', fontWeight: 700 }}>{isEditing ? 'Update Clinic Details' : 'Register New Clinic'}</h2>
                            <button onClick={() => { setShowModal(false); setIsEditing(false); }} style={{ background: 'none', border: 'none', fontSize: '1.5rem', cursor: 'pointer' }}>&times;</button>
                        </div>

                        <form onSubmit={handleCreateClinic} className="modern-form">
                            <div className="form-group full-width">
                                <label className="form-label">Clinic Name</label>
                                <input className="form-input" placeholder="e.g. City Health Center" value={newClinic.name} onChange={e => setNewClinic({ ...newClinic, name: e.target.value })} required />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Email Address</label>
                                <input className="form-input" type="email" placeholder="clinic@system.com" value={newClinic.email} onChange={e => setNewClinic({ ...newClinic, email: e.target.value })} required disabled={isEditing} />
                            </div>

                            {!isEditing && (
                                <div className="form-group">
                                    <label className="form-label">Password</label>
                                    <input className="form-input" type="password" placeholder="••••••••" value={newClinic.password} onChange={e => setNewClinic({ ...newClinic, password: e.target.value })} required />
                                </div>
                            )}

                            <div className="form-group full-width">
                                <label className="form-label">Physical Address</label>
                                <input className="form-input" placeholder="Street, City, Zip" value={newClinic.address} onChange={e => setNewClinic({ ...newClinic, address: e.target.value })} required />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Phone Number</label>
                                <input className="form-input" placeholder="+91 98765..." value={newClinic.phone} onChange={e => setNewClinic({ ...newClinic, phone: e.target.value })} />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Specialization</label>
                                <select
                                    className="form-input"
                                    value={newClinic.specialization}
                                    onChange={e => setNewClinic({ ...newClinic, specialization: e.target.value })}
                                >
                                    {['General Medicine', 'Cardiology', 'Dental', 'Dermatology', 'Neurology', 'Pediatrics', 'Orthopedics'].map(s => (
                                        <option key={s} value={s}>{s}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="form-group">
                                <label className="form-label">Consultation Fee (₹)</label>
                                <input className="form-input" type="number" value={newClinic.consultationFee} onChange={e => setNewClinic({ ...newClinic, consultationFee: e.target.value })} />
                            </div>

                            <div className="form-group">
                                <label className="form-label">Rating (0-5)</label>
                                <input className="form-input" type="number" step="0.1" min="0" max="5" value={newClinic.rating} onChange={e => setNewClinic({ ...newClinic, rating: parseFloat(e.target.value) })} />
                            </div>

                            <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginTop: '1.5rem' }}>
                                <label className="form-label" style={{ marginBottom: 0 }}>Verified Clinic?</label>
                                <input
                                    type="checkbox"
                                    checked={newClinic.isVerified}
                                    onChange={e => setNewClinic({ ...newClinic, isVerified: e.target.checked })}
                                    style={{ width: '1.2rem', height: '1.2rem' }}
                                />
                            </div>

                            <div className="full-width" style={{ display: 'flex', gap: '1rem', marginTop: '1rem', justifyContent: 'flex-end' }}>
                                <button type="button" className="btn-secondary" onClick={() => { setShowModal(false); setIsEditing(false); setNewClinic({ name: '', email: '', password: '', address: '', phone: '', consultationFee: 500, specialization: 'General Medicine', rating: 0, isVerified: false }); }}>Cancel</button>
                                <button type="submit" className="action-btn">{isEditing ? 'Update Clinic' : 'Create Clinic'}</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AdminDashboard;
