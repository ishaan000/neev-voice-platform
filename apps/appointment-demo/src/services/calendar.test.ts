import { describe, it, expect, beforeEach } from 'vitest';
import { CalendarService, TimeSlot } from './calendar.js';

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
    {
      id: 'slot-3',
      date: '2026-04-08',
      startTime: '14:00',
      endTime: '15:00',
      provider: 'Dr. Patel',
      specialty: 'General Practice',
      available: false,
    },
  ];
}

describe('CalendarService', () => {
  let calendar: CalendarService;

  beforeEach(() => {
    calendar = new CalendarService(makeSlots());
  });

  describe('getAvailableSlots', () => {
    it('returns only available slots', () => {
      const slots = calendar.getAvailableSlots();
      expect(slots).toHaveLength(2);
      expect(slots.every((s) => s.available)).toBe(true);
    });

    it('filters by date', () => {
      const slots = calendar.getAvailableSlots({ date: '2026-04-07' });
      expect(slots).toHaveLength(2);
    });

    it('filters by provider', () => {
      const slots = calendar.getAvailableSlots({ provider: 'Patel' });
      expect(slots).toHaveLength(1);
      expect(slots[0].provider).toBe('Dr. Patel');
    });

    it('filters by specialty', () => {
      const slots = calendar.getAvailableSlots({ specialty: 'internal' });
      expect(slots).toHaveLength(1);
      expect(slots[0].provider).toBe('Dr. Chen');
    });

    it('returns empty when no match', () => {
      const slots = calendar.getAvailableSlots({ date: '2099-01-01' });
      expect(slots).toHaveLength(0);
    });
  });

  describe('bookAppointment', () => {
    it('books an available slot', () => {
      const result = calendar.bookAppointment({
        slotId: 'slot-1',
        patientFirstName: 'Jane',
        patientDateOfBirth: '1990-05-15',
        reasonForVisit: 'Annual checkup',
      });
      expect(typeof result).not.toBe('string');
      if (typeof result !== 'string') {
        expect(result.id).toMatch(/^appt-/);
        expect(result.confirmed).toBe(false);
        expect(result.patientFirstName).toBe('Jane');
      }
    });

    it('marks slot as unavailable after booking', () => {
      calendar.bookAppointment({
        slotId: 'slot-1',
        patientFirstName: 'Jane',
        patientDateOfBirth: '1990-05-15',
        reasonForVisit: 'Checkup',
      });

      const slot = calendar.getSlot('slot-1');
      expect(slot?.available).toBe(false);
    });

    it('rejects booking for unavailable slot', () => {
      const result = calendar.bookAppointment({
        slotId: 'slot-3',
        patientFirstName: 'Jane',
        patientDateOfBirth: '1990-05-15',
        reasonForVisit: 'Follow-up',
      });
      expect(typeof result).toBe('string');
      expect(result).toContain('no longer available');
    });

    it('rejects booking for nonexistent slot', () => {
      const result = calendar.bookAppointment({
        slotId: 'slot-999',
        patientFirstName: 'Jane',
        patientDateOfBirth: '1990-05-15',
        reasonForVisit: 'Checkup',
      });
      expect(result).toBe('Slot not found.');
    });
  });

  describe('confirmAppointment', () => {
    it('confirms a booked appointment', () => {
      const booking = calendar.bookAppointment({
        slotId: 'slot-1',
        patientFirstName: 'Jane',
        patientDateOfBirth: '1990-05-15',
        reasonForVisit: 'Checkup',
      });
      if (typeof booking === 'string') throw new Error(booking);

      const result = calendar.confirmAppointment(booking.id);
      expect(typeof result).not.toBe('string');
      if (typeof result !== 'string') {
        expect(result.confirmed).toBe(true);
      }
    });

    it('rejects confirming nonexistent appointment', () => {
      const result = calendar.confirmAppointment('appt-999');
      expect(result).toBe('Appointment not found.');
    });

    it('rejects double confirmation', () => {
      const booking = calendar.bookAppointment({
        slotId: 'slot-2',
        patientFirstName: 'John',
        patientDateOfBirth: '1985-03-22',
        reasonForVisit: 'Consultation',
      });
      if (typeof booking === 'string') throw new Error(booking);

      calendar.confirmAppointment(booking.id);
      const result = calendar.confirmAppointment(booking.id);
      expect(result).toBe('Appointment is already confirmed.');
    });
  });

  describe('cancelAppointment', () => {
    it('cancels an appointment and frees the slot', () => {
      const booking = calendar.bookAppointment({
        slotId: 'slot-1',
        patientFirstName: 'Jane',
        patientDateOfBirth: '1990-05-15',
        reasonForVisit: 'Checkup',
      });
      if (typeof booking === 'string') throw new Error(booking);

      expect(calendar.getSlot('slot-1')?.available).toBe(false);

      const result = calendar.cancelAppointment(booking.id);
      expect(result).toBe('Appointment cancelled.');
      expect(calendar.getSlot('slot-1')?.available).toBe(true);
      expect(calendar.getAppointment(booking.id)).toBeUndefined();
    });

    it('returns error for nonexistent appointment', () => {
      const result = calendar.cancelAppointment('appt-999');
      expect(result).toContain('not found');
    });
  });
});
