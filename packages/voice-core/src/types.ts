import { z } from 'zod';

export const CallStatusSchema = z.enum([
  'queued',
  'ringing',
  'in-progress',
  'completed',
  'busy',
  'no-answer',
  'canceled',
  'failed',
]);
export type CallStatus = z.infer<typeof CallStatusSchema>;

export interface VoiceProviderConfig {
  provider: 'twilio' | 'vapi' | 'retell';
  apiKey: string;
  apiSecret?: string;
  accountId?: string;
  baseUrl?: string;
}

export interface OutboundCallParams {
  to: string;
  from: string;
  webhookUrl: string;
  metadata?: Record<string, string>;
}

export interface CallResult {
  callId: string;
  status: CallStatus;
  provider: string;
  duration?: number;
  recordingUrl?: string;
}

export interface VoiceProvider {
  readonly name: string;
  makeCall(params: OutboundCallParams): Promise<CallResult>;
  getCallStatus(callId: string): Promise<CallResult>;
  endCall(callId: string): Promise<void>;
}

export interface WebhookEvent {
  eventType: 'call.started' | 'call.ended' | 'call.failed' | 'speech.detected' | 'dtmf.received';
  callId: string;
  timestamp: string;
  data: Record<string, unknown>;
}
