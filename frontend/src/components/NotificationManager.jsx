import React, { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import api from '../api/axios';
import toast from 'react-hot-toast';
import { Video } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const NotificationManager = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [notifiedAppointments, setNotifiedAppointments] = useState(new Set());

    useEffect(() => {
        if (!user) return;

        const checkAppointments = async () => {
            try {
                let endpoint = '';
                if (user.role === 'patient') {
                    endpoint = '/appointments/my';
                } else if (user.role === 'clinic') {
                    endpoint = '/clinic/appointments';
                } else {
                    return; // Don't check for admin or others
                }

                // Fetch appointments for today
                const today = new Date().toISOString().split('T')[0];
                const res = await api.get(`${endpoint}?date=${today}&status=confirmed`);

                const appts = res.data.data || [];

                const now = new Date();

                appts.forEach(appt => {
                    if (appt.type === 'video' && !notifiedAppointments.has(appt._id)) {
                        // Parse time "10:30"
                        const [hours, minutes] = appt.timeslot.split(':').map(Number);
                        const apptTime = new Date(appt.date);
                        apptTime.setHours(hours, minutes, 0, 0);

                        const diffMs = apptTime - now;
                        const diffMins = diffMs / (1000 * 60);

                        // Notify if within 5-10 minutes window
                        if (diffMins > 0 && diffMins <= 5) {
                            triggerNotification(appt);
                            setNotifiedAppointments(prev => new Set(prev).add(appt._id));
                        }
                    }
                });

            } catch (err) {
                console.error("Notification Check Failed", err);
            }
        };

        const triggerNotification = (appt) => {
            toast((t) => (
                <div onClick={() => { toast.dismiss(t.id); navigate(`/video-call/${appt._id}`); }} className="cursor-pointer flex items-center gap-3">
                    <div className="bg-indigo-100 p-2 rounded-full text-indigo-600">
                        <Video size={20} />
                    </div>
                    <div>
                        <p className="font-semibold text-sm">Upcoming Video Call</p>
                        <p className="text-xs text-gray-600">Your appointment starts in 5 minutes! Click to join.</p>
                    </div>
                </div>
            ), {
                duration: 10000,
                position: 'top-right',
                style: {
                    border: '1px solid #e0e7ff',
                    padding: '16px',
                    color: '#1e1b4b',
                },
            });

            // Also play sound if possible
            try {
                const audio = new Audio('https://assets.mixkit.co/sfx/preview/mixkit-software-interface-start-2574.mp3');
                audio.volume = 0.5;
                audio.play().catch(e => console.log("Audio play failed"));
            } catch (e) { }
        };

        // Check every minute
        const interval = setInterval(checkAppointments, 60000); // 60s
        checkAppointments(); // Initial check

        return () => clearInterval(interval);
    }, [user, navigate]);

    return null; // Logic only component
};

export default NotificationManager;
