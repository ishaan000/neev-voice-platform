import { Router, type Request, type Response } from 'express';
import type { WebhookEvent } from '@neev/voice-core';

export function webhookRouter(): Router {
  const router = Router();

  router.post('/voice', (req: Request, res: Response) => {
    const event: WebhookEvent = {
      eventType: req.body.EventType ?? req.body.type ?? 'call.started',
      callId: req.body.CallSid ?? req.body.call_id ?? '',
      timestamp: new Date().toISOString(),
      data: req.body,
    };

    console.log(`[webhook] ${event.eventType} call=${event.callId}`);

    // TODO: Add your call handling logic here
    // e.g. route to LLM, play TTS, collect DTMF, etc.

    res.status(200).json({ received: true });
  });

  router.post('/status', (req: Request, res: Response) => {
    console.log(`[status] call=${req.body.CallSid ?? req.body.call_id} status=${req.body.CallStatus ?? req.body.status}`);
    res.status(200).json({ received: true });
  });

  return router;
}
