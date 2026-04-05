import { Router } from 'express';
import type { Env } from '../config.js';

export function healthRouter(config: Env): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'appointment-demo',
      provider: config.VOICE_PROVIDER,
      clinic: config.CLINIC_NAME,
    });
  });

  return router;
}
