import { Router, type Request, type Response } from 'express';
import type { VoiceProvider } from '@neev/voice-core';
import type { Env } from '../config.js';

export function callRouter(provider: VoiceProvider, config: Env): Router {
  const router = Router();

  router.post('/outbound', async (req: Request, res: Response) => {
    try {
      const { to } = req.body;
      if (!to) {
        res.status(400).json({ error: 'Missing "to" phone number' });
        return;
      }

      const result = await provider.makeCall({
        to,
        from: config.FROM_PHONE_NUMBER,
        webhookUrl: `${config.WEBHOOK_BASE_URL}/webhook/voice`,
        metadata: req.body.metadata,
      });

      res.json(result);
    } catch (err) {
      console.error('[calls] outbound error:', err);
      res.status(500).json({ error: 'Failed to initiate call' });
    }
  });

  router.get('/:callId', async (req: Request, res: Response) => {
    try {
      const result = await provider.getCallStatus(req.params.callId);
      res.json(result);
    } catch (err) {
      console.error('[calls] status error:', err);
      res.status(500).json({ error: 'Failed to get call status' });
    }
  });

  router.post('/:callId/end', async (req: Request, res: Response) => {
    try {
      await provider.endCall(req.params.callId);
      res.json({ ended: true });
    } catch (err) {
      console.error('[calls] end error:', err);
      res.status(500).json({ error: 'Failed to end call' });
    }
  });

  return router;
}
