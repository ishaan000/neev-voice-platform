import type { VoiceProvider, VoiceProviderConfig } from './types.js';
import { TwilioProvider } from './providers/twilio.js';
import { VapiProvider } from './providers/vapi.js';

export function createVoiceProvider(config: VoiceProviderConfig): VoiceProvider {
  switch (config.provider) {
    case 'twilio':
      return new TwilioProvider(config);
    case 'vapi':
      return new VapiProvider(config);
    case 'retell':
      throw new Error('Retell provider not yet implemented — contributions welcome');
    default:
      throw new Error(`Unknown voice provider: ${config.provider}`);
  }
}
