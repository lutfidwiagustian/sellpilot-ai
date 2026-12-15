import { Hono } from 'hono';
import { FeedbackSubmissionRequestSchema, sanitizeDomText } from '@sellpilot/shared';
import type { HonoVariables, WorkerBindings } from '../types.js';
import { resolveActorMiddleware } from '../middleware/auth.js';

export const feedbackRouter = new Hono<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}>();

feedbackRouter.post('/', resolveActorMiddleware, async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = FeedbackSubmissionRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Invalid feedback submission payload.'
      },
      400
    );
  }

  const sanitizedMessage = sanitizeDomText(parsed.data.message, 1000);
  if (sanitizedMessage.length < 3) {
    return c.json(
      {
        code: 'VALIDATION_ERROR',
        message: 'Feedback must be at least 3 characters'
      },
      400
    );
  }

  const sanitizedPlatformContext = parsed.data.platformContext
    ? sanitizeDomText(parsed.data.platformContext, 60) || null
    : null;

  const actor = c.get('actor');
  const id = `fbk_${crypto.randomUUID().replace(/-/g, '')}`;

  await c.env.DB.prepare(
    `INSERT INTO feedback_submissions (id, user_id, device_hash, category, message, platform_context)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6)`
  )
    .bind(
      id,
      actor.userId,
      actor.deviceHash,
      parsed.data.category,
      sanitizedMessage,
      sanitizedPlatformContext
    )
    .run();

  return c.json({ ok: true, id }, 201);
});
