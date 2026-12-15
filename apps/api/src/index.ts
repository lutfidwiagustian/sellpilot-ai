import { Hono } from 'hono';
import { cors } from 'hono/cors';
import type { HonoVariables, WorkerBindings } from './types.js';
import { optimizeRouter } from './routes/optimize.js';
import { replyRouter } from './routes/reply.js';
import { quotaRouter } from './routes/quota.js';
import { authRouter } from './routes/auth.js';
import { checkoutRouter } from './routes/checkout.js';
import { webhooksRouter } from './routes/webhooks.js';
import { feedbackRouter } from './routes/feedback.js';

export function createApp() {
  const app = new Hono<{
    Bindings: WorkerBindings;
    Variables: HonoVariables;
  }>();

  app.use(
    '/api/*',
    cors({
      origin: (origin) => {
        if (!origin) return '*';
        if (
          origin.startsWith('chrome-extension://') ||
          origin.startsWith('extension://') ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:') ||
          origin.endsWith('.pages.dev') ||
          origin.endsWith('.sellpilot.ai') ||
          origin === 'https://sellpilot.ai'
        ) {
          return origin;
        }
        return null;
      },
      allowMethods: ['GET', 'POST', 'PUT', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Device-Id'],
      exposeHeaders: ['Content-Type'],
      maxAge: 86400
    })
  );

  app.get('/health', (c) =>
    c.json({
      service: 'sellpilot-api',
      version: '1.0.0',
      status: 'ok'
    })
  );

  app.route('/api/v1/optimize', optimizeRouter);
  app.route('/api/v1/reply', replyRouter);
  app.route('/api/v1/quota', quotaRouter);
  app.route('/api/v1/auth', authRouter);
  app.route('/api/v1/checkout', checkoutRouter);
  app.route('/api/v1/webhook', webhooksRouter);
  app.route('/api/v1/feedback', feedbackRouter);

  // Blueprint Week 2 shorthand route aliases (/api/* -> same routers as /api/v1/*)
  app.route('/api/optimize', optimizeRouter);
  app.route('/api/reply', replyRouter);
  app.route('/api/quota', quotaRouter);
  app.route('/api/auth', authRouter);
  app.route('/api/checkout', checkoutRouter);
  app.route('/api/webhook', webhooksRouter);
  app.route('/api/feedback', feedbackRouter);

  app.notFound((c) => c.json({ code: 'NOT_FOUND', message: 'Endpoint not found.' }, 404));

  app.onError((err, c) => {
    return c.json(
      {
        code: 'INTERNAL_ERROR',
        message: err.message || 'Internal server error'
      },
      500
    );
  });

  return app;
}

const app = createApp();
export default app;
