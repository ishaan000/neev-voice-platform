import { Router } from 'express';
import type { CalendarService } from '../services/calendar.js';

/**
 * REST endpoints for the mock calendar — useful for debugging during demos
 * and as a reference for the API surface a real integration would provide.
 */
export function calendarRouter(calendar: CalendarService): Router {
  const router = Router();

  router.get('/slots', (req, res) => {
    const { date, provider, specialty } = req.query as Record<string, string | undefined>;
    const slots = calendar.getAvailableSlots({ date, provider, specialty });
    res.json({ slots, count: slots.length });
  });

  router.get('/slots/:slotId', (req, res) => {
    const slot = calendar.getSlot(req.params.slotId);
    if (!slot) return res.status(404).json({ error: 'Slot not found' });
    res.json(slot);
  });

  router.get('/appointments/:appointmentId', (req, res) => {
    const appt = calendar.getAppointment(req.params.appointmentId);
    if (!appt) return res.status(404).json({ error: 'Appointment not found' });
    res.json(appt);
  });

  return router;
}
