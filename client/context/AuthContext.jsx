import { createContext, useEffect, useState} from 'react';
import toast from 'react-hot-toast';
import axios from 'axios';
import { io } from 'socket.io-client';

const backendUrl = import.meta.env.VITE_BACKEND_URL;
const api = axios.create({ 
	baseURL: backendUrl,
	withCredentials: true // Important for sending/receiving HTTP-only cookies
});

/* eslint-disable react-refresh/only-export-components */
export const AuthContext = createContext();

export const AuthProvider = ({children}) =>{

	const [authUser, setAuthUser] = useState(null);
	const [isCheckingAuth, setIsCheckingAuth] = useState(true);
	const [onlineUsers, setOnlineUsers] = useState([]);
	const [socket, setSocket] = useState(null);
	const [sessions, setSessions] = useState([]);
	const [isFetchingSessions, setIsFetchingSessions] = useState(false);

	const checkAuth = async () => {
		try {
			const { data } = await api.get("/api/auth/check"); 
			if (data.success) {
				setAuthUser(data.user);
			}
		} catch (error) {
			console.log("Not authenticated", error.message);
		} finally {
			setIsCheckingAuth(false);
		}
	};

	const login = async (state, credentials) => {
		try {
			const { data } = await api.post(`/api/auth/${state}`, credentials);
			if (data.success) {
				setAuthUser(data.userData);
				toast.success(data.message);
			} else {
				toast.error(data.message);
			}
		} catch (error) {
			toast.error(error.message);
		}
	};

	const logout = async () => {
		try {
			await api.post("/api/auth/logout");
			setAuthUser(null);
			setOnlineUsers([]);
			setSessions([]);
			toast.success("Logged out Successfully");
		} catch (error) {
			toast.error("Logout failed: " + error.message);
		}
	};

	const updateProfile = async (body) => {
		try {
			const { data } = await api.put("/api/auth/update-profile", body);
			if (data.success) {
				setAuthUser(data.user);
				toast.success(data.message || "Profile updated successfully");
			} else {
				toast.error(data.message);
			}
		} catch (error) {
			toast.error(error.response?.data?.message || error.message);
		}
	};

	const fetchSessions = async () => {
		if (!authUser) return;
		setIsFetchingSessions(true);
		try {
			const { data } = await api.get("/api/auth/sessions");
			if (data.success) {
				setSessions(data.sessions || []);
			}
		} catch (error) {
			console.error("Failed to fetch sessions:", error.message);
		} finally {
			setIsFetchingSessions(false);
		}
	};

	const revokeSession = async (sessionId) => {
		try {
			const { data } = await api.delete(`/api/auth/sessions/${sessionId}`);
			if (data.success) {
				toast.success(data.message || "Session revoked");
				// If the revoked session was current, log user out
				const revoked = sessions.find((s) => s._id === sessionId);
				if (revoked?.isCurrent) {
					setAuthUser(null);
					setOnlineUsers([]);
					setSessions([]);
				} else {
					setSessions((prev) => prev.filter((s) => s._id !== sessionId));
				}
			}
		} catch (error) {
			toast.error(error.response?.data?.message || "Failed to revoke session");
		}
	};

	const logoutAllSessions = async () => {
		try {
			const { data } = await api.post("/api/auth/logout-all");
			if (data.success) {
				setAuthUser(null);
				setOnlineUsers([]);
				setSessions([]);
				toast.success("Logged out from all devices");
			}
		} catch (error) {
			toast.error(error.response?.data?.message || "Failed to log out all devices");
		}
	};

	// Synchronize socket connection lifecycle strictly with authUser state
	useEffect(() => {
		if (authUser) {
			const newSocket = io(backendUrl, {
				withCredentials: true,
				reconnection: true,
				reconnectionAttempts: 10,
				reconnectionDelay: 1000
			});

			newSocket.on("getOnlineUsers", (userIds) => {
				setOnlineUsers(userIds || []);
			});

			setSocket(newSocket);

			return () => {
				newSocket.disconnect();
				setSocket(null);
			};
		} else {
			setOnlineUsers([]);
		}
	}, [authUser]);

	useEffect(() => {
		// Automatically check auth status using the HTTP-only cookie on mount
		checkAuth();
	}, []);

	const value = {
		axios: api, 
		authUser,
		isCheckingAuth,
		onlineUsers,
		socket,
		sessions,
		isFetchingSessions,
		login,
		logout,
		updateProfile,
		fetchSessions,
		revokeSession,
		logoutAllSessions
	};

	return (
		<AuthContext.Provider value={value}>
			{ children }
		</AuthContext.Provider>
	);

};