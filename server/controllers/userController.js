import { generateTokenAndSession } from '../utils/jwt.js';
import cloudinary from '../config/cloudinary.js';
import User from '../models/User.js';
import Session from '../models/Session.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { io } from '../socket/socket.js';

export const signup = async (req, res) => {
  try {
    const { fullName, email, password, bio } = req.body;

    const user = await User.findOne({ email });

    if (user) {
      return res.status(409).json({
        success: false,
        message: 'Account Already exists '
      });
    }

    const salt = await bcrypt.genSalt();
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      fullName,
      email,
      password: hashedPassword,
      bio
    });

    const { session } = await generateTokenAndSession(newUser._id, res, req);
    
    res.status(201).json({
      success: true,
      userData: newUser,
      sessionId: session?._id,
      message: 'Account Created Successfully '
    });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const userData = await User.findOne({ email });

    if (!userData) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Credentials'
      });
    }

    const isPasswordCorrect = await bcrypt.compare(password, userData.password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: 'Invalid Credentials'
      });
    }

    const { session } = await generateTokenAndSession(userData._id, res, req);

    res.status(200).json({
      success: true,
      userData,
      sessionId: session?._id,
      message: 'Login Successful'
    });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};

export const logout = async (req, res) => {
  try {
    const token = req.cookies.jwt;
    if (token) {
      try {
        const decoded = jwt.decode(token);
        if (decoded?.sessionId) {
          await Session.findByIdAndUpdate(decoded.sessionId, { isValid: false });
        }
      } catch (e) {
        // Ignore decode failure
      }
    }

    res.cookie('jwt', '', { maxAge: 0 });
    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: 'Server error' });
  }
};

export const checkAuth = (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user,
    sessionId: req.session?._id
  });
};

/**
 * Returns all active sessions for the current authenticated user
 */
export const getSessions = async (req, res) => {
  try {
    const userId = req.user._id;
    const currentSessionId = req.session?._id?.toString();

    const activeSessions = await Session.find({
      userId,
      isValid: true,
      expiresAt: { $gt: new Date() }
    }).sort({ lastActive: -1 });

    const formattedSessions = activeSessions.map((s) => ({
      _id: s._id,
      deviceInfo: s.deviceInfo,
      ipAddress: s.ipAddress,
      lastActive: s.lastActive,
      createdAt: s.createdAt,
      isCurrent: currentSessionId ? s._id.toString() === currentSessionId : false
    }));

    res.status(200).json({
      success: true,
      sessions: formattedSessions
    });
  } catch (error) {
    console.error('Error in getSessions:', error.message);
    res.status(500).json({ success: false, message: 'Failed to retrieve active sessions' });
  }
};

/**
 * Revokes a specific session belonging to the user
 */
export const revokeSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user._id;

    const session = await Session.findOne({ _id: sessionId, userId });

    if (!session) {
      return res.status(404).json({
        success: false,
        message: 'Session not found or does not belong to user'
      });
    }

    session.isValid = false;
    await session.save();

    // If revoking current active session, invalidate client cookie
    if (req.session && req.session._id.toString() === sessionId) {
      res.cookie('jwt', '', { maxAge: 0 });
    }

    // Terminate any active socket connection for this session immediately
    if (io && io.of("/").sockets) {
      for (const [id, socket] of io.of("/").sockets) {
        if (socket.sessionId === sessionId) {
          socket.disconnect(true);
        }
      }
    }

    res.status(200).json({
      success: true,
      message: 'Session revoked successfully'
    });
  } catch (error) {
    console.error('Error in revokeSession:', error.message);
    res.status(500).json({ success: false, message: 'Failed to revoke session' });
  }
};

/**
 * Global Logout: Revokes all sessions for the user across all devices
 */
export const logoutAllSessions = async (req, res) => {
  try {
    const userId = req.user._id;

    await Session.updateMany({ userId }, { isValid: false });

    res.cookie('jwt', '', { maxAge: 0 });

    // Disconnect all sockets belonging to this userId
    if (io && io.of("/").sockets) {
      for (const [id, socket] of io.of("/").sockets) {
        if (socket.userId === userId.toString()) {
          socket.disconnect(true);
        }
      }
    }

    res.status(200).json({
      success: true,
      message: 'All sessions logged out successfully'
    });
  } catch (error) {
    console.error('Error in logoutAllSessions:', error.message);
    res.status(500).json({ success: false, message: 'Failed to log out all sessions' });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const { profilePic, bio, fullName } = req.body;
    const userId = req.user._id;

    const updateData = {};
    if (fullName !== undefined) updateData.fullName = fullName;
    if (bio !== undefined) updateData.bio = bio;

    if (profilePic) {
      const isBase64Image = typeof profilePic === 'string' && /^data:image\/(jpeg|png|webp|gif|heic|jpg);base64,/i.test(profilePic);
      if (!isBase64Image) {
        return res.status(400).json({ 
          success: false, 
          message: "Invalid avatar format. Only Base64-encoded image data URIs (JPEG, PNG, WebP, GIF, HEIC) are permitted." 
        });
      }

      if (profilePic.length > 5 * 1024 * 1024) {
        return res.status(400).json({ 
          success: false, 
          message: "Avatar payload exceeds maximum limit of 3.5MB. Please upload a smaller image." 
        });
      }

      const upload = await cloudinary.uploader.upload(profilePic, {
        folder: "profile_pics",
        resource_type: "image",
        format: "jpg",
        transformation: [
          { width: 500, height: 500, crop: "fill", gravity: "face", quality: "auto" }
        ]
      });
      updateData.profilePic = upload.secure_url;
    }

    const updatedUser = await User.findByIdAndUpdate(userId, updateData, { new: true }).select('-password');

    res.status(200).json({ success: true, user: updatedUser, message: 'Profile updated successfully' });
  } catch (error) {
    console.log(error.message);
    res.status(500).json({ success: false, message: error.message });
  }
};