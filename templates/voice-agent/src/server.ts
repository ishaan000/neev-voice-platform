import express, { type Express } from 'express';
import { createVoiceProvider } from '@neev/voice-core';
import { loadConfig } from './config.js';
import { webhookRouter } from './routes/webhook.js';
import { callRouter } from './routes/calls.js';

const config = loadConfig();

const provider = createVoiceProvider({
  provider: config.VOICE_PROVIDER,
  apiKey: config.VOICE_API_KEY,
  apiSecret: config.VOICE_API_SECRET,
  accountId: config.VOICE_ACCOUNT_ID,
});

const app: Express = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', provider: provider.name });
});

app.use('/webhook', webhookRouter());
app.use('/calls', callRouter(provider, config));

app.listen(config.PORT, () => {
  console.log(`Voice agent running on port ${config.PORT} (provider: ${provider.name})`);
});

export { app };
