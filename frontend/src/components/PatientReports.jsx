import React, { useEffect, useState } from 'react';
import api from '../api/axios';

const PatientReports = () => {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchReports();
    }, []);

    const fetchReports = async () => {
        try {
            const res = await api.get('/tests/my-reports');
            setReports(res.data);
        } catch (err) {
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handlePayment = async (report) => {
        try {
            // 1. Create Order
            const orderRes = await api.post('/payments/create-order', {
                reportId: report._id
            });

            const { orderId, amount, currency, key } = orderRes.data;

            // Direct Mock Payment Handling
            if (orderId.startsWith('order_mock_')) {
                const confirmPayment = window.confirm("Mock Payment Mode: Click OK to complete payment successfully.");
                if (confirmPayment) {
                    try {
                        const verifyRes = await api.post('/payments/verify', {
                            razorpay_order_id: orderId,
                            razorpay_payment_id: `pay_mock_${Date.now()}`,
                            razorpay_signature: 'mock_signature'
                        });

                        if (verifyRes.data.success) {
                            alert('Mock Payment Successful!');
                            fetchReports();
                        } else {
                            alert('Mock Payment Verification Failed');
                        }
                    } catch (error) {
                        console.error("Mock Verification Error", error);
                        alert('Mock Payment Failed');
                    }
                }
                return;
            }

            if (!window.Razorpay) {
                alert('Razorpay SDK failed to load. Are you online?');
                return;
            }

            const options = {
                key: key,
                amount: amount,
                currency: currency,
                name: "MediFlow Clinic",
                description: `Payment for Lab Report: ${report.testName}`,
                order_id: orderId,
                handler: async function (response) {
                    // 2. Verify Payment
                    try {
                        const verifyRes = await api.post('/payments/verify', {
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature
                        });

                        if (verifyRes.data.success) {
                            alert('Payment Successful!');
                            fetchReports(); // Refresh list to update status
                        } else {
                            alert('Payment Verification Failed');
                        }
                    } catch (error) {
                        console.error("Verification Error", error);
                        alert('Payment Verification Failed');
                    }
                },
                prefill: {
                    name: "Patient Name", // Ideally fetch from user context
                    email: "patient@example.com",
                    contact: "9999999999"
                },
                theme: {
                    color: "#4f46e5"
                }
            };

            const rzp1 = new window.Razorpay(options);
            rzp1.on('payment.failed', function (response) {
                alert(`Payment check failed: ${response.error.description}`);
            });
            rzp1.open();

        } catch (error) {
            console.error("Payment Init Error", error);
            alert(`Failed to initiate payment: ${error.response?.data?.message || error.message}`);
        }
    };

    const handleDownloadReceipt = async (reportId) => {
        try {
            // Need the payment/invoice ID linked to this report
            // Since we don't have it directly in the report object, we might need to fetch it or try a direct lookup
            // For now, let's assume the backend endpoint can find the invoice by report ID if we update it
            // Or we can query the payment API with reportId

            // Updating backend: GET /api/payments/invoice/:id checks for reportId too (already implemented in Step 293)
            // So we can pass reportId to the invoice download route? 
            // The route is /api/payments/invoice/:id/download. The backend looks for visit/appointment/report with that ID.

            const response = await api.get(`/payments/invoice/${reportId}/download`, {
                responseType: 'blob'
            });

            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Receipt_${reportId}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (error) {
            console.error("Receipt Download failed:", error);
            const msg = error.response?.data?.message || "Payment might not be fully linked/captured";
            alert(`Failed to download receipt: ${msg}`);
        }
    };

    if (loading) return <div className="p-8 text-center text-gray-500">Loading reports...</div>;

    return (
        <div className="p-6">
            <h2 className="text-3xl font-bold text-gray-800 mb-8">My Lab Reports</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {reports.length > 0 ? (
                    reports.map(report => (
                        <div key={report._id} className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-100 hover:shadow-lg transition-shadow">
                            <div className="p-6">
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h3 className="text-xl font-bold text-indigo-900">{report.testName}</h3>
                                        <p className="text-sm text-gray-500">{new Date(report.reportDate).toLocaleDateString()}</p>
                                    </div>
                                    <span className={`px-3 py-1 rounded-full text-xs font-semibold ${report.resultSummary.toLowerCase().includes('normal') ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                                        }`}>
                                        {report.resultSummary}
                                    </span>
                                </div>

                                <div className="mb-4">
                                    <p className="text-gray-700 text-sm line-clamp-3">{report.findings}</p>
                                </div>

                                <div className="flex justify-between items-center pt-4 border-t border-gray-100">
                                    <div>
                                        <p className="text-xs text-gray-400">Clinic</p>
                                        <p className="text-sm font-medium text-gray-800">{report.clinicId?.name}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs text-gray-400">Price</p>
                                        <p className="text-lg font-bold text-indigo-600">₹{report.price || 0}</p>
                                    </div>
                                </div>

                                <div className="mt-4 pt-3 border-t border-gray-100 flex flex-wrap gap-2 justify-between items-center">
                                    <div>
                                        <span className={`text-xs font-semibold px-2 py-1 rounded ${report.paymentStatus === 'Paid' ? 'bg-green-50 text-green-600' : 'bg-orange-50 text-orange-600'
                                            }`}>
                                            {report.paymentStatus || 'Pending'}
                                        </span>
                                    </div>

                                    <div className="flex gap-2 items-center">
                                        {/* Download Report Button */}
                                        <button
                                            onClick={() => handleDownload(report._id, report.testName)}
                                            className="text-gray-600 hover:text-indigo-600 p-2 rounded-full hover:bg-indigo-50 transition-colors"
                                            title="Download PDF Report"
                                        >
                                            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-6 h-6">
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                                            </svg>
                                        </button>

                                        {report.paymentStatus !== 'Paid' && (
                                            <button
                                                onClick={() => handlePayment(report)}
                                                className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm px-4 py-2 rounded-lg transition-colors shadow-sm"
                                            >
                                                Pay Now
                                            </button>
                                        )}
                                        {report.paymentStatus === 'Paid' && (
                                            <button
                                                className="text-indigo-600 hover:text-indigo-800 text-sm font-medium underline"
                                                onClick={() => handleDownloadReceipt(report._id)}
                                            >
                                                Receipt
                                            </button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="col-span-full text-center py-12 bg-gray-50 rounded-xl border border-dashed border-gray-300">
                        <p className="text-gray-500 text-lg">No reports found.</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default PatientReports;
