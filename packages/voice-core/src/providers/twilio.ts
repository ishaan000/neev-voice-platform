import Twilio from 'twilio';
import type {
  VoiceProvider,
  VoiceProviderConfig,
  OutboundCallParams,
  CallResult,
  CallStatus,
} from '../types.js';

const STATUS_MAP: Record<string, CallStatus> = {
  queued: 'queued',
  ringing: 'ringing',
  'in-progress': 'in-progress',
  completed: 'completed',
  busy: 'busy',
  'no-answer': 'no-answer',
  canceled: 'canceled',
  failed: 'failed',
};

export class TwilioProvider implements VoiceProvider {
  readonly name = 'twilio';
  private client: Twilio.Twilio;

  constructor(config: VoiceProviderConfig) {
    if (!config.accountId || !config.apiSecret) {
      throw new Error('Twilio requires accountId (Account SID) and apiSecret (Auth Token)');
    }
    this.client = Twilio(config.accountId, config.apiSecret);
  }

  async makeCall(params: OutboundCallParams): Promise<CallResult> {
    const call = await this.client.calls.create({
      to: params.to,
      from: params.from,
      url: params.webhookUrl,
      statusCallback: params.webhookUrl,
      statusCallbackEvent: ['initiated', 'ringing', 'answered', 'completed'],
    });

    return {
      callId: call.sid,
      status: STATUS_MAP[call.status] ?? 'queued',
      provider: this.name,
    };
  }

  async getCallStatus(callId: string): Promise<CallResult> {
    const call = await this.client.calls(callId).fetch();

    return {
      callId: call.sid,
      status: STATUS_MAP[call.status] ?? 'failed',
      provider: this.name,
      duration: call.duration ? parseInt(call.duration, 10) : undefined,
    };
  }

  async endCall(callId: string): Promise<void> {
    await this.client.calls(callId).update({ status: 'completed' });
  }
}
