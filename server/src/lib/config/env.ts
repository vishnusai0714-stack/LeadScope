import type { Env } from './types.js';

function required(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function loadEnv(): Env {
  const nodeEnv = required('NODE_ENV', process.env.NODE_ENV);
  const isProduction = nodeEnv === 'production';
  const port = Number(process.env.PORT ?? '4000');
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const jwtSecret = required('JWT_SECRET', process.env.JWT_SECRET);
  const jwtRefreshSecret = required('JWT_REFRESH_SECRET', process.env.JWT_REFRESH_SECRET);
  const clientOrigin = required('CLIENT_ORIGIN', process.env.CLIENT_ORIGIN);

  if (isProduction) {
    if (jwtSecret.length < 32 || jwtRefreshSecret.length < 32) {
      throw new Error('JWT secrets must be at least 32 characters in production');
    }
    if (jwtSecret === jwtRefreshSecret) {
      throw new Error('JWT_SECRET and JWT_REFRESH_SECRET must be different in production');
    }
    if (!clientOrigin.startsWith('https://')) {
      throw new Error('CLIENT_ORIGIN must use https in production');
    }
    const bootstrapPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    if (bootstrapPassword && bootstrapPassword.length < 12) {
      throw new Error('BOOTSTRAP_ADMIN_PASSWORD must be at least 12 characters in production');
    }
  }

  const allowPublicRegistration =
    process.env.ALLOW_PUBLIC_REGISTRATION === undefined
      ? !isProduction
      : process.env.ALLOW_PUBLIC_REGISTRATION === 'true';

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: required('DATABASE_URL', process.env.DATABASE_URL),
    CLIENT_ORIGIN: clientOrigin,
    JWT_SECRET: jwtSecret,
    JWT_ACCESS_TTL: required('JWT_ACCESS_TTL', process.env.JWT_ACCESS_TTL),
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    JWT_REFRESH_TTL: required('JWT_REFRESH_TTL', process.env.JWT_REFRESH_TTL),
    ALLOW_PUBLIC_REGISTRATION: allowPublicRegistration,
    BOOTSTRAP_ADMIN_EMAIL: process.env.BOOTSTRAP_ADMIN_EMAIL,
    BOOTSTRAP_ADMIN_NAME: process.env.BOOTSTRAP_ADMIN_NAME,
    BOOTSTRAP_ADMIN_PASSWORD: process.env.BOOTSTRAP_ADMIN_PASSWORD,
  };
}

declare global {
  var __LEADSCOPE_ENV: Env | undefined;
}

export const env = (() => {
  if (globalThis.__LEADSCOPE_ENV) return globalThis.__LEADSCOPE_ENV;
  const loaded = loadEnv();
  globalThis.__LEADSCOPE_ENV = loaded;
  return loaded;
})();
