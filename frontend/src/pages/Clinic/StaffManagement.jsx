import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { Users, UserPlus, Trash2, Shield, Stethoscope, Phone, Mail } from 'lucide-react';
import toast from 'react-hot-toast';

const StaffManagement = () => {
    const [staff, setStaff] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [newStaff, setNewStaff] = useState({
        name: '',
        email: '',
        role: 'doctor', // Default
        specialization: '',
        phone: ''
    });

    useEffect(() => {
        fetchStaff();
    }, []);

    const fetchStaff = async () => {
        try {
            const res = await api.get('/clinic/staff');
            setStaff(res.data);
            setLoading(false);
        } catch (err) {
            console.error(err);
            toast.error('Failed to load staff list');
            setLoading(false);
        }
    };

    const handleCreateStaff = async (e) => {
        e.preventDefault();
        const loadToast = toast.loading('Adding staff member...');
        try {
            await api.post('/clinic/staff', newStaff);
            toast.success('Staff member added successfully', { id: loadToast });
            setShowModal(false);
            setNewStaff({ name: '', email: '', role: 'doctor', specialization: '', phone: '' });
            fetchStaff();
        } catch (err) {
            console.error(err);
            toast.error(err.response?.data?.message || 'Failed to add staff', { id: loadToast });
        }
    };

    const handleDeleteStaff = async (id, name) => {
        if (!window.confirm(`Are you sure you want to remove ${name}? They will lose access immediately.`)) return;

        const loadToast = toast.loading('Removing staff...');
        try {
            await api.delete(`/clinic/staff/${id}`);
            toast.success('Staff removed', { id: loadToast });
            fetchStaff();
        } catch (err) {
            toast.error('Failed to remove staff', { id: loadToast });
        }
    };

    const getRoleBadge = (role) => {
        switch (role) {
            case 'doctor': return <span className="px-2 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700">Doctor</span>;
            case 'nurse': return <span className="px-2 py-1 rounded-full text-xs font-semibold bg-pink-100 text-pink-700">Nurse</span>;
            case 'receptionist': return <span className="px-2 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">Receptionist</span>;
            default: return <span className="px-2 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">{role}</span>;
        }
    };

    return (
        <div className="fade-in">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                        <Users className="text-primary" /> Staff & Roster
                    </h2>
                    <p className="text-gray-500 text-sm mt-1">Manage doctors, nurses, and receptionists for your clinic.</p>
                </div>
                <button
                    onClick={() => setShowModal(true)}
                    className="bg-primary hover:bg-primary/90 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-sm transition-all"
                >
                    <UserPlus size={18} /> Add Staff
                </button>
            </div>

            {loading ? (
                <div className="flex justify-center p-10"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div></div>
            ) : (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                    <table className="w-full text-left border-collapse">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Staff Member</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Role</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase">Details</th>
                                <th className="p-4 text-xs font-semibold text-gray-500 uppercase text-right">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {staff.length === 0 ? (
                                <tr>
                                    <td colSpan="4" className="p-8 text-center text-gray-400">
                                        No staff members found. Add your first team member!
                                    </td>
                                </tr>
                            ) : (
                                staff.map((s) => (
                                    <tr key={s._id} className="hover:bg-gray-50 transition-colors">
                                        <td className="p-4">
                                            <div className="font-medium text-gray-900">{s.name}</div>
                                            <div className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                                <Mail size={12} /> {s.email}
                                            </div>
                                        </td>
                                        <td className="p-4">
                                            {getRoleBadge(s.role)}
                                        </td>
                                        <td className="p-4 text-sm text-gray-600">
                                            {s.role === 'doctor' && s.specialization && (
                                                <div className="flex items-center gap-1 mb-1">
                                                    <Stethoscope size={14} className="text-blue-400" />
                                                    {s.specialization}
                                                </div>
                                            )}
                                            {s.phone && (
                                                <div className="flex items-center gap-1 text-gray-500 text-xs">
                                                    <Phone size={12} /> {s.phone}
                                                </div>
                                            )}
                                        </td>
                                        <td className="p-4 text-right">
                                            <button
                                                onClick={() => handleDeleteStaff(s._id, s.name)}
                                                className="text-red-500 hover:text-red-700 bg-red-50 hover:bg-red-100 p-2 rounded-full transition-colors"
                                                title="Remove Access"
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            )}

            {/* Modal */}
            {showModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
                    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-slideUp">
                        <div className="bg-primary/5 p-6 border-b border-primary/10">
                            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                <UserPlus size={20} className="text-primary" /> Add Team Member
                            </h3>
                        </div>
                        <form onSubmit={handleCreateStaff} className="p-6 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                                <input
                                    required
                                    type="text"
                                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                    placeholder="Dr. John Doe"
                                    value={newStaff.name}
                                    onChange={e => setNewStaff({ ...newStaff, name: e.target.value })}
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Email (Login ID)</label>
                                <input
                                    required
                                    type="email"
                                    className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                                    placeholder="doctor@clinic.com"
                                    value={newStaff.email}
                                    onChange={e => setNewStaff({ ...newStaff, email: e.target.value })}
                                />
                                <p className="text-xs text-gray-400 mt-1">They will receive a temporary password (1234).</p>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
                                    <select
                                        className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        value={newStaff.role}
                                        onChange={e => setNewStaff({ ...newStaff, role: e.target.value })}
                                    >
                                        <option value="doctor">Doctor</option>
                                        <option value="nurse">Nurse</option>
                                        <option value="receptionist">Receptionist</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
                                    <input
                                        type="tel"
                                        className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        placeholder="Optional"
                                        value={newStaff.phone}
                                        onChange={e => setNewStaff({ ...newStaff, phone: e.target.value })}
                                    />
                                </div>
                            </div>

                            {newStaff.role === 'doctor' && (
                                <div className="animate-fadeIn">
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Specialization</label>
                                    <input
                                        type="text"
                                        className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none"
                                        placeholder="e.g. Cardiologist"
                                        value={newStaff.specialization}
                                        onChange={e => setNewStaff({ ...newStaff, specialization: e.target.value })}
                                    />
                                </div>
                            )}

                            <div className="flex gap-3 mt-6 pt-4 border-t border-gray-100">
                                <button
                                    type="button"
                                    onClick={() => setShowModal(false)}
                                    className="flex-1 px-4 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-medium transition-colors"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 px-4 py-2 bg-primary hover:bg-primary/90 text-white rounded-lg font-medium shadow-sm transition-all"
                                >
                                    Create Account
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default StaffManagement;
