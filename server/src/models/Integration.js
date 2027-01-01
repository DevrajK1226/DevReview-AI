import mongoose from 'mongoose';

export default mongoose.model('Integration', new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  githubId: { type: Number, required: true },
  login: { type: String, required: true },
  token: { data: String, iv: String, tag: String },
}, { timestamps: true }));
