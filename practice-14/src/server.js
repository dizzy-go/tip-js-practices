import { createApp } from './app.js';
import { readConfig } from './config.js';
import { createPool } from './db.js';
import { createPostgresStore } from './store.js';
import { createLogger } from './logger.js';
import { createShutdown } from './lifecycle.js';

let logger = createLogger();
let pool;
try {
  const config = readConfig();
  logger = createLogger({
    level: config.logLevel,
    format: config.environment === 'production' ? 'json' : 'pretty',
  });
  pool = createPool(config.connectionString, logger);
  const store = createPostgresStore(pool);
  const app = createApp({
    store,
    enableDebugReset: config.enableDebugReset,
    releaseVersion: config.releaseVersion,
    logger,
  });
  const server = app.listen(config.port, config.host);
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  logger.info('server_started', {
    host: config.host,
    port: config.port,
    version: config.releaseVersion,
  });
  const shutdown = createShutdown({ server, pool, logger });
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      shutdown(signal).then(
        () => {
          process.exitCode = 0;
        },
        () => {
          server.closeAllConnections();
          process.exit(1);
        },
      );
    });
  }
} catch (error) {
  logger.error('startup_failed', { code: error.code ?? 'INVALID_CONFIG' });
  if (pool) {
    await pool.end().catch(() => {});
  }
  process.exitCode = 1;
}
