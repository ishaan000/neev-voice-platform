import { Request, Response, NextFunction } from 'express';

/**
 * HIPAA-aware middleware for the appointment scheduling demo.
 *
 * In a production deployment you would add TLS termination, audit logging to a
 * HIPAA-compliant store, and BAA-covered infrastructure. This middleware applies
 * the application-layer controls that are appropriate for a demo codebase.
 */

// ── PII patterns to scrub from logs ────────────────────────────────

const PII_PATTERNS: [RegExp, string][] = [
  // SSN
  [/\b\d{3}-\d{2}-\d{4}\b/g, '[REDACTED-SSN]'],
  // Phone numbers (E.164 and common US formats)
  [/(?:(?:\+1|1)[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}\b/g, '[REDACTED-PHONE]'],
  // Email addresses
  [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g, '[REDACTED-EMAIL]'],
  // Date of birth patterns (various formats)
  [/\b(0?[1-9]|1[0-2])[/-](0?[1-9]|[12]\d|3[01])[/-](19|20)\d{2}\b/g, '[REDACTED-DOB]'],
];

/** Scrub known PII patterns from a string for safe logging. */
export function scrubPii(text: string): string {
  let result = text;
  for (const [pattern, replacement] of PII_PATTERNS) {
    result = result.replace(pattern, replacement);
  }
  return result;
}

/** Safe logger that scrubs PII before writing to stdout. */
export const safeLog = {
  info(message: string, data?: Record<string, unknown>) {
    const clean = scrubPii(message);
    if (data) {
      console.log(`[INFO] ${clean}`, JSON.parse(scrubPii(JSON.stringify(data))));
    } else {
      console.log(`[INFO] ${clean}`);
    }
  },
  warn(message: string, data?: Record<string, unknown>) {
    const clean = scrubPii(message);
    if (data) {
      console.warn(`[WARN] ${clean}`, JSON.parse(scrubPii(JSON.stringify(data))));
    } else {
      console.warn(`[WARN] ${clean}`);
    }
  },
  error(message: string, data?: Record<string, unknown>) {
    const clean = scrubPii(message);
    if (data) {
      console.error(`[ERROR] ${clean}`, JSON.parse(scrubPii(JSON.stringify(data))));
    } else {
      console.error(`[ERROR] ${clean}`);
    }
  },
};

// ── Security headers middleware ─────────────────────────────────────

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  // Enforce HTTPS in production (handled by reverse proxy, but signal intent)
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  // Prevent content sniffing
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // No caching of responses that may contain PHI
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Pragma', 'no-cache');
  next();
}

// ── Request logging middleware (PII-safe) ───────────────────────────

export function requestLogger(req: Request, _res: Response, next: NextFunction) {
  // Log method and path only — never log request bodies which may contain PHI
  safeLog.info(`${req.method} ${req.path}`);
  next();
}
