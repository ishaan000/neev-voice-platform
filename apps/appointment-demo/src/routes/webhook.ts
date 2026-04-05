import { Router, Request, Response } from 'express';
import type { CalendarService, TimeSlot } from '../services/calendar.js';
import { buildSystemPrompt } from '../assistant/system-prompt.js';
import { assistantTools } from '../assistant/tools.js';
import type { Env } from '../config.js';
import { safeLog } from '../middleware/hipaa.js';

/**
 * Voice provider webhook routes.
 *
 * Supports multiple providers:
 * - **Retell** (primary) — `/webhook/retell` for Custom LLM and tool execution
 * - **Vapi** — `/webhook/vapi` for assistant config and function calls
 * - **Twilio** — `/webhook/twilio/status` for IVR status callbacks
 */
export function webhookRouter(calendar: CalendarService, config: Env): Router {
  const router = Router();

  // ── Retell Custom LLM webhook ───────────────────────────────────

  /**
   * Retell sends POST requests to this endpoint during a call. Each request
   * contains the interaction type and, for tool calls, the function name
   * and arguments. We respond with either:
   * - A "response" containing the assistant's next utterance (for Custom LLM mode)
   * - A tool call result (for Retell's built-in LLM with server-side tools)
   */
  router.post('/retell', (req: Request, res: Response) => {
    const body = req.body;
    const interactionType = body.interaction_type;

    safeLog.info(`Retell webhook: ${interactionType}`);

    switch (interactionType) {
      // Retell agent calls our tool functions
      case 'tool_call':
        return handleRetellToolCall(res, calendar, body);

      // Call lifecycle events
      case 'call_details':
        safeLog.info('Retell call started');
        return res.json({});

      // Ping / health check from Retell
      case 'ping':
        return res.json({});

      default:
        return res.json({});
    }
  });

  /**
   * Retell agent configuration endpoint.
   * When creating a Retell agent via their API/dashboard, point the
   * "webhook_url" here. This returns the tool definitions the agent can use.
   *
   * In practice, Retell agents are configured in the Retell dashboard with:
   * - LLM + system prompt set in the agent config
   * - Tools defined either in dashboard or via this endpoint
   * - webhook_url pointing to /webhook/retell for runtime tool execution
   *
   * This endpoint provides the tool definitions and prompt for reference
   * and for programmatic agent creation via Retell's API.
   */
  router.get('/retell/agent-config', (_req: Request, res: Response) => {
    res.json({
      system_prompt: buildSystemPrompt(config.CLINIC_NAME),
      tools: assistantTools.map((t) => ({
        type: 'function',
        function: t.function,
      })),
      first_message: `Thank you for calling ${config.CLINIC_NAME}. How can I help you today?`,
      webhook_url: `${config.WEBHOOK_BASE_URL}/webhook/retell`,
    });
  });

  // ── Vapi server URL handler ─────────────────────────────────────

  router.post('/vapi', (req: Request, res: Response) => {
    const { message } = req.body;

    if (!message) {
      return res.status(400).json({ error: 'Missing message payload' });
    }

    safeLog.info(`Vapi webhook: ${message.type}`);

    switch (message.type) {
      case 'assistant-request':
        return handleVapiAssistantRequest(res, config);

      case 'function-call':
        return handleVapiFunctionCall(res, calendar, message);

      case 'status-update':
        safeLog.info(`Call status: ${message.status}`);
        return res.json({});

      case 'end-of-call-report':
        safeLog.info('Call ended', { reason: message.endedReason });
        return res.json({});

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

// ── Shared tool execution ───────────────────────────────────────────

/**
 * Execute a tool call against the CalendarService.
 * Provider-agnostic — used by both Retell and Vapi handlers.
 */
export function executeToolCall(
  calendar: CalendarService,
  name: string,
  parameters: Record<string, string>,
): unknown {
  switch (name) {
    case 'check_availability': {
      const slots = calendar.getAvailableSlots({
        date: parameters.date,
        provider: parameters.provider,
        specialty: parameters.specialty,
      });
      return formatAvailabilityResult(slots);
    }

    case 'book_appointment': {
      const booking = calendar.bookAppointment({
        slotId: parameters.slotId,
        patientFirstName: parameters.patientFirstName,
        patientDateOfBirth: parameters.patientDateOfBirth,
        reasonForVisit: parameters.reasonForVisit,
      });

      if (typeof booking === 'string') {
        return { success: false, error: booking };
      }

      const slot = calendar.getSlot(booking.slotId);
      return {
        success: true,
        appointmentId: booking.id,
        provider: slot?.provider,
        date: slot?.date,
        time: slot?.startTime,
        patientFirstName: booking.patientFirstName,
        reasonForVisit: booking.reasonForVisit,
      };
    }

    case 'confirm_appointment': {
      const confirmation = calendar.confirmAppointment(parameters.appointmentId);
      if (typeof confirmation === 'string') {
        return { success: false, error: confirmation };
      }

      const slot = calendar.getSlot(confirmation.slotId);
      return {
        success: true,
        appointmentId: confirmation.id,
        confirmed: true,
        provider: slot?.provider,
        date: slot?.date,
        time: slot?.startTime,
      };
    }

    case 'cancel_appointment': {
      const cancelResult = calendar.cancelAppointment(parameters.appointmentId);
      return {
        success: !cancelResult.includes('not found'),
        message: cancelResult,
      };
    }

    default:
      return { error: `Unknown function: ${name}` };
  }
}

// ── Retell handlers ─────────────────────────────────────────────────

function handleRetellToolCall(
  res: Response,
  calendar: CalendarService,
  body: {
    tool_call_list?: Array<{
      id: string;
      function: { name: string; arguments: string };
    }>;
  },
) {
  const toolCalls = body.tool_call_list ?? [];
  const results = toolCalls.map((tc) => {
    const args = JSON.parse(tc.function.arguments);
    safeLog.info(`Retell tool call: ${tc.function.name}`);
    const result = executeToolCall(calendar, tc.function.name, args);
    return {
      id: tc.id,
      content: JSON.stringify(result),
    };
  });

  res.json({ tool_call_result: results });
}

// ── Vapi handlers ───────────────────────────────────────────────────

function handleVapiAssistantRequest(res: Response, config: Env) {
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

function handleVapiFunctionCall(
  res: Response,
  calendar: CalendarService,
  message: { functionCall: { name: string; parameters: Record<string, string> } },
) {
  const { name, parameters } = message.functionCall;
  safeLog.info(`Vapi function call: ${name}`);
  const result = executeToolCall(calendar, name, parameters);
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

  const byDate: Record<string, { slotId: string; time: string; provider: string }[]> = {};
  for (const slot of slots.slice(0, 9)) {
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
