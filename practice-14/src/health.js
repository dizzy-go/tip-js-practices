import { Router } from 'express';

export function createHealthRouter({ store, releaseVersion }) {
  const router = Router();
  router.get('/live', (req, res) => res.json({ status: 'ok' }));
  router.get('/ready', async (req, res) => {
    let ready;
    try {
      ready = await store.ping();
    } catch {
      ready = false;
    }
    res.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      version: releaseVersion,
    });
  });
  return router;
}

export function healthMetrics() {
  const { rss, heapUsed } = process.memoryUsage();
  return { uptimeSeconds: process.uptime(), memoryBytes: { rss, heapUsed } };
}
