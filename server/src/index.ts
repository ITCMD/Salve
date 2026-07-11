import Fastify from 'fastify';
import fastifyCookie from '@fastify/cookie';
import fastifyStatic from '@fastify/static';
import { existsSync } from 'node:fs';
import { config } from './config.js';
import './db.js';
import { loadSettings } from './settings.js';
import { registerAuthRoutes } from './auth.js';
import { registerProfileRoutes } from './routes/profile.js';
import { registerChatRoutes } from './routes/chat.js';
import { registerAiRoutes } from './routes/ai.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerExportRoutes } from './routes/export.js';
import { attachWebSocket } from './ws.js';

const app = Fastify({ logger: { level: config.isProd ? 'warn' : 'info' } });

await app.register(fastifyCookie);

loadSettings(); // ensure settings + server salt exist before first request

registerAuthRoutes(app);
registerProfileRoutes(app);
registerChatRoutes(app);
registerAiRoutes(app);
registerAdminRoutes(app);
registerExportRoutes(app);

// Serve the built client (production / Docker). In dev, Vite proxies to us.
if (existsSync(config.clientDist)) {
  await app.register(fastifyStatic, { root: config.clientDist });
  app.setNotFoundHandler((req, reply) => {
    if (req.url.startsWith('/api/') || req.url.startsWith('/ws')) {
      reply.code(404).send({ error: 'Not found' });
    } else {
      reply.sendFile('index.html'); // SPA fallback
    }
  });
}

await app.listen({ port: config.port, host: '0.0.0.0' });
attachWebSocket(app.server);

// Graceful shutdown: as PID 1 in a container, Node ignores SIGTERM unless
// handled — without this, docker stop waits 10s and SIGKILLs.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    app.close().finally(() => process.exit(0));
  });
}

console.log(`\n  Salve is listening on http://localhost:${config.port}`);
console.log(`  Data directory: ${config.dataDir}\n`);
