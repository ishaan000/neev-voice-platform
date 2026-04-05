import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // Voice provider (retell is primary)
  VOICE_PROVIDER: z.enum(['twilio', 'vapi', 'retell']).default('retell'),
  VOICE_API_KEY: z.string().min(1),
  VOICE_API_SECRET: z.string().optional(),
  VOICE_ACCOUNT_ID: z.string().optional(),

  // Webhook
  WEBHOOK_BASE_URL: z.string().url(),
  WEBHOOK_SECRET: z.string().optional(),

  // Phone numbers
  FROM_PHONE_NUMBER: z.string().min(1),

  // Retell agent ID (created in Retell dashboard or via API)
  RETELL_AGENT_ID: z.string().optional(),

  // LLM (for conversation — used by Vapi/Retell server-side)
  LLM_MODEL: z.string().default('gpt-4o'),

  // Demo settings
  CLINIC_NAME: z.string().default('Sunrise Health Clinic'),
  CLINIC_PHONE: z.string().default('+1-555-0100'),
});

export type Env = z.infer<typeof EnvSchema>;

export function loadConfig(): Env {
  const result = EnvSchema.safeParse(process.env);
  if (!result.success) {
    console.error('Invalid environment configuration:');
    for (const issue of result.error.issues) {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`);
    }
    process.exit(1);
  }
  return result.data;
}
