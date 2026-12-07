/**
 * Tumbler Studio API server.
 *
 *   GET  /api/health   → { ok, model }
 *   POST /api/design   → { reply, recipe }   (see shared/api.ts)
 *   /api/auth/…        staff login (auth.ts)
 *   /api/orders, /api/photos, /api/admin/…   (orders.ts)
 *   everything else    the built frontend, when FRONTEND_DIR is set
 *
 * All paths are under BASE_PATH when it is set (e.g. /tumbler/api/health).
 *
 * The Anthropic API key is read from the environment (.env) and never leaves
 * this process.
 */
import path from 'node:path';
import express, { type ErrorRequestHandler } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import type { ApiError } from '../../shared/api.ts';
import { authRoutes } from './auth.ts';
import { config } from './config.ts';
import { designWithClaude, parseDesignRequest } from './design.ts';
import { UserFacingError } from './errors.ts';
import { rateLimit } from './rateLimit.ts';
import { adminRoutes, customerRoutes } from './orders.ts';
import { JsonFileOrderStore } from './storage/orderStore.ts';
import { LocalPhotoStore } from './storage/photoStore.ts';

// Safety net: never listen on the network with an unprotected admin page.
const LOCAL_HOSTS = ['127.0.0.1', 'localhost', '::1'];
if (!LOCAL_HOSTS.includes(config.host) && !config.adminPassword) {
  console.error(`Refusing to start: HOST=${config.host} exposes the admin page, so ADMIN_PASSWORD must be set.`);
  process.exit(1);
}

if (config.basePath && !/^(\/[\w-]+)+$/.test(config.basePath)) {
  console.error(`Refusing to start: BASE_PATH must look like "/tumbler" (got "${config.basePath}").`);
  process.exit(1);
}

const orders = new JsonFileOrderStore(config.dataDir);
const photos = new LocalPhotoStore(config.dataDir);

// The site itself (API + frontend). It is mounted at BASE_PATH below, e.g. "/tumbler" when it shares a domain.
const site = express();
site.disable('x-powered-by');
site.set('trust proxy', config.trustProxy);
site.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'same-origin');
  res.setHeader('X-Frame-Options', 'DENY');
  next();
});
site.use(express.json({ limit: '8mb' }));
site.use('/api/auth', authRoutes());
site.use('/api', customerRoutes(orders, photos));
site.use('/api/admin', adminRoutes(orders, photos));

site.get('/api/health', (_req, res) => {
  res.json({ ok: true, model: config.model, apiKeyConfigured: config.hasApiKey });
});

site.post('/api/design', rateLimit(config.rateLimit), async (req, res) => {
  const designRequest = parseDesignRequest(req.body);
  res.json(await designWithClaude(designRequest));
});

site.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found.' } satisfies ApiError);
});

// Production: this server also serves the built frontend (one container, one domain).
if (config.frontendDir) {
  const dir = path.resolve(config.frontendDir);
  // Vite puts a content hash in asset file names, so they can be cached "forever".
  // fallthrough: false → a missing asset is a real 404, not the app's HTML page.
  site.use('/assets', express.static(path.join(dir, 'assets'), { immutable: true, maxAge: '1y', fallthrough: false }));
  site.use(express.static(dir, { index: false, maxAge: '1h' }));
  // Any other page (/, /admin, …) is the single-page app; it picks the screen itself.
  site.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(dir, 'index.html'));
  });
}

// Turn any error into a safe JSON message. Details go to the server log only.
const onError: ErrorRequestHandler = (err, _req, res, _next) => {
  let status = 500;
  let message = 'Something went wrong on our side. Please try again.';

  if (err instanceof UserFacingError) {
    status = err.status;
    message = err.message;
  } else if (err?.type === 'entity.too.large') {
    status = 413;
    message = 'That image is too large. Please try a smaller one.';
  } else if (err?.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid request.';
  } else if (err?.status === 404) {
    status = 404; // e.g. a missing /assets file
    message = 'Not found.';
  } else if (err instanceof Anthropic.AuthenticationError) {
    console.error('[design] Anthropic API key missing or invalid. Check backend/.env');
    message = 'The AI designer isn’t set up yet. Please tell the shop.';
  } else if (err instanceof Anthropic.RateLimitError || err instanceof Anthropic.InternalServerError) {
    console.error('[design] Anthropic busy:', err.status, err.message);
    status = 503;
    message = 'The AI designer is busy right now. Please try again in a moment.';
  } else if (err instanceof Anthropic.APIError) {
    console.error('[design] Anthropic API error:', err.status, err.message);
    status = 502;
    message = 'The AI designer had a problem. Please try again.';
  } else {
    console.error('[design] Unexpected error:', err);
  }
  res.status(status).json({ error: message } satisfies ApiError);
};
site.use(onError);

// Delete customer photos older than the retention period: now, then once a day.
async function cleanupPhotos() {
  try {
    const n = await photos.deleteOlderThan(config.photoRetentionDays * 86_400_000);
    if (n) console.log(`[photos] deleted ${n} photo(s) older than ${config.photoRetentionDays} days`);
  } catch (err) {
    console.error('[photos] cleanup failed:', err);
  }
}
cleanupPhotos();
setInterval(cleanupPhotos, 86_400_000).unref();

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', config.trustProxy);
app.use(config.basePath || '/', site);

// Express 5 passes listen errors (e.g. port already in use) to this callback instead of throwing.
app.listen(config.port, config.host, (err?: Error) => {
  if (err) {
    console.error(`Could not start the API on ${config.host}:${config.port}: ${err.message}`);
    process.exit(1);
  }
  console.log(`API listening on http://${config.host}:${config.port}${config.basePath}/  (model: ${config.model}, effort: ${config.effort})`);
  if (!config.hasApiKey) {
    console.warn('ANTHROPIC_API_KEY is not set: copy backend/.env.example to backend/.env and add your key.');
  }
});
