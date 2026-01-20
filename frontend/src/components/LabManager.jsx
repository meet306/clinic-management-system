import React, { useState, useEffect } from 'react';
import api from '../api/axios';

const LabManager = () => {
    const [activeTab, setActiveTab] = useState('tests'); // 'tests' or 'reports'
    const [tests, setTests] = useState([]);
    const [reports, setReports] = useState([]); // Store clinic reports
    const [showAddModal, setShowAddModal] = useState(false);
    const [showReportModal, setShowReportModal] = useState(false);
    const [selectedTest, setSelectedTest] = useState(null);
    const [patients, setPatients] = useState([]);
    const [formData, setFormData] = useState({
        name: '', code: '', category: '', price: '', description: ''
    });
    const [reportData, setReportData] = useState({
        patientId: '', testId: '', resultSummary: '', findings: ''
    });

    useEffect(() => {
        if (activeTab === 'tests') {
            fetchTests();
        } else {
            fetchReports();
        }
        fetchPatients();
    }, [activeTab]);

    const fetchTests = async () => {
        try {
            const res = await api.get('/tests');
            setTests(res.data);
        } catch (err) {
            console.error('Error fetching tests:', err);
        }
    };

    const fetchReports = async () => {
        try {
            const res = await api.get('/tests/reports/clinic');
            setReports(res.data);
        } catch (err) {
            console.error('Error fetching reports:', err);
        }
    };

    const fetchPatients = async () => {
        try {
            const res = await api.get('/clinic/patients');
            setPatients(res.data.data || []);
        } catch (err) {
            console.error('Error fetching patients:', err);
        }
    };

    const handleAddTest = async (e) => {
        e.preventDefault();
        try {
            await api.post('/tests', formData);
            setShowAddModal(false);
            setFormData({ name: '', code: '', category: '', price: '', description: '' });
            fetchTests();
        } catch (err) {
            console.error(err);
            alert('Failed to add test');
        }
    };

    const handleCreateReport = async (e) => {
        e.preventDefault();
        try {
            const formData = new FormData();
            formData.append('patientId', reportData.patientId);
            formData.append('testId', reportData.testId);
            formData.append('resultSummary', reportData.resultSummary);
            formData.append('findings', reportData.findings);

            if (reportData.file) {
                formData.append('reportFile', reportData.file);
            }

            await api.post('/tests/report', formData, {
                headers: { 'Content-Type': 'multipart/form-data' }
            });

            setShowReportModal(false);
            setReportData({ patientId: '', testId: '', resultSummary: '', findings: '', file: null });
            alert('Report created successfully!');
            if (activeTab === 'reports') fetchReports(); // Refresh if on reports tab
        } catch (err) {
            console.error(err);
            alert('Failed to create report');
        }
    };

    const openReportModal = (test) => {
        setReportData({ ...reportData, testId: test._id });
        setSelectedTest(test);
        setShowReportModal(true);
    };

    return (
        <div className="p-6 bg-white rounded-xl shadow-lg border border-gray-100">
            {/* Tabs */}
            <div className="flex space-x-4 border-b border-gray-200 mb-6">
                <button
                    className={`pb-2 px-4 transition-colors font-semibold ${activeTab === 'tests' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
                    onClick={() => setActiveTab('tests')}
                >
                    Test Catalog
                </button>
                <button
                    className={`pb-2 px-4 transition-colors font-semibold ${activeTab === 'reports' ? 'text-indigo-600 border-b-2 border-indigo-600' : 'text-gray-500 hover:text-gray-700'}`}
                    onClick={() => setActiveTab('reports')}
                >
                    Patient Reports
                </button>
            </div>

            {/* Test Catalog View */}
            {activeTab === 'tests' && (
                <>
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold text-gray-800">Lab Test Catalog</h2>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2 rounded-lg transition-colors flex items-center gap-2"
                        >
                            <span className="text-xl">+</span> Add New Test
                        </button>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 text-gray-600 border-b border-gray-200">
                                    <th className="p-4 font-semibold">Test Code</th>
                                    <th className="p-4 font-semibold">Test Name</th>
                                    <th className="p-4 font-semibold">Category</th>
                                    <th className="p-4 font-semibold">Price</th>
                                    <th className="p-4 font-semibold text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {tests.length > 0 ? (
                                    tests.map(test => (
                                        <tr key={test._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                                            <td className="p-4 font-medium text-gray-700">{test.code}</td>
                                            <td className="p-4 text-gray-800 font-semibold">{test.name}</td>
                                            <td className="p-4 text-gray-600">
                                                <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full">{test.category}</span>
                                            </td>
                                            <td className="p-4 text-green-700 font-bold">₹{test.price}</td>
                                            <td className="p-4 text-right">
                                                <button
                                                    onClick={() => openReportModal(test)}
                                                    className="text-sm bg-gray-100 hover:bg-indigo-100 text-indigo-700 px-3 py-1 rounded-md border border-indigo-200"
                                                >
                                                    Create Report
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="5" className="p-8 text-center text-gray-400 italic">No lab tests found. Add one to get started.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* Patient Reports View */}
            {activeTab === 'reports' && (
                <>
                    <div className="flex justify-between items-center mb-6">
                        <h2 className="text-2xl font-bold text-gray-800">Generated Reports History</h2>
                    </div>

                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="bg-gray-50 text-gray-600 border-b border-gray-200">
                                    <th className="p-4 font-semibold">Date</th>
                                    <th className="p-4 font-semibold">Patient Name</th>
                                    <th className="p-4 font-semibold">Test Name</th>
                                    <th className="p-4 font-semibold">Result</th>
                                    <th className="p-4 font-semibold">Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reports.length > 0 ? (
                                    reports.map(report => (
                                        <tr key={report._id} className="border-b border-gray-100 hover:bg-gray-50 transition-colors">
                                            <td className="p-4 text-gray-600">{new Date(report.reportDate).toLocaleDateString()}</td>
                                            <td className="p-4 font-medium text-gray-800">
                                                {report.patientId ? report.patientId.name : <span className="text-red-400">Unknown Patient</span>}
                                            </td>
                                            <td className="p-4 text-gray-700">{report.testName}</td>
                                            <td className="p-4">
                                                <span className={`px-2 py-1 rounded-full text-sm font-semibold ${report.resultSummary.toLowerCase().includes('normal') ? 'bg-green-100 text-green-700' :
                                                    report.resultSummary.toLowerCase().includes('high') ? 'bg-red-100 text-red-700' : 'bg-yellow-100 text-yellow-700'
                                                    }`}>
                                                    {report.resultSummary}
                                                </span>
                                            </td>
                                            <td className="p-4 text-gray-500">{report.status}</td>
                                        </tr>
                                    ))
                                ) : (
                                    <tr>
                                        <td colSpan="5" className="p-8 text-center text-gray-400 italic">No reports found.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </>
            )}

            {/* Add Test Modal */}
            {showAddModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50">
                    <div className="bg-white p-8 rounded-2xl w-full max-w-lg shadow-2xl relative">
                        <h3 className="text-2xl font-bold mb-6 text-gray-800">Add New Lab Test</h3>
                        <form onSubmit={handleAddTest} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <input type="text" placeholder="Test Name" className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                    value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} required />
                                <input type="text" placeholder="Code (e.g. CBC)" className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                    value={formData.code} onChange={e => setFormData({ ...formData, code: e.target.value })} required />
                            </div>
                            <input type="text" placeholder="Category (e.g. Hematology)" className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={formData.category} onChange={e => setFormData({ ...formData, category: e.target.value })} required />
                            <input type="number" placeholder="Price" className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} required />
                            <textarea placeholder="Description (Optional)" className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none h-24 resize-none"
                                value={formData.description} onChange={e => setFormData({ ...formData, description: e.target.value })}></textarea>

                            <div className="flex justify-end gap-3 pt-4">
                                <button type="button" onClick={() => setShowAddModal(false)} className="px-5 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
                                <button type="submit" className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg">Add Test</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Create Report Modal */}
            {showReportModal && (
                <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex justify-center items-center z-50">
                    <div className="bg-white p-8 rounded-2xl w-full max-w-lg shadow-2xl relative">
                        <h3 className="text-2xl font-bold mb-6 text-gray-800">Create Report: {selectedTest?.name}</h3>
                        <form onSubmit={handleCreateReport} className="space-y-4">
                            <select
                                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={reportData.patientId}
                                onChange={e => setReportData({ ...reportData, patientId: e.target.value })}
                                required
                            >
                                <option value="">Select Patient</option>
                                {patients.map(p => (
                                    <option key={p._id} value={p._id}>{p.name} ({p.phone})</option>
                                ))}
                            </select>

                            <input
                                type="text"
                                placeholder="Result Summary (e.g. Normal, High)"
                                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none"
                                value={reportData.resultSummary}
                                onChange={e => setReportData({ ...reportData, resultSummary: e.target.value })}
                                required
                            />

                            <textarea
                                placeholder="Detailed Findings (Optional if uploading file)..."
                                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 outline-none h-32 resize-none"
                                value={reportData.findings}
                                onChange={e => setReportData({ ...reportData, findings: e.target.value })}
                            ></textarea>

                            <div className="border-t pt-4">
                                <label className="block text-sm font-medium text-gray-700 mb-2">Upload Report (PDF/Image)</label>
                                <div className="mt-1 flex justify-center px-6 pt-5 pb-6 border-2 border-gray-300 border-dashed rounded-lg hover:bg-gray-50 transition-colors cursor-pointer relative">
                                    <div className="space-y-1 text-center">
                                        <svg className="mx-auto h-12 w-12 text-gray-400" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                                            <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                        </svg>
                                        <div className="flex text-sm text-gray-600 justify-center">
                                            <label htmlFor="file-upload" className="relative cursor-pointer bg-white rounded-md font-medium text-indigo-600 hover:text-indigo-500 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-indigo-500">
                                                <span>{reportData.file ? reportData.file.name : 'Upload a file'}</span>
                                                <input id="file-upload" name="file-upload" type="file" className="sr-only" accept=".pdf,image/*" onChange={e => setReportData({ ...reportData, file: e.target.files[0] })} />
                                            </label>
                                        </div>
                                        <p className="text-xs text-gray-500">PDF, PNG, JPG up to 5MB</p>
                                    </div>
                                    <input
                                        type="file"
                                        accept=".pdf,image/*"
                                        onChange={e => setReportData({ ...reportData, file: e.target.files[0] })}
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-3 pt-4">
                                <button type="button" onClick={() => setShowReportModal(false)} className="px-5 py-2 text-gray-600 hover:bg-gray-100 rounded-lg">Cancel</button>
                                <button type="submit" className="px-5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg">Save Report</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
};

export default LabManager;
