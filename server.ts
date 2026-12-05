import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import {
  REPLAY_STAGES,
  buildEvaluatedAlert,
  evaluateStation,
  formatMytTimestamp,
  parseDataMode,
  parseLanguage,
  parseReplayStage,
  stepReplayStage,
} from './src/shared/rules';
import type { ReplayStageKey } from './src/shared/types';
import {
  answerSafetyQuestionWithGemini,
  synthesizeSpeechWithGemini,
  verifyRumourWithGemini,
} from './server/gemini';
import {
  getCachedStationCount,
  getCachedStationsSync,
  getLiveStations,
  startBackgroundPoller,
} from './server/liveFeed';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number.parseInt(process.env.PORT ?? '3000', 10) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Validates image magic bytes so renamed non-image files are rejected.
 */
function hasValidImageSignature(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_BYTES,
    files: 1,
    fields: 10,
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_IMAGE_MIMES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported image format. Please upload PNG, JPG, or WEBP (max 5MB).'));
    }
  },
});

// Server-side replay cursor for POST /api/replay/step callers
let currentReplayStage: ReplayStageKey = 'bahaya';

function resolveOrigin(req: Request): string {
  const configured = process.env.APP_URL?.trim();
  const protoHeader = req.headers['x-forwarded-proto'];
  const proto =
    typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'http';
  const hostHeader = req.headers['x-forwarded-host'] ?? req.headers.host;
  const host = typeof hostHeader === 'string' ? hostHeader.split(',')[0].trim() : '';
  if (host) {
    return `${proto}://${host}`;
  }
  if (configured && configured.startsWith('http') && !configured.includes('MY_APP_URL')) {
    return configured;
  }
  return `http://localhost:${PORT}`;
}

function sanitizeStationId(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64);
  return cleaned.length > 0 ? cleaned : null;
}

async function createServer() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Strict security headers (avoid X-Frame-Options so AI Studio iframe preview works)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Restrict JSON body size (supports up to ~7MB base64 screenshot payload)
  app.use(express.json({ limit: '8mb' }));
  app.use(express.urlencoded({ extended: false, limit: '256kb' }));

  // Start background polling for api.data.gov.my/flood-warning
  startBackgroundPoller();

  // 1. GET /api/health
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      service: 'my-floodguard',
      live_stations_cached: getCachedStationCount(),
      replay_stage: currentReplayStage,
      gemini_configured: Boolean(
        process.env.GEMINI_API_KEY?.trim() &&
          process.env.GEMINI_API_KEY?.trim() !== 'MY_GEMINI_API_KEY'
      ),
      timestamp_myt: formatMytTimestamp(),
    });
  });

  // 2. GET /api/live/stations
  app.get('/api/live/stations', async (req: Request, res: Response) => {
    const stateFilter =
      typeof req.query.state === 'string' ? req.query.state.trim().slice(0, 60) : undefined;
    const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';

    const result = await getLiveStations({ forceRefresh, stateFilter });
    res.json(result);
  });

  // 3. GET /api/alerts/latest
  app.get('/api/alerts/latest', async (req: Request, res: Response) => {
    const mode = parseDataMode(req.query.mode, 'replay');
    const lang = parseLanguage(req.query.lang, 'ms');
    const stationId = sanitizeStationId(req.query.station_id ?? req.query.station);
    const requestedStage = parseReplayStage(req.query.stage) ?? currentReplayStage;
    const origin = resolveOrigin(req);

    if (mode === 'live') {
      const feed = await getLiveStations();
      if (feed.stations.length > 0) {
        const picked =
          (stationId && feed.stations.find((s) => s.station_id === stationId)) ||
          feed.stations[0];

        const alert = buildEvaluatedAlert({
          reading: picked,
          mode: 'live',
          upstreamStatus: feed.upstream_status === 'cached' ? 'cached' : 'live',
          lang,
          origin,
        });
        res.json(alert);
        return;
      }

      // Graceful resilience: fall back cleanly to labelled Replay Mode if upstream & cache are empty
      const replayReading = REPLAY_STAGES[requestedStage].station;
      const fallbackAlert = buildEvaluatedAlert({
        reading: replayReading,
        mode: 'replay',
        upstreamStatus: 'fallback_replay',
        lang,
        origin,
        stage: requestedStage,
      });
      res.json(fallbackAlert);
      return;
    }

    const stageDef = REPLAY_STAGES[requestedStage];
    const alert = buildEvaluatedAlert({
      reading: stageDef.station,
      mode: 'replay',
      upstreamStatus: 'replay',
      lang,
      origin,
      stage: stageDef.key,
    });
    res.json(alert);
  });

  // 4. POST /api/replay/step
  app.post('/api/replay/step', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawAction = typeof body.action === 'string' ? body.action.toLowerCase() : 'set';
    const action =
      rawAction === 'next' || rawAction === 'prev' || rawAction === 'reset' || rawAction === 'set'
        ? rawAction
        : 'set';
    const targetStage = parseReplayStage(body.stage) ?? undefined;
    const baseStage = parseReplayStage(body.current_stage) ?? currentReplayStage;
    const lang = parseLanguage(body.lang, 'ms');

    currentReplayStage = stepReplayStage(baseStage, action, targetStage);
    const stageDef = REPLAY_STAGES[currentReplayStage];
    const alert = buildEvaluatedAlert({
      reading: stageDef.station,
      mode: 'replay',
      upstreamStatus: 'replay',
      lang,
      origin: resolveOrigin(req),
      stage: stageDef.key,
    });
    res.json(alert);
  });

  // 5. POST /api/rumour/verify (supports multipart/form-data OR JSON with optional image_data_url)
  app.post(
    '/api/rumour/verify',
    (req: Request, res: Response, next: NextFunction) => {
      const ct = req.headers['content-type'] ?? '';
      if (ct.includes('multipart/form-data')) {
        upload.single('image')(req, res, (err: unknown) => {
          if (err) {
            const msg =
              err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE'
                ? 'Image exceeds 5MB maximum upload size.'
                : err instanceof Error
                ? err.message
                : 'Invalid image upload.';
            res.status(400).json({ error: msg });
            return;
          }
          next();
        });
        return;
      }
      next();
    },
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as Record<string, unknown>;
      const messageText =
        typeof body.message_text === 'string' ? body.message_text.trim().slice(0, 4000) : '';
      const mode = parseDataMode(body.mode, 'replay');
      const lang = parseLanguage(body.lang, 'ms');
      const stage = parseReplayStage(body.stage) ?? currentReplayStage;
      const stationId = sanitizeStationId(body.station_id);

      let imagePayload: { mimeType: string; base64Data: string } | undefined;

      if (req.file) {
        if (!hasValidImageSignature(req.file.buffer, req.file.mimetype)) {
          res.status(400).json({
            error: 'Uploaded file signature does not match PNG, JPG, or WEBP.',
          });
          return;
        }
        imagePayload = {
          mimeType: req.file.mimetype,
          base64Data: req.file.buffer.toString('base64'),
        };
      } else if (typeof body.image_data_url === 'string' && body.image_data_url.trim()) {
        const match = body.image_data_url
          .trim()
          .match(/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/);
        if (!match) {
          res.status(400).json({
            error: 'Unsupported image format. Allowed types: PNG, JPEG, WEBP.',
          });
          return;
        }
        const mimeType = match[1];
        const base64Clean = match[2].replace(/\s+/g, '');
        const buffer = Buffer.from(base64Clean, 'base64');
        if (buffer.length > MAX_IMAGE_BYTES) {
          res.status(400).json({ error: 'Image exceeds 5MB maximum upload size.' });
          return;
        }
        if (!hasValidImageSignature(buffer, mimeType)) {
          res.status(400).json({
            error: 'Image bytes do not match declared PNG, JPEG, or WEBP format.',
          });
          return;
        }
        imagePayload = { mimeType, base64Data: base64Clean };
      }

      if (!messageText && !imagePayload) {
        res.status(400).json({
          error: 'Please paste a message or upload a screenshot image to verify.',
        });
        return;
      }

      const cachedLive = getCachedStationsSync();
      const replayEval = evaluateStation(REPLAY_STAGES[stage].station);
      const activeStation =
        mode === 'live' && cachedLive.length > 0
          ? cachedLive.find((s) => s.station_id === stationId) ?? cachedLive[0]
          : replayEval;

      const result = await verifyRumourWithGemini({
        messageText,
        image: imagePayload,
        activeStation,
        allStations: cachedLive.length > 0 ? cachedLive : [evaluateStation(REPLAY_STAGES.bahaya.station)],
        lang,
        mode,
      });

      res.json(result);
    }
  );

  // 6. POST /api/ask
  app.post('/api/ask', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const question =
      typeof body.question === 'string' ? body.question.trim().slice(0, 1000) : '';
    const lang = parseLanguage(body.lang, 'ms');

    if (!question) {
      res.status(400).json({ error: 'Please enter a Malaysian flood safety question.' });
      return;
    }

    const answer = await answerSafetyQuestionWithGemini({ question, lang });
    res.json(answer);
  });

  // 7. POST /api/tts — Server-side native neural speech synthesis (ms, en, zh, ta)
  app.post('/api/tts', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const text = typeof body.text === 'string' ? body.text.trim().slice(0, 1200) : '';
    const lang = parseLanguage(body.lang, 'ms');

    if (!text) {
      res.status(400).json({ error: 'Text is required for speech synthesis.' });
      return;
    }

    try {
      const { wav, cached, voice } = await synthesizeSpeechWithGemini({ text, lang });
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wav.length));
      res.setHeader('Cache-Control', 'private, max-age=3600');
      res.setHeader('X-TTS-Cache', cached ? 'HIT' : 'MISS');
      res.setHeader('X-TTS-Voice', voice);
      res.status(200).send(wav);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate voice audio.';
      console.error('[MY-FloodGuard TTS error]', msg);
      res.status(503).json({
        error: 'Unable to synthesize voice audio right now. Please try again shortly.',
      });
    }
  });

  // Catch-all for unknown /api/* routes (never expose stack traces)
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Frontend middleware / static serving
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { maxAge: '1h' }));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build not found. Run npm run build first.');
      }
    });
  }

  // Safe error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[MY-FloodGuard server error]', err instanceof Error ? err.message : err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unable to process request right now. For emergencies call 999.' });
    }
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MY-FloodGuard listening on http://localhost:${PORT} (${IS_PROD ? 'prod' : 'dev'})`);
  });
}

void createServer();
