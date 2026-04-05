# Neev Voice AI Platform

Monorepo for Neev's voice AI consulting projects. Build, demo, and deploy conversational voice agents powered by Twilio, Vapi, and Retell.

## Repository Structure

```
neev/
├── packages/
│   └── voice-core/           # Shared voice provider abstractions (Twilio, Vapi)
├── apps/                     # Client-specific and demo applications
├── templates/
│   └── voice-agent/          # Starter template for new voice agent projects
├── .github/workflows/        # CI/CD pipelines
├── .env.example              # Environment variable template
└── turbo.json                # Turborepo build configuration
```

## Quick Start

### Prerequisites

- Node.js >= 20
- pnpm >= 9

### Setup

```bash
# Install dependencies
pnpm install

# Copy environment config
cp .env.example .env
# Edit .env with your provider credentials

# Build all packages
pnpm build

# Run tests
pnpm test
```

### Starting a Voice Agent

```bash
# From a specific app directory
cd apps/your-project
pnpm dev
```

### Creating a New Project

1. Copy the template: `cp -r templates/voice-agent apps/your-project`
2. Update `apps/your-project/package.json` (name, description)
3. Run `pnpm install` from the root
4. Configure `.env` with your voice provider credentials
5. Start developing: `cd apps/your-project && pnpm dev`

## Voice Providers

The `@neev/voice-core` package provides a unified interface across providers:

| Provider | Status | Use Case |
|----------|--------|----------|
| Twilio   | Ready  | Production telephony, SIP trunking |
| Vapi     | Ready  | AI-native voice agents, rapid prototyping |
| Retell   | Planned | Alternative AI voice platform |

### Provider Interface

```typescript
import { createVoiceProvider } from '@neev/voice-core';

const provider = createVoiceProvider({
  provider: 'twilio',
  apiKey: process.env.VOICE_API_KEY,
  apiSecret: process.env.VOICE_API_SECRET,
  accountId: process.env.VOICE_ACCOUNT_ID,
});

const call = await provider.makeCall({
  to: '+1234567890',
  from: '+0987654321',
  webhookUrl: 'https://your-server.com/webhook/voice',
});
```

## Scripts

| Command | Description |
|---------|-------------|
| `pnpm build` | Build all packages |
| `pnpm dev` | Start all packages in dev mode |
| `pnpm test` | Run all tests |
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | Type-check all packages |
| `pnpm format` | Format code with Prettier |

## CI/CD

- **CI** (`ci.yml`): Runs lint, typecheck, tests, and build on every push/PR to `main`
- **Deploy** (`deploy.yml`): Deploys to staging on push to `main`. Production deploys via manual workflow dispatch.

## Environment & Secrets

- Copy `.env.example` to `.env` for local development
- Use [ngrok](https://ngrok.com) for local webhook development
- Production secrets go in your deployment platform (Railway/Fly.io/AWS) environment variables
- Never commit `.env` files — they are gitignored

## Architecture Decisions

- **pnpm + Turborepo**: Fast, disk-efficient monorepo with parallel builds and caching
- **Provider abstraction**: Swap voice providers without changing application code
- **Zod validation**: Runtime environment validation catches misconfig at startup
- **Express**: Lightweight HTTP server for webhook handling and API endpoints
- **Vitest**: Fast, TypeScript-native test runner with watch mode
