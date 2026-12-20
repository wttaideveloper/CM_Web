/** Stable React Query keys for Meeting Integration resources. */
export const meetingIntegrationQueryKeys = {
  providers: ["meeting-integrations", "providers"] as const,
  settings: ["meeting-integrations", "settings"] as const,
  audit: ["meeting-integrations", "audit"] as const,
  event: (eventId: string) => ["meeting-integrations", "events", eventId] as const,
  eventSessions: (eventId: string) => ["meeting-integrations", "events", eventId, "sessions"] as const,
  eventSession: (eventId: string, sessionId: string) => ["meeting-integrations", "events", eventId, "sessions", sessionId] as const,
  trainingSessions: (trainingId: string) => ["meeting-integrations", "trainings", trainingId, "sessions"] as const,
  trainingSession: (trainingId: string, sessionId: string) => ["meeting-integrations", "trainings", trainingId, "sessions", sessionId] as const,
  customerEvent: (eventId: string) => ["meeting-integrations", "customer", "events", eventId] as const,
  customerTraining: (trainingId: string) => ["meeting-integrations", "customer", "trainings", trainingId] as const,
} as const;
