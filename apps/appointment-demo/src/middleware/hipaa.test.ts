import { describe, it, expect } from 'vitest';
import { scrubPii } from './hipaa.js';

describe('scrubPii', () => {
  it('redacts SSN patterns', () => {
    expect(scrubPii('SSN: 123-45-6789')).toBe('SSN: [REDACTED-SSN]');
  });

  it('redacts phone numbers', () => {
    expect(scrubPii('Call me at (555) 123-4567')).toBe('Call me at [REDACTED-PHONE]');
    expect(scrubPii('Phone: +15551234567')).toBe('Phone: [REDACTED-PHONE]');
  });

  it('redacts email addresses', () => {
    expect(scrubPii('Email: jane@example.com')).toBe('Email: [REDACTED-EMAIL]');
  });

  it('redacts date of birth patterns', () => {
    expect(scrubPii('DOB: 05/15/1990')).toBe('DOB: [REDACTED-DOB]');
    expect(scrubPii('DOB: 12-31-1985')).toBe('DOB: [REDACTED-DOB]');
  });

  it('handles multiple PII in one string', () => {
    const input = 'Jane Doe, SSN 123-45-6789, phone (555) 123-4567';
    const result = scrubPii(input);
    expect(result).not.toContain('123-45-6789');
    expect(result).not.toContain('(555) 123-4567');
  });

  it('leaves clean text unchanged', () => {
    const clean = 'Appointment with Dr. Patel at 2 PM';
    expect(scrubPii(clean)).toBe(clean);
  });
});
