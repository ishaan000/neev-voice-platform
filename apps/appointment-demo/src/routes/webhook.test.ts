import { describe, it, expect } from 'vitest';
import { CalendarService, TimeSlot } from '../services/calendar.js';
import { executeToolCall } from './webhook.js';

function makeSlots(): TimeSlot[] {
  return [
    {
      id: 'slot-1',
      date: '2026-04-07',
      startTime: '09:00',
      endTime: '10:00',
      provider: 'Dr. Patel',
      specialty: 'General Practice',
      available: true,
    },
    {
      id: 'slot-2',
      date: '2026-04-07',
      startTime: '10:00',
      endTime: '11:00',
      provider: 'Dr. Chen',
      specialty: 'Internal Medicine',
      available: true,
    },
  ];
}

describe('executeToolCall', () => {
  it('check_availability returns available slots', () => {
    const calendar = new CalendarService(makeSlots());
    const result = executeToolCall(calendar, 'check_availability', {}) as {
      available: boolean;
      totalSlots: number;
    };
    expect(result.available).toBe(true);
    expect(result.totalSlots).toBe(2);
  });

  it('check_availability filters by provider', () => {
    const calendar = new CalendarService(makeSlots());
    const result = executeToolCall(calendar, 'check_availability', { provider: 'Patel' }) as {
      totalSlots: number;
    };
    expect(result.totalSlots).toBe(1);
  });

  it('book_appointment succeeds for available slot', () => {
    const calendar = new CalendarService(makeSlots());
    const result = executeToolCall(calendar, 'book_appointment', {
      slotId: 'slot-1',
      patientFirstName: 'Jane',
      patientDateOfBirth: '1990-05-15',
      reasonForVisit: 'Annual checkup',
    }) as { success: boolean; appointmentId: string };
    expect(result.success).toBe(true);
    expect(result.appointmentId).toMatch(/^appt-/);
  });

  it('book_appointment fails for unavailable slot', () => {
    const calendar = new CalendarService(makeSlots());
    // Book first
    executeToolCall(calendar, 'book_appointment', {
      slotId: 'slot-1',
      patientFirstName: 'Jane',
      patientDateOfBirth: '1990-05-15',
      reasonForVisit: 'Checkup',
    });
    // Try booking same slot
    const result = executeToolCall(calendar, 'book_appointment', {
      slotId: 'slot-1',
      patientFirstName: 'John',
      patientDateOfBirth: '1985-01-01',
      reasonForVisit: 'Checkup',
    }) as { success: boolean; error: string };
    expect(result.success).toBe(false);
    expect(result.error).toContain('no longer available');
  });

  it('confirm_appointment works after booking', () => {
    const calendar = new CalendarService(makeSlots());
    const booking = executeToolCall(calendar, 'book_appointment', {
      slotId: 'slot-2',
      patientFirstName: 'Jane',
      patientDateOfBirth: '1990-05-15',
      reasonForVisit: 'Follow-up',
    }) as { appointmentId: string };

    const result = executeToolCall(calendar, 'confirm_appointment', {
      appointmentId: booking.appointmentId,
    }) as { success: boolean; confirmed: boolean };
    expect(result.success).toBe(true);
    expect(result.confirmed).toBe(true);
  });

  it('cancel_appointment works', () => {
    const calendar = new CalendarService(makeSlots());
    const booking = executeToolCall(calendar, 'book_appointment', {
      slotId: 'slot-1',
      patientFirstName: 'Jane',
      patientDateOfBirth: '1990-05-15',
      reasonForVisit: 'Checkup',
    }) as { appointmentId: string };

    const result = executeToolCall(calendar, 'cancel_appointment', {
      appointmentId: booking.appointmentId,
    }) as { success: boolean };
    expect(result.success).toBe(true);
  });

  it('returns error for unknown function', () => {
    const calendar = new CalendarService(makeSlots());
    const result = executeToolCall(calendar, 'unknown_function', {}) as { error: string };
    expect(result.error).toContain('Unknown function');
  });
});
