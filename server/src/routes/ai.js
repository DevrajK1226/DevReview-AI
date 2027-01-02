import { createHash } from 'node:crypto';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { logger } from '../config/logger.js';
import { requireAuth } from '../middleware/auth.js';
import { httpError } from '../middleware/errorHandler.js';
import AiArtifact from '../models/AiArtifact.js';
import { redact } from '../services/redact.js';
import { parseToolOutput, schemaFor, systemFor, TOOLS } from '../services/tools.js';

const body = z.object({
  language: z.enum(['javascript', 'typescript', 'python', 'java', 'cpp']),
  code: z.string().max(50000, 'Code is too long').refine((c) => c.trim(), 'Code is empty')
    .refine((c) => !c.includes('\0'), 'Binary content is not allowed'),
  errorLog: z.string().max(10000, 'Error log is too long').default(''),
  consent: z.literal(true, 'Consent is required to send code to Gemini'),
});

export default function aiRouter(env, runTool) {
  const router = Router();
  router.use(requireAuth(env));
  router.use(rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 40,
    keyGenerator: (req) => req.userId,
    message: { success: false, error: { code: 'RATE_LIMITED', message: 'Hourly tool limit reached' } },
  }));

  router.post('/:tool', async (req, res) => {
    const name = req.params.tool;
    if (!Object.hasOwn(TOOLS, name)) throw httpError(404, 'NOT_FOUND', 'Unknown tool');
    const input = body.parse(req.body);
    const code = redact(input.code).code;
    const errorLog = name === 'debug' ? redact(input.errorLog).code : '';

    let output;
    try {
      const contents = `Language: ${input.language}\n\n<code>\n${code}\n</code>`
        + (errorLog ? `\n<error_log>\n${errorLog}\n</error_log>` : '');
      const text = await runTool({ system: systemFor(name), contents, schema: schemaFor(name) });
      output = parseToolOutput(name, text);
    } catch (err) {
      logger.warn({ reason: err.name, status: err.status, detail: err.status ? err.message : undefined, requestId: req.id }, 'AI tool failed');
      throw httpError(502, 'AI_ERROR', 'The AI tool failed. Please try again.');
    }

    await AiArtifact.create({
      userId: req.userId, type: name, output, aiModel: env.GEMINI_MODEL,
      sourceHash: createHash('sha256').update(code).digest('hex'),
    });
    res.status(201).json({ success: true, data: output });
  });

  return router;
}
