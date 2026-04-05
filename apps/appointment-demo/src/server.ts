import express, { type Express } from 'express';
import { loadConfig } from './config.js';
import { CalendarService } from './services/calendar.js';
import { healthRouter } from './routes/health.js';
import { calendarRouter } from './routes/calendar.js';
import { webhookRouter } from './routes/webhook.js';
import { securityHeaders, requestLogger, safeLog } from './middleware/hipaa.js';

const config = loadConfig();

// ── Services ────────────────────────────────────────────────────────

const calendar = new CalendarService();

// ── Express app ─────────────────────────────────────────────────────

const app: Express = express();

// HIPAA-aware middleware
app.use(securityHeaders);
app.use(requestLogger);

// Body parsing
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/health', healthRouter(config));
app.use('/calendar', calendarRouter(calendar));
app.use('/webhook', webhookRouter(calendar, config));

// ── Start ───────────────────────────────────────────────────────────

app.listen(config.PORT, () => {
  safeLog.info(
    `Appointment demo running on port ${config.PORT} (provider: ${config.VOICE_PROVIDER}, clinic: ${config.CLINIC_NAME})`,
  );

  const slots = calendar.getAvailableSlots();
  safeLog.info(`Calendar seeded with ${slots.length} available slots`);
});

export { app, calendar };
