import { createContext, useContext, useEffect, useState } from 'react'
import { AuthContext } from './AuthContext';
import toast from 'react-hot-toast';

/* eslint-disable react-refresh/only-export-components */
export const ChatContext = createContext();

export const ChatProvider = ({ children }) => {

    const [messages, setMessages] = useState([]);
    const [users, setUsers] = useState([]);
    const [selectedUser, setSelectedUser] = useState(null);
    const [unseenMessages, setunseenMessages] = useState({});
    const [incomingRequestsCount, setIncomingRequestsCount] = useState(0);
    const [aiSuggestionsEnabled, setAiSuggestionsEnabled] = useState(() => {
        try {
            const saved = localStorage.getItem('nexus_ai_smart_replies_enabled');
            return saved !== null ? JSON.parse(saved) : true;
        } catch {
            return true;
        }
    });

    const toggleAiSuggestions = () => {
        setAiSuggestionsEnabled(prev => {
            const nextVal = !prev;
            try {
                localStorage.setItem('nexus_ai_smart_replies_enabled', JSON.stringify(nextVal));
            } catch (e) {
                console.error("Failed to save to localStorage", e);
            }
            toast.success(nextVal ? "✨ AI Smart Replies enabled" : "AI Smart Replies disabled");
            return nextVal;
        });
    };

    const { socket, axios, authUser } = useContext(AuthContext);


    const getUsers = async () => {
        try {
            const { data } = await axios.get("/api/messages/users");
            if (data.success) {
                setUsers(data.users);
                setunseenMessages(data.unseenMessages);
            }
        } catch (error) {
            toast.error(error.message);
        }
    };

    const fetchRequestsCount = async () => {
        if (!authUser) return;
        try {
            const { data } = await axios.get("/api/friends/requests");
            if (data.success) {
                setIncomingRequestsCount(data.received?.length || 0);
            }
        } catch (error) {
            console.error("Failed to fetch requests count", error);
        }
    };

    const getMessages = async (userId, page = 1) => {
        try {
            const { data } = await axios.get(`/api/messages/${userId}?page=${page}&limit=20`);
            if (data.success) {
                if (page === 1) {
                    setMessages(data.messages);
                    // Mark as seen in real-time via socket
                    if (socket) {
                        socket.emit("markAsSeen", { senderId: userId });
                    }
                } else {
                    setMessages(prev => {
                        const existingIds = new Set(prev.map(m => m._id));
                        const newMessages = data.messages.filter(m => !existingIds.has(m._id));
                        return [...newMessages, ...prev]; // Prepend older messages
                    });
                }
                return data.pagination;
            }
        } catch (error) {
            toast.error(error.message);
            return null;
        }
    };

    const sendMessage = async (messageData, retryTempId = null) => {
        if (!selectedUser?._id) return;

        const tempId = retryTempId || `temp-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

        if (!retryTempId) {
            // Optimistic UI update: Instantly append message to screen (0ms latency!)
            const optimisticMsg = {
                _id: tempId,
                senderId: authUser?._id,
                receiverId: selectedUser._id,
                text: messageData.text || '',
                image: messageData.image || null,
                status: 'sending',
                createdAt: new Date().toISOString(),
                retryData: messageData
            };
            setMessages((prevMessages) => [...prevMessages, optimisticMsg]);
        } else {
            // Retrying: reset status back to sending
            setMessages((prevMessages) =>
                prevMessages.map((m) => (m._id === retryTempId ? { ...m, status: 'sending' } : m))
            );
        }

        try {
            const { data } = await axios.post(`/api/messages/send/${selectedUser._id}`, messageData);
            if (data.success && data.newMessage) {
                // Server confirmed: replace temporary message with real DB message
                setMessages((prevMessages) =>
                    prevMessages.map((m) => (m._id === tempId ? data.newMessage : m))
                );
            } else {
                setMessages((prevMessages) =>
                    prevMessages.map((m) => (m._id === tempId ? { ...m, status: 'failed', retryData: messageData } : m))
                );
                toast.error(data.message || "Failed to send");
            }
        } catch (error) {
            // Network failure / 500 error: mark message as failed with tap-to-retry
            setMessages((prevMessages) =>
                prevMessages.map((m) => (m._id === tempId ? { ...m, status: 'failed', retryData: messageData } : m))
            );
            toast.error("Message not sent. Tap to retry.");
        }
    };

    const subscribetoMessages = async () => {
        if (!socket) return;

        socket.on("newMessage", (newMessage) => {
            // App-Level ACK: notify sender that their message was delivered to receiver device
            socket.emit("messageDelivered", { 
                messageId: newMessage._id, 
                senderId: newMessage.senderId 
            });

            if (selectedUser && (newMessage.senderId === selectedUser._id || String(newMessage.senderId) === String(selectedUser._id))) {
                newMessage.status = 'seen';
                setMessages((prevMessages) => [...prevMessages, newMessage]);
                socket.emit("markAsSeen", { senderId: newMessage.senderId });
                axios.get(`/api/messages/mark/${newMessage._id}`);
            } else {
                setunseenMessages((prevUnseenMessages) => ({
                    ...prevUnseenMessages,
                    [newMessage.senderId]: (prevUnseenMessages[newMessage.senderId] || 0) + 1
                }));
            }
        });

        // Real-time Delivery ACK updates (sent -> delivered)
        socket.on("messageStatusUpdated", ({ messageId, status }) => {
            setMessages((prev) => prev.map(m => (m._id === messageId || String(m._id) === String(messageId)) ? { ...m, status } : m));
        });

        // Real-time Seen ACK updates (turns double-blue when friend opens chat)
        socket.on("messagesSeen", ({ receiverId }) => {
            setMessages((prev) => prev.map(m => {
                if (m.receiverId === receiverId || String(m.receiverId) === String(receiverId)) {
                    return { ...m, status: 'seen' };
                }
                return m;
            }));
        });

        socket.on("friendRequestReceived", (request) => {
            toast.success(`${request.sender?.fullName || "Someone"} sent you a friend request!`, {
                icon: "👋",
                duration: 4000
            });
            setIncomingRequestsCount(prev => prev + 1);
        });

        socket.on("friendRequestAccepted", (data) => {
            toast.success(`${data.acceptedBy?.fullName || "Your friend"} accepted your friend request!`, {
                icon: "🎉",
                duration: 4000
            });
            getUsers();
        });
    };

    const unsubscribeFromMessages = () => {
        if (!socket) return;
        socket.off("newMessage");
        socket.off("messageStatusUpdated");
        socket.off("messagesSeen");
        socket.off("friendRequestReceived");
        socket.off("friendRequestAccepted");
    };


    useEffect(() => {
        subscribetoMessages();
        return () => unsubscribeFromMessages();
    }, [socket, selectedUser]);

    useEffect(() => {
        if (authUser) {
            fetchRequestsCount();
        }
    }, [authUser]);

    const value = {
        messages,
        users,
        selectedUser,
        getUsers,
        getMessages,
        sendMessage,
        setSelectedUser,
        unseenMessages,
        setUnseenMessages: setunseenMessages,
        incomingRequestsCount,
        setIncomingRequestsCount,
        fetchRequestsCount,
        aiSuggestionsEnabled,
        toggleAiSuggestions
    };


    return (
        <ChatContext.Provider value={value}>
            {children}
        </ChatContext.Provider>
    );
};