import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import messageRouter from './routes/messageRoutes.js';
import userRouter from './routes/userRoutes.js';
import friendRouter from './routes/friendRoutes.js';
import aiRouter from './routes/aiRoutes.js';

const clientUrl = process.env.CLIENT_URL;
const app = express();
app.use(cors({
  origin: function (origin, callback) {
    const allowedOrigins = [
      clientUrl,
      'http://localhost:5173',
      'http://localhost:5003',
      'http://127.0.0.1:5173',
      'http://127.0.0.1:5003'
    ];

    const isAllowed = !origin || allowedOrigins.includes(origin) || (typeof origin === 'string' && origin.endsWith('.vercel.app'));
    if (isAllowed) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

// Apply rate limiting to all requests safely
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500, // Increased to 500 to ensure no accidental blockouts during testing
  standardHeaders: true, 
  legacyHeaders: false, 
});
app.use('/api', limiter); // apply only to API routes

// Dedicated strict rate limiter for image/avatar uploads to protect Render memory & Cloudinary credits
const uploadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute window
  max: 10,             // Max 10 image uploads per minute per IP
  message: { success: false, message: "Upload limit exceeded (max 10 uploads/min). Please try again shortly." },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/messages/send', uploadLimiter);
app.use('/api/auth/update-profile', uploadLimiter);

// Right-sized JSON body limit (6MB) to protect Render 512MB RAM from OOM crashes while accommodating ~3.5MB compressed images
app.use(express.json({ limit: '6mb' }));
app.use(express.urlencoded({ extended: true, limit: '6mb' }));
app.use(cookieParser());

app.use('/api/status', (req, res) => res.send('Server is live !'));
app.use('/api/auth', userRouter);
app.use('/api/messages', messageRouter);
app.use('/api/friends', friendRouter);
app.use('/api/ai', aiRouter);


export default app;
