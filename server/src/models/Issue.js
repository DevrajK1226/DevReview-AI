import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  reviewId: { type: mongoose.Schema.Types.ObjectId, ref: 'Review', required: true },
  category: { type: String, enum: ['bug', 'security', 'performance', 'maintainability', 'style'], required: true },
  severity: { type: String, enum: ['critical', 'high', 'medium', 'low'], required: true },
  source: { type: String, enum: ['ai', 'eslint', 'secret-scanner'], required: true },
  title: { type: String, required: true },
  description: String,
  explanation: String,
  evidence: String,
  suggestedFix: String,
  startLine: { type: Number, min: 1 },
  endLine: {
    type: Number,
    min: 1,
    validate: {
      validator(value) { return this.startLine === undefined || value >= this.startLine; },
      message: 'endLine cannot be before startLine',
    },
  },
  status: { type: String, enum: ['open', 'resolved', 'dismissed'], default: 'open' },
}, { timestamps: true });

schema.index({ reviewId: 1, severity: 1 });

export default mongoose.model('Issue', schema);
