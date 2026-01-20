import React, { useEffect, useState, useRef, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Peer from 'simple-peer';
import { SocketContext } from '../context/SocketContext';
import { PhoneOff, Mic, MicOff, Video, VideoOff } from 'lucide-react';
import axios from '../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../auth/AuthContext';

const VideoCall = () => {
    const { id: appointmentId } = useParams();
    const navigate = useNavigate();
    const { socket } = useContext(SocketContext);
    const { user } = useAuth();

    const [stream, setStream] = useState(null);
    const [callAccepted, setCallAccepted] = useState(false);
    const [callEnded, setCallEnded] = useState(false);
    const [peerId, setPeerId] = useState('');
    const [myId, setMyId] = useState('');
    const [isMicOn, setIsMicOn] = useState(true);
    const [isVideoOn, setIsVideoOn] = useState(true);
    const [status, setStatus] = useState("Initializing...");
    const [debugLogs, setDebugLogs] = useState([]);

    // Remote Peer State
    const [isRemoteVideoOn, setIsRemoteVideoOn] = useState(true);
    const [isRemoteMicOn, setIsRemoteMicOn] = useState(true);

    // View State (Swap Big/Small)
    const [isViewSwapped, setIsViewSwapped] = useState(true); // Default: Local Big, Remote Small

    // CSS Classes for Views
    const fullScreenClass = "absolute inset-0 z-0 bg-gray-900";
    const pipClass = "absolute top-6 right-6 w-48 h-36 md:w-64 md:h-48 bg-black rounded-xl overflow-hidden border-2 border-gray-700 shadow-2xl z-40 transition-all hover:scale-105 cursor-pointer group";

    const myVideo = useRef();
    const userVideo = useRef();
    const connectionRef = useRef();

    const addLog = (msg) => {
        console.log(msg);
        setDebugLogs(prev => [...prev.slice(-5), msg]); // Keep last 6 logs
    };

    useEffect(() => {
        if (!socket) return;

        let cancelled = false;

        const init = async () => {
            try {
                addLog("Requesting Media Access...");
                const currentStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
                if (cancelled) return;

                setStream(currentStream);
                if (myVideo.current) {
                    myVideo.current.srcObject = currentStream;
                }

                setStatus("Connected. Waiting for others...");
                setMyId(socket.id);
                addLog(`Joined Room: ${appointmentId}`);
                socket.emit('join-room', appointmentId, socket.id);

            } catch (err) {
                console.error("Failed to get media", err);
                toast.error("Could not access Camera/Microphone");
                setStatus("Camera Error: Check Permissions");
                addLog(`Media Error: ${err.message}`);
            }
        };

        if (socket.connected) {
            init();
        } else {
            setStatus("Connecting to Server...");
            socket.on('connect', init);
        }

        return () => {
            cancelled = true;
            if (stream) stream.getTracks().forEach(track => track.stop());
            socket.off('connect', init);
        }
    }, [appointmentId, socket]);

    // FIX: Re-attach local stream when video is toggled ON
    useEffect(() => {
        // We use a timeout to ensure the DOM is updated (video element mounted) 
        // before trying to set srcObject.
        if (stream && isVideoOn) {
            const timer = setTimeout(() => {
                if (myVideo.current) {
                    console.log("Re-attaching stream to local video");
                    myVideo.current.srcObject = stream;
                    myVideo.current.play().catch(e => console.error("Play error:", e));
                }
            }, 100);
            return () => clearTimeout(timer);
        }
    }, [stream, isVideoOn, isViewSwapped]); // Also trigger when swapping views

    useEffect(() => {
        if (!socket || !stream) return;

        socket.on('user-connected', (userId) => {
            addLog(`User connected: ${userId}`);
            setPeerId(userId);
            setStatus("User Joined. Calling...");
            callUser(userId, stream);
        });

        socket.on('call-made', ({ offer, socket: fromId }) => {
            addLog(`Incoming call from ${fromId}`);
            setPeerId(fromId);
            setStatus("Incoming Call...");
            answerCall(offer, fromId, stream);
        });

        socket.on('answer-made', ({ answer }) => {
            addLog("Answer received");
            setCallAccepted(true);
            setStatus("Call Connected");
            if (connectionRef.current) {
                connectionRef.current.signal(answer);
            }
        });

        // Listen for Remote Media Toggles
        socket.on('remote-media-state', ({ type, isEnabled }) => {
            addLog(`Remote ${type} changed to ${isEnabled}`);
            if (type === 'video') setIsRemoteVideoOn(isEnabled);
            if (type === 'audio') setIsRemoteMicOn(isEnabled);
        });

        return () => {
            socket.off('user-connected');
            socket.off('call-made');
            socket.off('answer-made');
            socket.off('remote-media-state');
        };
    }, [socket, stream]);

    // Initiator - Pass initial state? (Can add to offer metadata if needed, focusing on socket events for now)
    const callUser = (id, currentStream) => {
        addLog(`Initiating call to ${id}`);
        // IMPORTANT: trickle: false for simple setups, assumes STUN works
        const peer = new Peer({ initiator: true, trickle: false, stream: currentStream });

        peer.on('signal', (data) => {
            addLog('Generated Signal (Offer)');
            socket.emit('call-user', {
                userToCall: id,
                offer: data,
                from: socket.id
            });
        });

        peer.on('stream', (remoteStream) => {
            addLog('REMOTE STREAM RECEIVED!');
            if (userVideo.current) {
                userVideo.current.srcObject = remoteStream;
            }
        });

        peer.on('error', err => {
            addLog(`Peer Error: ${err.message}`);
            // don't set status to failed immediately on simple errors
        });

        socket.on('call-accepted', (signal) => {
            setCallAccepted(true);
            peer.signal(signal);
            // Sync initial state after connect
            socket.emit('toggle-media', { room: appointmentId, type: 'video', isEnabled: isVideoOn });
            socket.emit('toggle-media', { room: appointmentId, type: 'audio', isEnabled: isMicOn });
        });

        connectionRef.current = peer;
    };

    // Receiver
    const answerCall = (offer, fromId, currentStream) => {
        addLog(`Answering call from ${fromId}`);
        setCallAccepted(true);
        const peer = new Peer({ initiator: false, trickle: false, stream: currentStream });

        peer.on('signal', (data) => {
            addLog('Generated Signal (Answer)');
            socket.emit('make-answer', {
                answer: data,
                to: fromId
            });
        });

        peer.on('stream', (remoteStream) => {
            addLog('REMOTE STREAM RECEIVED!');
            if (userVideo.current) {
                userVideo.current.srcObject = remoteStream;
            }
        });

        peer.on('error', err => {
            addLog(`Peer Error: ${err.message}`);
        });

        peer.signal(offer);
        connectionRef.current = peer;

        // Sync initial state after connect
        socket.emit('toggle-media', { room: appointmentId, type: 'video', isEnabled: isVideoOn });
        socket.emit('toggle-media', { room: appointmentId, type: 'audio', isEnabled: isMicOn });
    };

    const leaveCall = () => {
        setCallEnded(true);
        if (connectionRef.current) connectionRef.current.destroy();
        if (stream) stream.getTracks().forEach(track => track.stop());

        if (user?.role === 'clinic') {
            navigate('/clinic');
        } else {
            navigate('/patient');
        }
    };

    const toggleMic = () => {
        if (stream) {
            const audioTrack = stream.getAudioTracks()[0];
            if (audioTrack) {
                const newState = !isMicOn;
                audioTrack.enabled = newState;
                setIsMicOn(newState);
                // Notify Peer
                socket.emit('toggle-media', { room: appointmentId, type: 'audio', isEnabled: newState });
            }
        }
    };

    const toggleVideo = () => {
        if (stream) {
            const videoTrack = stream.getVideoTracks()[0];
            if (videoTrack) {
                const newState = !isVideoOn;
                videoTrack.enabled = newState;
                setIsVideoOn(newState);
                // Notify Peer
                socket.emit('toggle-media', { room: appointmentId, type: 'video', isEnabled: newState });
            }
        }
    };

    return (
        <div className="relative w-screen h-screen bg-gray-900 overflow-hidden">
            {/* DEBUG OVERLAY */}
            <div style={{ position: 'absolute', top: '80px', left: '20px', zIndex: 100, background: 'rgba(0,0,0,0.7)', color: '#4ade80', padding: '10px', borderRadius: '5px', fontSize: '12px', pointerEvents: 'none' }}>
                <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>Debug Status:</div>
                {debugLogs.map((log, i) => <div key={i}>{log}</div>)}
            </div>

            {/* CONTAINER A: REMOTE VIDEO */}
            {/* If NOT swapped -> Full Screen (Big). If Swapped -> PiP (Small) */}
            <div
                className={isViewSwapped ? pipClass : fullScreenClass}
                onClick={() => isViewSwapped && setIsViewSwapped(false)} // Click small to swap back
            >
                {callAccepted && !callEnded ? (
                    isRemoteVideoOn ? (
                        <>
                            <video
                                playsInline
                                ref={userVideo}
                                autoPlay
                                className="w-full h-full object-cover"
                            />
                            {/* Label Logic: Adjust position based on view size */}
                            <div className={`absolute ${isViewSwapped ? 'bottom-2 right-2 px-2 py-0.5 text-[10px]' : 'top-6 left-1/2 -translate-x-1/2 px-4 py-1 text-sm'} bg-black/40 backdrop-blur-md text-white rounded-full font-medium z-10 border border-white/10`}>
                                Remote User
                            </div>
                        </>
                    ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gray-800 text-gray-400">
                            <div className={`${isViewSwapped ? 'p-4' : 'p-8'} rounded-full bg-gray-700/50 mb-4 animate-pulse`}>
                                <VideoOff size={isViewSwapped ? 32 : 64} />
                            </div>
                            <p className={`${isViewSwapped ? 'text-sm' : 'text-2xl'} font-semibold`}>User Camera Off</p>
                        </div>
                    )
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center gap-4 bg-gray-800">
                        <div className={`animate-spin rounded-full ${isViewSwapped ? 'h-8 w-8 border-2' : 'h-16 w-16 border-4'} border-t-indigo-500 border-gray-600`}></div>
                        {!isViewSwapped && (
                            <>
                                <p className="text-2xl text-white font-semibold animate-pulse">{status}</p>
                                <p className="text-gray-400">Waiting for other person...</p>
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* CONTAINER B: LOCAL VIDEO */}
            {/* If swapped -> Full Screen (Big). If NOT Swapped -> PiP (Small) */}
            <div
                className={isViewSwapped ? fullScreenClass : pipClass}
                onClick={() => !isViewSwapped && setIsViewSwapped(true)} // Click small to swap
            >
                {stream && isVideoOn ? (
                    <>
                        <video
                            playsInline
                            muted
                            ref={myVideo}
                            autoPlay
                            className="w-full h-full object-cover transform scale-x-[-1]"
                        />
                        <div className={`absolute ${!isViewSwapped ? 'bottom-2 right-2 px-2 py-0.5 text-[10px] opacity-0 group-hover:opacity-100' : 'top-6 left-1/2 -translate-x-1/2 px-4 py-1 text-sm'} bg-black/60 text-white rounded transition-opacity`}>
                            You
                        </div>
                    </>
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gray-900 text-gray-500">
                        <VideoOff size={isViewSwapped ? 64 : 32} />
                        <span className={`${isViewSwapped ? 'text-xl' : 'text-xs'} mt-2`}>Camera Off</span>
                    </div>
                )}
            </div>

            {/* Remote Mic Indicator (Floating) */}
            {!isRemoteMicOn && callAccepted && (
                <div className="absolute top-6 left-1/2 transform -translate-x-1/2 bg-red-500/90 text-white px-4 py-2 rounded-full flex items-center gap-2 shadow-lg z-40 animate-bounce">
                    <MicOff size={16} />
                    <span className="text-sm font-medium">Remote User Muted</span>
                </div>
            )}

            {/* 3. Controls (Bottom) */}
            <div className="absolute bottom-10 left-1/2 transform -translate-x-1/2 flex items-center gap-6 z-50 px-8 py-4 bg-gray-900/80 backdrop-blur-md rounded-full shadow-2xl border border-gray-700">
                <button
                    onClick={toggleMic}
                    title={isMicOn ? "Mute Microphone" : "Unmute Microphone"}
                    className={`p-4 rounded-full transition-all duration-200 transform hover:scale-110 ${isMicOn
                        ? 'bg-gray-700 hover:bg-gray-600 text-white'
                        : 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/50'
                        }`}
                >
                    {isMicOn ? <Mic size={24} /> : <MicOff size={24} />}
                </button>

                <button
                    onClick={leaveCall}
                    title="End Call"
                    className="p-5 rounded-full bg-red-600 hover:bg-red-700 text-white shadow-xl shadow-red-600/40 transition-all duration-200 transform hover:scale-110"
                >
                    <PhoneOff size={32} />
                </button>

                <button
                    onClick={toggleVideo}
                    title={isVideoOn ? "Turn Off Camera" : "Turn On Camera"}
                    className={`p-4 rounded-full transition-all duration-200 transform hover:scale-110 ${isVideoOn
                        ? 'bg-gray-700 hover:bg-gray-600 text-white'
                        : 'bg-red-500 hover:bg-red-600 text-white shadow-lg shadow-red-500/50'
                        }`}
                >
                    {isVideoOn ? <Video size={24} /> : <VideoOff size={24} />}
                </button>
            </div>

            {/* Status (Top Left) */}
            <div className="absolute top-6 left-6 z-40 bg-gray-900/60 backdrop-blur-sm px-4 py-2 rounded-lg border border-gray-700 text-white text-sm font-medium flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${callAccepted && !callEnded ? 'bg-green-500 animate-pulse' : 'bg-yellow-500'}`}></div>
                {callAccepted && !callEnded ? 'Connected' : status}
            </div>
        </div>
    );
};

export default VideoCall;
