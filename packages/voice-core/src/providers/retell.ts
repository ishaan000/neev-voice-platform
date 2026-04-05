import type {
  VoiceProvider,
  VoiceProviderConfig,
  OutboundCallParams,
  CallResult,
  CallStatus,
} from '../types.js';

const RETELL_BASE_URL = 'https://api.retellai.com';

/** Maps Retell API call statuses to our normalized CallStatus. */
const STATUS_MAP: Record<string, CallStatus> = {
  registered: 'queued',
  ongoing: 'in-progress',
  ended: 'completed',
  error: 'failed',
};

export class RetellProvider implements VoiceProvider {
  readonly name = 'retell';
  private apiKey: string;
  private baseUrl: string;

  constructor(config: VoiceProviderConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl ?? RETELL_BASE_URL;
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
      throw new Error(`Retell API error ${res.status}: ${body}`);
    }

    return res.json() as Promise<T>;
  }

  async makeCall(params: OutboundCallParams): Promise<CallResult> {
    const data = await this.request<{ call_id: string; call_status: string }>(
      '/v2/create-phone-call',
      {
        method: 'POST',
        body: JSON.stringify({
          from_number: params.from,
          to_number: params.to,
          override_agent_id: params.metadata?.agentId,
          metadata: params.metadata,
        }),
      },
    );

    return {
      callId: data.call_id,
      status: STATUS_MAP[data.call_status] ?? 'queued',
      provider: this.name,
    };
  }

  async getCallStatus(callId: string): Promise<CallResult> {
    const data = await this.request<{
      call_id: string;
      call_status: string;
      start_timestamp?: number;
      end_timestamp?: number;
      recording_url?: string;
    }>(`/v2/get-call/${callId}`);

    let duration: number | undefined;
    if (data.start_timestamp && data.end_timestamp) {
      duration = Math.round((data.end_timestamp - data.start_timestamp) / 1000);
    }

    return {
      callId: data.call_id,
      status: STATUS_MAP[data.call_status] ?? 'in-progress',
      provider: this.name,
      duration,
      recordingUrl: data.recording_url,
    };
  }

  async endCall(callId: string): Promise<void> {
    await this.request(`/v2/end-call/${callId}`, { method: 'POST' });
  }
}
