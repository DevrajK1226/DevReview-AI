import { createHash } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import { z } from 'zod';
import { logger } from '../config/logger.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../middleware/errorHandler.js';
import Issue from '../models/Issue.js';
import Review from '../models/Review.js';
import { lint, merge } from '../services/analysis.js';
import { redact } from '../services/redact.js';
import { parseResult, score } from '../services/review.js';

const body = z.object({
  language: z.enum(['javascript', 'typescript', 'python', 'java', 'cpp']),
  code: z.string().max(50000, 'Code is too long').refine((c) => c.trim(), 'Code is empty')
    .refine((c) => !c.includes('\0'), 'Binary content is not allowed'),
  sourceType: z.enum(['manual', 'upload']).default('manual'),
  consent: z.literal(true, 'Consent is required to send code to Gemini'),
});

export default function reviewRouter(env, generate, github) {
  const router = Router();
  router.use(requireAuth(env));
  const limiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => req.userId,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'Hourly review limit reached' } },
  });

  // For GitHub reviews the server fetches the file itself, so path and commit can be trusted.
  const loadGithubFile = async (req, res, next) => {
    const target = req.body?.github;
    if (target) {
      const { code, language, filePath, commitSha } = await github.file(
        req.userId, String(target.repo), String(target.path), String(target.sha),
      );
      req.body = { code, language, consent: req.body.consent };
      req.source = { sourceType: 'github', filePath, commitSha, title: filePath.slice(-120) };
    }
    next();
  };

  router.post('/', limiter, loadGithubFile, async (req, res) => {
    const input = body.parse(req.body);
    const safe = redact(input.code);
    const started = Date.now();
    const review = await Review.create({
      userId: req.userId,
      language: input.language,
      sourceType: input.sourceType,
      ...req.source,
      redactedCode: safe.code,
      codeHash: createHash('sha256').update(safe.code).digest('hex'),
      aiModel: env.GEMINI_MODEL,
    });

    let result;
    try {
      const text = await generate({ code: safe.code, language: input.language });
      result = parseResult(text, safe.code.split('\n').length);
    } catch (err) {
      // API errors carry a useful message; parse errors could echo source code, so only their name is logged
      logger.warn({ reason: err.name, status: err.status, detail: err.status ? err.message : undefined, requestId: req.id }, 'AI review failed');
      await review.updateOne({ status: 'failed', latencyMs: Date.now() - started });
      throw httpError(502, 'AI_ERROR', 'The AI review failed. Please try again.');
    }

    const secrets = safe.lines.map((line) => ({
      category: 'security', severity: 'high', source: 'secret-scanner',
      title: 'Possible hard-coded secret', explanation: 'Move secrets to environment variables.',
      startLine: line, endLine: line,
    }));
    const found = merge(
      [...secrets, ...lint(safe.code, input.language)],
      result.issues.map((i) => ({ ...i, source: 'ai' })),
    );
    const issues = await Issue.insertMany(found.map((i) => ({ ...i, reviewId: review.id })));
    review.set({
      summary: result.summary, complexity: result.complexity,
      score: score(found), status: 'completed', latencyMs: Date.now() - started,
    });
    await review.save();
    res.status(201).json({
      success: true,
      data: { review, issues, suggestedCode: result.suggestedCode },
    });
  });

  router.get('/:id', async (req, res) => {
    const review = mongoose.isValidObjectId(req.params.id)
      && await Review.findOne({ _id: req.params.id, userId: req.userId });
    if (!review) throw httpError(404, 'NOT_FOUND', 'Review not found');
    const issues = await Issue.find({ reviewId: review.id });
    res.json({ success: true, data: { review, issues } });
  });

  return router;
}
