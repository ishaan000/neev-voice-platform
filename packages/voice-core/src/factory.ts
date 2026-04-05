import type { VoiceProvider, VoiceProviderConfig } from './types.js';
import { TwilioProvider } from './providers/twilio.js';
import { VapiProvider } from './providers/vapi.js';
import { RetellProvider } from './providers/retell.js';

export function createVoiceProvider(config: VoiceProviderConfig): VoiceProvider {
  switch (config.provider) {
    case 'twilio':
      return new TwilioProvider(config);
    case 'vapi':
      return new VapiProvider(config);
    case 'retell':
      return new RetellProvider(config);
    default:
      throw new Error(`Unknown voice provider: ${config.provider}`);
  }
}
