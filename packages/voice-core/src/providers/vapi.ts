import type {
  VoiceProvider,
  VoiceProviderConfig,
  OutboundCallParams,
  CallResult,
} from '../types.js';

const VAPI_BASE_URL = 'https://api.vapi.ai';

export class VapiProvider implements VoiceProvider {
  readonly name = 'vapi';
  private apiKey: string;
  private baseUrl: string;

  constructor(config: VoiceProviderConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl ?? VAPI_BASE_URL;
  }

  private async request<T>(path: string, options: RequestInit = {}): Promise<T> {
    const res = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Vapi API error ${res.status}: ${body}`);
    }

    return res.json() as Promise<T>;
  }

  async makeCall(params: OutboundCallParams): Promise<CallResult> {
    const data = await this.request<{ id: string; status: string }>('/call', {
      method: 'POST',
      body: JSON.stringify({
        phoneNumberId: params.from,
        customer: { number: params.to },
        serverUrl: params.webhookUrl,
        metadata: params.metadata,
      }),
    });

    return {
      callId: data.id,
      status: 'queued',
      provider: this.name,
    };
  }

  async getCallStatus(callId: string): Promise<CallResult> {
    const data = await this.request<{
      id: string;
      status: string;
      duration?: number;
      recordingUrl?: string;
    }>(`/call/${callId}`);

    return {
      callId: data.id,
      status: data.status === 'ended' ? 'completed' : 'in-progress',
      provider: this.name,
      duration: data.duration,
      recordingUrl: data.recordingUrl,
    };
  }

  async endCall(callId: string): Promise<void> {
    await this.request(`/call/${callId}/stop`, { method: 'POST' });
  }
}
