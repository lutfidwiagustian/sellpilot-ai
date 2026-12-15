import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { ReviewReplyRequestSchema, isPaidProPlan } from '@sellpilot/shared';
import type { HonoVariables, WorkerBindings } from '../types.js';
import { resolveActorMiddleware, requireQuotaMiddleware } from '../middleware/auth.js';
import { aiRateLimitMiddleware } from '../middleware/rate-limit.js';
import {
  buildReplyPrompts,
  parseAndValidateReplyJson,
  selectAiModel,
  streamGeminiJson
} from '../services/gemini.js';
import { consumeQuotaAndLog, getUserBrandProfile } from '../services/quota-db.js';

export const replyRouter = new Hono<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}>();

replyRouter.post(
  '/',
  resolveActorMiddleware,
  aiRateLimitMiddleware,
  requireQuotaMiddleware,
  async (c) => {
    const rawBody = await c.req.json().catch(() => null);
    const parsed = ReviewReplyRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid review reply payload.',
          issues: parsed.error.issues
        },
        400
      );
    }

    const actor = c.get('actor');
    const reqData = parsed.data;
    const model = selectAiModel(actor.tier, reqData.preferProModel);

    const brandProfile =
      actor.userId && isPaidProPlan(actor.tier)
        ? await getUserBrandProfile(c.env.DB, actor.userId)
        : null;

    const { systemInstruction, userPrompt, fallbackLang } = buildReplyPrompts(reqData, brandProfile);

    return streamSSE(c, async (stream) => {
      try {
        await stream.writeSSE({
          event: 'meta',
          data: JSON.stringify({ modelUsed: model, actionType: 'review_reply' })
        });

        const aiExec = await streamGeminiJson({
          apiKey: c.env.GEMINI_API_KEY,
          environment: c.env.ENVIRONMENT,
          model,
          actionType: 'review_reply',
          systemInstruction,
          userPrompt,
          callbacks: {
            onDelta: async (deltaText) => {
              await stream.writeSSE({
                event: 'chunk',
                data: JSON.stringify({ delta: deltaText })
              });
            }
          }
        });

        const validatedResult = parseAndValidateReplyJson(aiExec.rawJsonText, fallbackLang);
        const updatedQuota = await consumeQuotaAndLog(c.env.DB, {
          userId: actor.userId,
          email: actor.email,
          deviceHash: actor.deviceHash,
          actionType: 'review_reply',
          platform: reqData.platform,
          modelUsed: aiExec.modelUsed,
          inputTokens: aiExec.inputTokens,
          outputTokens: aiExec.outputTokens
        });

        await stream.writeSSE({
          event: 'done',
          data: JSON.stringify({
            result: validatedResult,
            quota: updatedQuota,
            modelUsed: aiExec.modelUsed
          })
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unexpected AI streaming failure.';
        await stream.writeSSE({
          event: 'error',
          data: JSON.stringify({
            code: 'AI_STREAM_ERROR',
            message
          })
        });
      }
    });
  }
);
