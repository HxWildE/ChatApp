import jwt from 'jsonwebtoken';
import Session from '../models/Session.js';
import { parseUserAgent, extractClientIp } from './deviceParser.js';

/**
 * Creates a stateful session in MongoDB and signs a JWT embedding both userId and sessionId.
 * Sets the secure HttpOnly cookie on the response.
 */
export const generateTokenAndSession = async (userId, res, req) => {
  const SESSION_DAYS = 15;
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);

  const rawUserAgent = req?.headers?.['user-agent'] || 'Unknown Device';
  const deviceInfo = parseUserAgent(rawUserAgent);
  const ipAddress = req ? extractClientIp(req) : '127.0.0.1';

  // 1. Create session document in MongoDB (with TTL index)
  const session = await Session.create({
    userId,
    userAgent: rawUserAgent,
    deviceInfo,
    ipAddress,
    expiresAt,
    isValid: true
  });

  // 2. Sign JWT payload with userId + sessionId
  const token = jwt.sign(
    { userId: userId.toString(), sessionId: session._id.toString() },
    process.env.JWT_SECRET,
    { expiresIn: `${SESSION_DAYS}d` }
  );

  // 3. Set secure HttpOnly cookie
  res.cookie('jwt', token, {
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
    httpOnly: true, // prevents client-side JS / XSS access
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'strict',
    secure: process.env.NODE_ENV === 'production'
  });

  return { token, session };
};

// Backward-compatible alias
export const generateToken = generateTokenAndSession;
