import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  refreshTokenHash: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }, // TTL: MongoDB removes expired sessions
  revokedAt: { type: Date, default: null },
}, { timestamps: true });

export default mongoose.model('Session', schema);
