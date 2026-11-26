import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Session from '../models/Session.js';

export const protectRoute = async (req, res, next) => {
  try {
    const token = req.cookies.jwt;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized - No authentication token provided'
      });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (!decoded || !decoded.userId) {
      return res.status(401).json({
        success: false,
        message: 'Unauthorized - Invalid or malformed token'
      });
    }

    // 1. Session Verification (If sessionId is present in token)
    if (decoded.sessionId) {
      const session = await Session.findById(decoded.sessionId);

      if (!session || !session.isValid) {
        // Clear cookie if session is revoked
        res.cookie('jwt', '', { maxAge: 0 });
        return res.status(401).json({
          success: false,
          message: 'Session has been revoked or expired. Please log in again.'
        });
      }

      if (session.expiresAt && session.expiresAt < new Date()) {
        res.cookie('jwt', '', { maxAge: 0 });
        return res.status(401).json({
          success: false,
          message: 'Session has expired. Please log in again.'
        });
      }

      // Throttled lastActive update: update if last active was > 60 seconds ago
      const now = new Date();
      if (!session.lastActive || now.getTime() - new Date(session.lastActive).getTime() > 60 * 1000) {
        session.lastActive = now;
        session.save().catch((err) => console.error('Error updating session lastActive:', err.message));
      }

      req.session = session;
    }

    // 2. User Verification
    const user = await User.findById(decoded.userId).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account not found'
      });
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      res.cookie('jwt', '', { maxAge: 0 });
      return res.status(401).json({
        success: false,
        message: 'Session expired. Please log in again.'
      });
    }

    res.status(401).json({
      success: false,
      message: 'Unauthorized - Authentication failed'
    });
  }
};
