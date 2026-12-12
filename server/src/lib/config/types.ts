export interface Env {
  NODE_ENV: string;
  PORT: number;
  DATABASE_URL: string;
  CLIENT_ORIGIN: string;
  JWT_SECRET: string;
  JWT_ACCESS_TTL: string;
  JWT_REFRESH_SECRET: string;
  JWT_REFRESH_TTL: string;
  ALLOW_PUBLIC_REGISTRATION: boolean;
  BOOTSTRAP_ADMIN_EMAIL?: string;
  BOOTSTRAP_ADMIN_NAME?: string;
  BOOTSTRAP_ADMIN_PASSWORD?: string;
}
