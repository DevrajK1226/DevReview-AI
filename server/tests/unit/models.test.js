import mongoose from 'mongoose';
import { describe, expect, it } from 'vitest';
import Issue from '../../src/models/Issue.js';
import Review from '../../src/models/Review.js';

const id = () => new mongoose.Types.ObjectId();

describe('review models', () => {
  it('requires an owner and a supported language', async () => {
    const { errors } = await new Review({ language: 'cobol' }).validate().catch((err) => err);
    expect(Object.keys(errors)).toEqual(expect.arrayContaining(['userId', 'language', 'codeHash']));
  });

  it('rejects a reversed line range', async () => {
    const issue = new Issue({
      reviewId: id(), category: 'bug', severity: 'high', source: 'ai', title: 't', startLine: 5, endLine: 2,
    });
    await expect(issue.validate()).rejects.toThrow('endLine cannot be before startLine');
  });
});
