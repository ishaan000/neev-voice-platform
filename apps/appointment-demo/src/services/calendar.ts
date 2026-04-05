/**
 * Mock calendar service for the appointment scheduling demo.
 *
 * In production this would integrate with Google Calendar, Calendly, or an EHR system.
 * The in-memory implementation provides a realistic API surface that is easy to swap out.
 */

export interface TimeSlot {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  provider: string; // doctor / practitioner name
  specialty: string;
  available: boolean;
}

export interface Appointment {
  id: string;
  slotId: string;
  patientFirstName: string;
  patientDateOfBirth: string; // YYYY-MM-DD
  reasonForVisit: string;
  confirmed: boolean;
  createdAt: string;
}

// ── Seed data ────────────────────────────────────────────────────────

function generateSlots(): TimeSlot[] {
  const providers = [
    { name: 'Dr. Patel', specialty: 'General Practice' },
    { name: 'Dr. Chen', specialty: 'Internal Medicine' },
    { name: 'Dr. Rivera', specialty: 'Family Medicine' },
  ];

  const slots: TimeSlot[] = [];
  const today = new Date();
  let slotIdx = 0;

  // Generate slots for the next 5 business days
  for (let dayOffset = 1; dayOffset <= 7; dayOffset++) {
    const date = new Date(today);
    date.setDate(today.getDate() + dayOffset);

    // Skip weekends
    if (date.getDay() === 0 || date.getDay() === 6) continue;

    const dateStr = date.toISOString().split('T')[0];

    for (const prov of providers) {
      const hours = [9, 10, 11, 13, 14, 15, 16];
      for (const hour of hours) {
        slotIdx++;
        slots.push({
          id: `slot-${slotIdx}`,
          date: dateStr,
          startTime: `${String(hour).padStart(2, '0')}:00`,
          endTime: `${String(hour + 1).padStart(2, '0')}:00`,
          provider: prov.name,
          specialty: prov.specialty,
          available: Math.random() > 0.3, // ~70% availability
        });
      }
    }
  }

  return slots;
}

// ── Calendar service ────────────────────────────────────────────────

export class CalendarService {
  private slots: TimeSlot[];
  private appointments: Map<string, Appointment> = new Map();
  private nextApptId = 1;

  constructor(slots?: TimeSlot[]) {
    this.slots = slots ?? generateSlots();
  }

  /** List available slots, optionally filtered by date, provider, or specialty. */
  getAvailableSlots(filters?: {
    date?: string;
    provider?: string;
    specialty?: string;
  }): TimeSlot[] {
    return this.slots.filter((s) => {
      if (!s.available) return false;
      if (filters?.date && s.date !== filters.date) return false;
      if (filters?.provider && !s.provider.toLowerCase().includes(filters.provider.toLowerCase()))
        return false;
      if (
        filters?.specialty &&
        !s.specialty.toLowerCase().includes(filters.specialty.toLowerCase())
      )
        return false;
      return true;
    });
  }

  /** Get a single slot by ID. */
  getSlot(slotId: string): TimeSlot | undefined {
    return this.slots.find((s) => s.id === slotId);
  }

  /** Book an appointment for a given slot. Returns the appointment or an error string. */
  bookAppointment(params: {
    slotId: string;
    patientFirstName: string;
    patientDateOfBirth: string;
    reasonForVisit: string;
  }): Appointment | string {
    const slot = this.slots.find((s) => s.id === params.slotId);
    if (!slot) return 'Slot not found.';
    if (!slot.available) return 'That time slot is no longer available.';

    const id = `appt-${this.nextApptId++}`;
    const appointment: Appointment = {
      id,
      slotId: params.slotId,
      patientFirstName: params.patientFirstName,
      patientDateOfBirth: params.patientDateOfBirth,
      reasonForVisit: params.reasonForVisit,
      confirmed: false,
      createdAt: new Date().toISOString(),
    };

    slot.available = false;
    this.appointments.set(id, appointment);
    return appointment;
  }

  /** Confirm a pending appointment. */
  confirmAppointment(appointmentId: string): Appointment | string {
    const appt = this.appointments.get(appointmentId);
    if (!appt) return 'Appointment not found.';
    if (appt.confirmed) return 'Appointment is already confirmed.';

    appt.confirmed = true;
    return appt;
  }

  /** Cancel an appointment and free the slot. */
  cancelAppointment(appointmentId: string): string {
    const appt = this.appointments.get(appointmentId);
    if (!appt) return 'Appointment not found.';

    const slot = this.slots.find((s) => s.id === appt.slotId);
    if (slot) slot.available = true;

    this.appointments.delete(appointmentId);
    return 'Appointment cancelled.';
  }

  /** Look up an appointment by ID. */
  getAppointment(appointmentId: string): Appointment | undefined {
    return this.appointments.get(appointmentId);
  }
}
