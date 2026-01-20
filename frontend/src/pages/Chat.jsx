import React, { useState, useEffect, useRef, useContext } from 'react';
import { useAuth } from '../auth/AuthContext';
import { SocketContext } from '../context/SocketContext';
import api from '../api/axios';
import { Send, User, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';

const Chat = () => {
    const { user, roles } = useAuth();
    const { socket } = useContext(SocketContext);

    const [contacts, setContacts] = useState([]);
    const [selectedContact, setSelectedContact] = useState(null);
    const [messages, setMessages] = useState([]);
    const [newMessage, setNewMessage] = useState('');
    const [myId, setMyId] = useState(null); // Mongo ID
    const [myModel, setMyModel] = useState(''); // Clinic or Patient

    // Typing & Read Receipt State
    const [isTyping, setIsTyping] = useState(false);
    const [remoteTyping, setRemoteTyping] = useState(false);
    const typingTimeoutRef = useRef(null);

    const messagesEndRef = useRef(null);

    const isClinic = roles.includes('clinic');

    // 1. Initialize & Fetch Contacts
    useEffect(() => {
        const initChat = async () => {
            try {
                // Determine Identity (Get Mongo ID)
                let id = null;
                if (isClinic) {
                    const res = await api.get('/clinic/stats');
                    id = res.data.clinicId;
                    setMyModel('Clinic');

                    const patRes = await api.get('/clinic/patients?limit=100');
                    setContacts(patRes.data.data.map(p => ({
                        _id: p._id,
                        name: p.name,
                        role: 'Patient'
                    })));

                } else {
                    try {
                        const profileRes = await api.get('/patient/profile');
                        if (profileRes.data) id = profileRes.data._id;
                    } catch (e) {
                        console.error("Chat Debug: Failed to fetch profile", e);
                    }

                    const apptRes = await api.get('/appointments/my');
                    if (!id) {
                        id = apptRes.data?.data?.length > 0 ? apptRes.data.data[0].patient?._id : null;
                    }

                    if (!id) {
                        toast.error("Could not verify your identity for chat.");
                    }

                    setMyModel('Patient');

                    const uniqueClinics = [];
                    const map = new Map();
                    const appointmentList = apptRes.data?.data || [];

                    for (const item of appointmentList) {
                        if (item.clinic && !map.has(item.clinic._id)) {
                            map.set(item.clinic._id, true);
                            uniqueClinics.push({
                                _id: item.clinic._id,
                                name: `Clinic (Dr. ${item.clinic.name || 'Unknown'})`,
                                role: 'Clinic'
                            });
                        }
                    }
                    setContacts(uniqueClinics);
                }

                if (id) {
                    setMyId(id);
                    if (socket) {
                        socket.emit('join_chat', id);
                    }
                }

            } catch (err) {
                console.error("Chat Init Error", err);
                toast.error("Could not load chat contacts");
            }
        };

        if (user && socket) {
            initChat();
        }
    }, [user, socket, isClinic]);


    // 2. Listeners (Separated for clarity)
    useEffect(() => {
        if (!socket) return;

        socket.on('receive_message', (msg) => {
            setMessages((prev) => [...prev, msg]);
        });

        socket.on('display_typing', () => setRemoteTyping(true));
        socket.on('hide_typing', () => setRemoteTyping(false));

        socket.on('messages_marked_read', () => {
            setMessages(prev => prev.map(msg =>
                msg.sender === myId ? { ...msg, isRead: true } : msg
            ));
        });

        return () => {
            socket.off('receive_message');
            socket.off('display_typing');
            socket.off('hide_typing');
            socket.off('messages_marked_read');
        };
    }, [socket, myId]);


    // 3. Mark Read Logic
    useEffect(() => {
        if (selectedContact && myId) {
            // API Call
            api.put(`/chat/read/${selectedContact._id}`).catch(err => console.error(err));

            // Socket Event
            if (socket) socket.emit('mark_read', { to: selectedContact._id, from: myId });

            // Update local state
            setMessages(prev => prev.map(msg =>
                msg.sender === selectedContact._id ? { ...msg, isRead: true } : msg
            ));
        }
    }, [selectedContact, messages.length, myId]);


    // 4. Fetch History
    useEffect(() => {
        if (!selectedContact || !myId) return;

        const fetchHistory = async () => {
            try {
                const res = await api.get(`/chat/history/${selectedContact._id}`);
                setMessages(res.data);
                scrollToBottom();
            } catch (err) {
                console.error(err);
            }
        };

        fetchHistory();
    }, [selectedContact, myId]);

    // 5. Scroll
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, remoteTyping]); // Scroll when typing indicator appears too


    // 6. Handlers
    const handleTyping = (e) => {
        setNewMessage(e.target.value);

        if (!isTyping && socket && selectedContact) {
            setIsTyping(true);
            socket.emit('typing', { to: selectedContact._id });
        }

        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);

        typingTimeoutRef.current = setTimeout(() => {
            setIsTyping(false);
            if (socket && selectedContact) {
                socket.emit('stop_typing', { to: selectedContact._id });
            }
        }, 2000);
    };

    const handleSend = async (e) => {
        e.preventDefault();
        if (!newMessage.trim() || !selectedContact || !myId) return;

        const msgData = {
            sender: myId,
            receiver: selectedContact._id,
            message: newMessage,
            senderModel: myModel,
            receiverModel: isClinic ? 'Patient' : 'Clinic'
        };

        socket.emit('send_message', msgData);

        setMessages(prev => [...prev, { ...msgData, timestamp: new Date(), isRead: false }]);
        setNewMessage('');
        setIsTyping(false);
        socket.emit('stop_typing', { to: selectedContact._id });
    };

    // Filter messages
    const currentMessages = messages.filter(m =>
        (m.sender === myId && m.receiver === selectedContact?._id) ||
        (m.sender === selectedContact?._id && m.receiver === myId)
    );

    return (
        <div className="flex h-screen bg-gray-100 p-4 gap-4">
            {/* Sidebar */}
            <div className="w-1/3 bg-white rounded-lg shadow-md overflow-hidden flex flex-col">
                <div className="p-4 bg-purple-600 text-white font-bold flex items-center gap-2">
                    <MessageSquare size={20} />
                    <span>Messages</span>
                </div>
                <div className="flex-1 overflow-y-auto">
                    {contacts.length === 0 ? (
                        <p className="p-4 text-gray-500 text-center">No contacts found.</p>
                    ) : (
                        contacts.map(contact => (
                            <div
                                key={contact._id}
                                onClick={() => setSelectedContact(contact)}
                                className={`p-4 border-b cursor-pointer hover:bg-gray-50 flex items-center gap-3 ${selectedContact?._id === contact._id ? 'bg-purple-50' : ''}`}
                            >
                                <div className="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center text-gray-600">
                                    <User size={20} />
                                </div>
                                <div>
                                    <p className="font-semibold">{contact.name}</p>
                                    <p className="text-xs text-gray-400">{contact.role || 'User'}</p>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>

            {/* Chat Area */}
            <div className="flex-1 bg-white rounded-lg shadow-md flex flex-col overflow-hidden">
                {selectedContact ? (
                    <>
                        <div className="p-4 border-b bg-gray-50 font-bold text-gray-700">
                            {selectedContact.name}
                        </div>

                        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-100">
                            {currentMessages.map((msg, idx) => {
                                const isMe = msg.sender === myId;
                                return (
                                    <div key={idx} className={`flex ${isMe ? 'justify-end' : 'justify-start'}`}>
                                        <div className={`max-w-[70%] p-3 rounded-lg shadow-sm ${isMe ? 'bg-purple-600 text-white' : 'bg-white text-gray-800'}`}>
                                            <p>{msg.message}</p>
                                            <div className={`flex items-center justify-end gap-1 mt-1 ${isMe ? 'text-purple-200' : 'text-gray-400'}`}>
                                                <span className="text-[10px]">
                                                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                                </span>
                                                {isMe && (
                                                    <span className="text-xs font-bold ml-1">
                                                        {msg.isRead ? '✓✓' : '✓'}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}

                            {/* Typing Bubble */}
                            {remoteTyping && (
                                <div className="flex justify-start animate-pulse">
                                    <div className="bg-gray-200 text-gray-500 p-3 rounded-lg text-sm italic">
                                        Typing...
                                    </div>
                                </div>
                            )}

                            <div ref={messagesEndRef} />
                        </div>

                        <form onSubmit={handleSend} className="p-4 bg-white border-t flex gap-2">
                            <input
                                type="text"
                                value={newMessage}
                                onChange={handleTyping}
                                placeholder="Type a message..."
                                className="flex-1 border rounded-full px-4 py-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                            />
                            <button
                                type="submit"
                                className="bg-purple-600 text-white p-3 rounded-full hover:bg-purple-700 transition"
                            >
                                <Send size={20} />
                            </button>
                        </form>
                    </>
                ) : (
                    <div className="flex-1 flex items-center justify-center text-gray-400 flex-col gap-3">
                        <MessageSquare size={48} />
                        <p>Select a contact to start chatting</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Chat;
