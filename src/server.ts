import dns from 'dns';
import { createApp } from './app';
import { config } from './config/env';
import { connectDb, disconnectDb } from './config/db';
import { logger } from './shared/utils/logger';

// Bypass unresponsive local ISP DNS resolvers (common in Windows IPv6 environments) by falling back to public DNS
if (process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test') {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
}


/** Boots the service: connect DB, start HTTP server, wire graceful shutdown. */
async function bootstrap(): Promise<void> {
  await connectDb();

  const app = createApp();
  const server = app.listen(config.PORT, () => {
    logger.info(`Server listening on port ${config.PORT} [${config.NODE_ENV}]`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    logger.info(`${signal} received, shutting down gracefully`);
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
    // Force-exit if graceful shutdown stalls.
    setTimeout(() => process.exit(1), 10_000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  logger.error({ err }, 'Failed to start server');
  process.exit(1);
});
