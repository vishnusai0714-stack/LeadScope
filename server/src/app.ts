import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import { requestId } from './middleware/request-id.js';
import { csrfProtection, generateCsrfToken } from './middleware/csrf.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { apiRouter } from './routes/index.js';

export function createApp() {
  const app = express();

  // Trust one proxy only when the deployment explicitly enables it. Trusting
  // forwarded IP headers without a proxy lets clients bypass rate limits.
  app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
  app.disable('x-powered-by');

  app.use(helmet());
  const allowedOrigin = process.env.CLIENT_ORIGIN || 'http://localhost:5173';
  app.use(
    cors({
      origin(origin, callback) {
        // Allow same-origin/server-to-server requests with no Origin header.
        callback(null, !origin || origin === allowedOrigin);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-XSRF-TOKEN', 'X-Request-Id'],
      exposedHeaders: ['X-Request-Id', 'Content-Disposition'],
      maxAge: 600,
    }),
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '100kb' }));
  app.use(express.urlencoded({ extended: false }));
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

  app.use(requestId);

  // Issue a non-HttpOnly CSRF token cookie for cookie-authenticated mutation endpoints.
  app.use((_req, res, next) => {
    if (!_req.cookies?.['XSRF-TOKEN']) {
      res.cookie('XSRF-TOKEN', generateCsrfToken(), {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    }
    next();
  });

  app.use(csrfProtection);

  // Strict rate limiting for authentication endpoints.
  app.use(
    '/api/auth',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 20,
      standardHeaders: true,
      legacyHeaders: false,
      // Only credential and rotation attempts count. Session reads and logout
      // must keep working for normal page loads.
      skip: (req) => !['/login', '/register', '/refresh'].includes(req.path),
      message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many attempts, please try again later' } },
    }),
  );

  // Report generation is CPU and memory intensive. Limit it per client.
  app.use(
    '/api/reports',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 60,
      standardHeaders: true,
      legacyHeaders: false,
      message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Too many report requests, please try again later' } },
    }),
  );

  app.use('/api', apiRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

// Handle unexpected async errors.
process.on('unhandledRejection', (err: unknown) => {
  console.error('[LeadScope] Unhandled rejection:', err);
  process.exit(1);
});

declare global {
  namespace Express {
    interface Request {
      user?: { id: string; email: string; role: string };
    }
  }
}
