import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';
import { env } from './lib/config/env.js';
import { hashPassword } from './lib/security.js';

const app = createApp();

const server = app.listen(env.PORT, () => {
  console.log(`LeadScope API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
});

server.on('error', (err: Error & { code?: string }) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`Port ${env.PORT} is already in use`);
  } else {
    console.error('Server failed to start:', err);
  }
  process.exit(1);
});

const signals = ['SIGTERM', 'SIGINT'];
for (const signal of signals) {
  process.on(signal, async () => {
    console.log(`Received ${signal}, shutting down gracefully`);
    server.close(() => prisma.$disconnect());
    process.exit(0);
  });
}

// Bootstrap the first administrator if configured and no admin exists yet.
async function bootstrapAdmin() {
  if (
    !env.BOOTSTRAP_ADMIN_EMAIL ||
    !env.BOOTSTRAP_ADMIN_NAME ||
    !env.BOOTSTRAP_ADMIN_PASSWORD
  ) {
    return;
  }

  try {
    const existingAdmin = await prisma.user.findFirst({ where: { role: 'ADMIN' } });
    if (existingAdmin) return;

    const passwordHash = await hashPassword(env.BOOTSTRAP_ADMIN_PASSWORD);
    const emailLower = env.BOOTSTRAP_ADMIN_EMAIL.toLowerCase().trim();

    await prisma.user.create({
      data: {
        fullName: env.BOOTSTRAP_ADMIN_NAME,
        email: emailLower,
        emailLower,
        passwordHash,
        role: 'ADMIN',
        isActive: true,
      },
    });

    await prisma.auditLog.create({
      data: {
        action: 'ADMIN_BOOTSTRAPPED',
        entity: 'User',
        metadata: { email: emailLower },
      },
    });

    console.log('Bootstrapped initial administrator account');
  } catch (err) {
    console.error('Admin bootstrap failed:', err);
  }
}

bootstrapAdmin();
