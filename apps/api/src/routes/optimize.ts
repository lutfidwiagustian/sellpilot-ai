import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { SeoOptimizeRequestSchema, isPaidProPlan } from '@sellpilot/shared';
import type { HonoVariables, WorkerBindings } from '../types.js';
import { resolveActorMiddleware, requireQuotaMiddleware } from '../middleware/auth.js';
import { aiRateLimitMiddleware } from '../middleware/rate-limit.js';
import {
  buildSeoPrompts,
  parseAndValidateSeoJson,
  selectAiModel,
  streamGeminiJson
} from '../services/gemini.js';
import { consumeQuotaAndLog, getUserBrandProfile } from '../services/quota-db.js';

export const optimizeRouter = new Hono<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}>();

optimizeRouter.post(
  '/',
  resolveActorMiddleware,
  aiRateLimitMiddleware,
  requireQuotaMiddleware,
  async (c) => {
    const rawBody = await c.req.json().catch(() => null);
    const parsed = SeoOptimizeRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid SEO optimize payload.',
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

    const { systemInstruction, userPrompt } = buildSeoPrompts(reqData, brandProfile);

    return streamSSE(c, async (stream) => {
      try {
        await stream.writeSSE({
          event: 'meta',
          data: JSON.stringify({ modelUsed: model, actionType: 'seo_optimize' })
        });

        const aiExec = await streamGeminiJson({
          apiKey: c.env.GEMINI_API_KEY,
          environment: c.env.ENVIRONMENT,
          model,
          actionType: 'seo_optimize',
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

        const validatedResult = parseAndValidateSeoJson(aiExec.rawJsonText, reqData.platform);
        const updatedQuota = await consumeQuotaAndLog(c.env.DB, {
          userId: actor.userId,
          email: actor.email,
          deviceHash: actor.deviceHash,
          actionType: 'seo_optimize',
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
