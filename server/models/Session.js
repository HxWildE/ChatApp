import mongoose from 'mongoose';

const sessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    userAgent: {
      type: String,
      default: 'Unknown'
    },
    deviceInfo: {
      browser: { type: String, default: 'Unknown Browser' },
      os: { type: String, default: 'Unknown OS' },
      deviceType: { type: String, default: 'Desktop' } // Desktop, Mobile, Tablet
    },
    ipAddress: {
      type: String,
      default: '127.0.0.1'
    },
    lastActive: {
      type: Date,
      default: Date.now
    },
    isValid: {
      type: Boolean,
      default: true,
      index: true
    },
    expiresAt: {
      type: Date,
      required: true
    }
  },
  { timestamps: true }
);

// Automatic MongoDB TTL index: Document deleted automatically when expiresAt timestamp is reached
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Compound index for ultra-fast session query and multi-device listing
sessionSchema.index({ userId: 1, isValid: 1, lastActive: -1 });

const Session = mongoose.model('Session', sessionSchema);

export default Session;
