/**
 * Tool/function definitions for the appointment scheduling assistant.
 *
 * These follow the OpenAI function-calling schema that Vapi (and most LLM providers)
 * accept. The server executes them against the CalendarService when the LLM invokes them.
 */

export interface ToolDefinition {
  type: 'function';
  function: {
    name: string;
    description: string;
    parameters: Record<string, unknown>;
  };
}

export const assistantTools: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'check_availability',
      description:
        'Check available appointment slots. Can filter by date, provider name, or specialty.',
      parameters: {
        type: 'object',
        properties: {
          date: {
            type: 'string',
            description: 'Date to check in YYYY-MM-DD format. Omit to see all upcoming slots.',
          },
          provider: {
            type: 'string',
            description: 'Doctor or provider name to filter by (partial match).',
          },
          specialty: {
            type: 'string',
            description: 'Medical specialty to filter by (e.g., "Family Medicine").',
          },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'book_appointment',
      description: 'Book an appointment for a specific time slot. Requires patient info.',
      parameters: {
        type: 'object',
        properties: {
          slotId: {
            type: 'string',
            description: 'The ID of the available time slot to book.',
          },
          patientFirstName: {
            type: 'string',
            description: "Patient's first name.",
          },
          patientDateOfBirth: {
            type: 'string',
            description: "Patient's date of birth in YYYY-MM-DD format.",
          },
          reasonForVisit: {
            type: 'string',
            description: 'Brief reason for the visit (e.g., "annual checkup", "follow-up").',
          },
        },
        required: ['slotId', 'patientFirstName', 'patientDateOfBirth', 'reasonForVisit'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'confirm_appointment',
      description: 'Confirm a previously booked appointment.',
      parameters: {
        type: 'object',
        properties: {
          appointmentId: {
            type: 'string',
            description: 'The appointment ID returned from booking.',
          },
        },
        required: ['appointmentId'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cancel_appointment',
      description: 'Cancel an existing appointment.',
      parameters: {
        type: 'object',
        properties: {
          appointmentId: {
            type: 'string',
            description: 'The appointment ID to cancel.',
          },
        },
        required: ['appointmentId'],
      },
    },
  },
];
