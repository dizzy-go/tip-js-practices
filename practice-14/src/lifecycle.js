export function createShutdown({ server, pool, logger, timeoutMs = 10_000 }) {
  let stopping;
  return function shutdown(signal) {
    if (stopping) {
      return stopping;
    }

    let timer;
    const timeout = new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Истёк таймаут завершения.')), timeoutMs);
    });
    const close = async () => {
      const http = new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      try {
        await http;
      } finally {
        await pool.end();
      }
    };
    stopping = Promise.race([close(), timeout])
      .then(() => logger.info('shutdown_complete', { signal }))
      .catch((error) => {
        logger.error('shutdown_failed', { signal });
        throw error;
      })
      .finally(() => clearTimeout(timer));
    return stopping;
  };
}
