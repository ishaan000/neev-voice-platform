import { Router, Request, Response } from 'express';
import type { CalendarService, TimeSlot } from '../services/calendar.js';
import { buildSystemPrompt } from '../assistant/system-prompt.js';
import { assistantTools } from '../assistant/tools.js';
import type { Env } from '../config.js';
import { safeLog } from '../middleware/hipaa.js';

/**
 * Voice provider webhook routes.
 *
 * Vapi sends POST requests to the server URL configured on the assistant.
 * The server responds with tool call results and assistant configuration.
 *
 * This handler also supports a simplified Twilio-compatible webhook path
 * for basic IVR status callbacks.
 */
export function webhookRouter(calendar: CalendarService, config: Env): Router {
  const router = Router();

  // ── Vapi server URL handler ──────────────────────────────────────

  router.post('/vapi', (req: Request, res: Response) => {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Missing message payload' });
    }

    safeLog.info(`Vapi webhook: ${message.type}`);

    switch (message.type) {
      case 'assistant-request':
        return handleAssistantRequest(res, config);

      case 'function-call':
        return handleFunctionCall(res, calendar, message);

      case 'status-update':
        return handleStatusUpdate(res, message);

      case 'end-of-call-report':
        return handleEndOfCall(res, message);

      default:
        return res.json({});
    }
  });

  // ── Twilio status callback ──────────────────────────────────────

  router.post('/twilio/status', (req: Request, res: Response) => {
    safeLog.info('Twilio status callback', {
      callSid: req.body.CallSid,
      callStatus: req.body.CallStatus,
    });
    res.sendStatus(200);
  });

  return router;
}

// ── Handler functions ────────────────────────────────────────────────

/**
 * Responds to Vapi's assistant-request with the full assistant config.
 * This is sent when a new call starts and Vapi needs to know which LLM,
 * voice, and tools to use.
 */
function handleAssistantRequest(res: Response, config: Env) {
  res.json({
    assistant: {
      model: {
        provider: 'openai',
        model: config.LLM_MODEL,
        systemMessage: buildSystemPrompt(config.CLINIC_NAME),
        tools: assistantTools,
      },
      voice: {
        provider: '11labs',
        voiceId: 'sarah',
      },
      firstMessage: `Thank you for calling ${config.CLINIC_NAME}. How can I help you today?`,
      endCallMessage: 'Thank you for calling. Have a great day!',
      transcriber: {
        provider: 'deepgram',
        model: 'nova-2',
        language: 'en',
      },
      serverUrl: `${config.WEBHOOK_BASE_URL}/webhook/vapi`,
    },
  });
}

/**
 * Executes a tool/function call from the LLM against the CalendarService
 * and returns the result so Vapi can feed it back to the model.
 */
function handleFunctionCall(
  res: Response,
  calendar: CalendarService,
  message: { functionCall: { name: string; parameters: Record<string, string> } },
) {
  const { name, parameters } = message.functionCall;
  safeLog.info(`Function call: ${name}`);

  let result: unknown;

  switch (name) {
    case 'check_availability': {
      const slots = calendar.getAvailableSlots({
        date: parameters.date,
        provider: parameters.provider,
        specialty: parameters.specialty,
      });

      // Return a compact summary the LLM can read aloud
      result = formatAvailabilityResult(slots);
      break;
    }

    case 'book_appointment': {
      const booking = calendar.bookAppointment({
        slotId: parameters.slotId,
        patientFirstName: parameters.patientFirstName,
        patientDateOfBirth: parameters.patientDateOfBirth,
        reasonForVisit: parameters.reasonForVisit,
      });

      if (typeof booking === 'string') {
        result = { success: false, error: booking };
      } else {
        const slot = calendar.getSlot(booking.slotId);
        result = {
          success: true,
          appointmentId: booking.id,
          provider: slot?.provider,
          date: slot?.date,
          time: slot?.startTime,
          patientFirstName: booking.patientFirstName,
          reasonForVisit: booking.reasonForVisit,
        };
      }
      break;
    }

    case 'confirm_appointment': {
      const confirmation = calendar.confirmAppointment(parameters.appointmentId);
      if (typeof confirmation === 'string') {
        result = { success: false, error: confirmation };
      } else {
        const slot = calendar.getSlot(confirmation.slotId);
        result = {
          success: true,
          appointmentId: confirmation.id,
          confirmed: true,
          provider: slot?.provider,
          date: slot?.date,
          time: slot?.startTime,
        };
      }
      break;
    }

    case 'cancel_appointment': {
      const cancelResult = calendar.cancelAppointment(parameters.appointmentId);
      result = {
        success: !cancelResult.includes('not found'),
        message: cancelResult,
      };
      break;
    }

    default:
      result = { error: `Unknown function: ${name}` };
  }

  res.json({ result: JSON.stringify(result) });
}

/** Format availability slots into a concise structure the LLM can present. */
function formatAvailabilityResult(slots: TimeSlot[]) {
  if (slots.length === 0) {
    return {
      available: false,
      message: 'No available slots match those criteria.',
      suggestion: 'Try a different date or provider.',
    };
  }

  // Group by date for cleaner presentation
  const byDate: Record<string, { slotId: string; time: string; provider: string }[]> = {};
  for (const slot of slots.slice(0, 9)) {
    // Limit to 9 to keep response manageable
    if (!byDate[slot.date]) byDate[slot.date] = [];
    byDate[slot.date].push({
      slotId: slot.id,
      time: `${slot.startTime}-${slot.endTime}`,
      provider: slot.provider,
    });
  }

  return {
    available: true,
    totalSlots: slots.length,
    showing: Math.min(slots.length, 9),
    slotsByDate: byDate,
  };
}

function handleStatusUpdate(res: Response, message: { status: string; callId?: string }) {
  safeLog.info(`Call status: ${message.status}`);
  res.json({});
}

function handleEndOfCall(res: Response, message: { endedReason?: string; summary?: string }) {
  safeLog.info('Call ended', {
    reason: message.endedReason,
    // Do NOT log transcript — may contain PHI
  });
  res.json({});
}
