import { z } from 'zod';
import { QuotaSnapshotSchema } from './quota.js';
import { SeoOptimizeResultSchema } from './seo.js';
import { ReviewReplyResultSchema } from './reply.js';

export const StreamMetaEventSchema = z.object({
  modelUsed: z.string(),
  actionType: z.enum(['seo_optimize', 'review_reply'])
});
export type StreamMetaEvent = z.infer<typeof StreamMetaEventSchema>;

export const StreamChunkEventSchema = z.object({
  delta: z.string()
});
export type StreamChunkEvent = z.infer<typeof StreamChunkEventSchema>;

export const StreamSeoDoneEventSchema = z.object({
  result: SeoOptimizeResultSchema,
  quota: QuotaSnapshotSchema,
  modelUsed: z.string()
});
export type StreamSeoDoneEvent = z.infer<typeof StreamSeoDoneEventSchema>;

export const StreamReplyDoneEventSchema = z.object({
  result: ReviewReplyResultSchema,
  quota: QuotaSnapshotSchema,
  modelUsed: z.string()
});
export type StreamReplyDoneEvent = z.infer<typeof StreamReplyDoneEventSchema>;

export const StreamErrorEventSchema = z.object({
  code: z.string(),
  message: z.string()
});
export type StreamErrorEvent = z.infer<typeof StreamErrorEventSchema>;
