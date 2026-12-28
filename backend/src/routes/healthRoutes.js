const express = require('express');

function createHealthRouter(pool) {
  const router = express.Router();

  // Liveness: the process is serving HTTP, independent of database availability.
  router.get('/healthz', (_req, res) => {
    res.status(200).json({ holat: 'ishlayapti' });
  });

  // Readiness: do not route traffic to this instance unless PostgreSQL responds.
  router.get('/readyz', async (_req, res) => {
    try {
      await pool.query('SELECT 1');
      res.status(200).json({ holat: 'tayyor' });
    } catch {
      res.status(503).json({ holat: 'tayyor_emas' });
    }
  });

  return router;
}

module.exports = createHealthRouter;
