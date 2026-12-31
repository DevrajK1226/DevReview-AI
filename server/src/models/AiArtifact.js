import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: { type: String, required: true },
  output: { type: Object, required: true },
  aiModel: String,
  sourceHash: { type: String, required: true },
}, { timestamps: true });

schema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('AiArtifact', schema);
