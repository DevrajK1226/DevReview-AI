import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  sourceType: { type: String, enum: ['manual', 'upload', 'github'], required: true },
  title: { type: String, default: 'Untitled review', maxlength: 120 },
  filePath: String,
  commitSha: String,
  language: { type: String, enum: ['javascript', 'typescript', 'python', 'java', 'cpp'], required: true },
  codeHash: { type: String, required: true },
  redactedCode: { type: String, maxlength: 50000 },
  summary: String,
  score: { type: Number, min: 0, max: 100 },
  complexity: { time: String, space: String, explanation: String },
  status: { type: String, enum: ['pending', 'completed', 'failed'], default: 'pending' },
  aiModel: String, // not "model", which clashes with Mongoose
  latencyMs: Number,
}, { timestamps: true });

schema.index({ userId: 1, createdAt: -1 });

export default mongoose.model('Review', schema);
