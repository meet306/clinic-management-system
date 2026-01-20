import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { Building, Phone, MapPin, Star, MessageSquare, ArrowLeft, Send, Video, Clock } from 'lucide-react';
import toast from 'react-hot-toast';
import './PatientDashboard.css'; // Reusing some base styles

const ClinicProfile = () => {
    const { id } = useParams();
    const navigate = useNavigate();
    const [clinic, setClinic] = useState(null);
    const [reviews, setReviews] = useState([]);
    const [newReview, setNewReview] = useState({ rating: 5, comment: '' });
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        fetchClinicData();
    }, [id]);

    const fetchClinicData = async () => {
        setLoading(true);
        try {
            const [clinicRes, reviewsRes] = await Promise.all([
                api.get(`/patient/clinics/${id}`),
                api.get(`/patient/clinics/${id}/reviews`)
            ]);
            setClinic(clinicRes.data);
            setReviews(reviewsRes.data);
        } catch (err) {
            toast.error('Failed to load clinic details');
        } finally {
            setLoading(false);
        }
    };

    const handleReviewSubmit = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await api.post('/patient/reviews', {
                clinicId: id,
                rating: newReview.rating,
                comment: newReview.comment
            });
            toast.success('Review submitted successfully!');
            setNewReview({ rating: 5, comment: '' });
            fetchClinicData(); // Refresh to show new review and updated rating
        } catch (err) {
            toast.error(err.response?.data?.message || 'Failed to submit review');
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) return <div className="patient-container" style={{ justifyContent: 'center', alignItems: 'center' }}>Loading...</div>;
    if (!clinic) return <div className="patient-container">Clinic not found</div>;

    return (
        <div className="patient-container" style={{ flexDirection: 'column', padding: '2rem' }}>
            <button onClick={() => navigate(-1)} className="btn-secondary" style={{ width: 'fit-content', marginBottom: '2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <ArrowLeft size={18} /> Back
            </button>

            <div className="card" style={{ marginBottom: '2rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                        <h1 style={{ fontSize: '2.5rem', marginBottom: '0.5rem' }}>{clinic.name}</h1>
                        <p style={{ color: 'var(--text-light)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                            <Building size={18} /> {clinic.specialization}
                        </p>
                        <p style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                            <MapPin size={18} /> {clinic.address}
                        </p>
                        <p style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <Phone size={18} /> {clinic.phone}
                        </p>
                    </div>
                    <div style={{ textAlign: 'center', background: 'var(--primary-light)', padding: '1.5rem', borderRadius: 'var(--radius-lg)' }}>
                        <div style={{ fontSize: '3rem', fontWeight: 800, color: 'var(--primary)' }}>{clinic.rating || 'N/A'}</div>
                        <div style={{ display: 'flex', color: '#fbbf24' }}>
                            {[1, 2, 3, 4, 5].map(star => (
                                <Star key={star} size={16} fill={star <= Math.round(clinic.rating) ? '#fbbf24' : 'none'} />
                            ))}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-light)', marginTop: '0.5rem' }}>{reviews.length} Reviews</div>
                    </div>
                </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
                <div className="card">
                    <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <Star className="text-primary" /> Rate your experience
                    </h3>
                    <form onSubmit={handleReviewSubmit}>
                        <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                            <label className="form-label">Rating</label>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                {[1, 2, 3, 4, 5].map(star => (
                                    <button
                                        key={star}
                                        type="button"
                                        onClick={() => setNewReview({ ...newReview, rating: star })}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
                                    >
                                        <Star size={32} fill={star <= newReview.rating ? '#fbbf24' : 'none'} color={star <= newReview.rating ? '#fbbf24' : '#cbd5e1'} />
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="form-group" style={{ marginBottom: '1.5rem' }}>
                            <label className="form-label">Your Review</label>
                            <textarea
                                className="form-input"
                                rows="4"
                                placeholder="Share your experience with this clinic..."
                                value={newReview.comment}
                                onChange={e => setNewReview({ ...newReview, comment: e.target.value })}
                                required
                            />
                        </div>
                        <button type="submit" className="action-btn" style={{ width: '100%' }} disabled={submitting}>
                            {submitting ? 'Submitting...' : 'Submit Review'}
                        </button>
                    </form>
                </div>

                <div className="card">
                    <h3 style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <MessageSquare className="text-primary" /> Patient Reviews
                    </h3>
                    <div style={{ maxHeight: '500px', overflowY: 'auto' }}>
                        {reviews.length === 0 ? (
                            <p style={{ color: 'var(--text-light)', fontStyle: 'italic' }}>No reviews yet. Be the first to rate!</p>
                        ) : (
                            reviews.map(review => (
                                <div key={review._id} style={{ padding: '1rem 0', borderBottom: '1px solid var(--border)' }}>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                                        <span style={{ fontWeight: 600 }}>{review.patient.name}</span>
                                        <div style={{ display: 'flex', color: '#fbbf24' }}>
                                            {[1, 2, 3, 4, 5].map(star => (
                                                <Star key={star} size={12} fill={star <= review.rating ? '#fbbf24' : 'none'} />
                                            ))}
                                        </div>
                                    </div>
                                    <p style={{ fontSize: '0.9rem', color: 'var(--text-main)', marginBottom: '0.25rem' }}>{review.comment}</p>
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                        <span style={{ fontSize: '0.75rem', color: 'var(--text-light)' }}>
                                            {new Date(review.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    {review.clinicReply && (
                                        <div style={{ marginTop: '0.75rem', padding: '0.75rem', background: 'var(--primary-light)', borderRadius: '6px', borderLeft: '3px solid var(--primary)' }}>
                                            <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '0.25rem' }}>Clinic's Response:</div>
                                            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-main)', fontStyle: 'italic' }}>"{review.clinicReply}"</p>
                                        </div>
                                    )}
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ClinicProfile;
