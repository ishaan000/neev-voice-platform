import { describe, it, expect } from 'vitest';
import { createVoiceProvider } from './factory.js';

describe('createVoiceProvider', () => {
  it('creates a Twilio provider', () => {
    const provider = createVoiceProvider({
      provider: 'twilio',
      apiKey: 'test',
      apiSecret: 'secret',
      accountId: 'AC123',
    });
    expect(provider.name).toBe('twilio');
  });

  it('creates a Vapi provider', () => {
    const provider = createVoiceProvider({
      provider: 'vapi',
      apiKey: 'test-key',
    });
    expect(provider.name).toBe('vapi');
  });

  it('creates a Retell provider', () => {
    const provider = createVoiceProvider({
      provider: 'retell',
      apiKey: 'test-key',
    });
    expect(provider.name).toBe('retell');
  });

  it('throws for unknown provider', () => {
    expect(() =>
      createVoiceProvider({ provider: 'unknown' as any, apiKey: 'test' }),
    ).toThrow('Unknown voice provider');
  });
});
