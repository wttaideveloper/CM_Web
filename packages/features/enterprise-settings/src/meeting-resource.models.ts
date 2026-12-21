import {
  MEETING_CONNECTION_STATUSES,
  MEETING_PROVIDERS,
  type MeetingConnectionStatus,
  type MeetingProvider,
} from "./meeting-integration.models";

/** The backend status of an Event or live-session meeting. */
export type MeetingResourceStatus = "none" | "created" | "failed" | "manual";

/** Indicates whether a meeting link is manual, generated, or absent. */
export type MeetingLinkSource = "manual" | "generated" | "none";

/** The contract used to update an Event or live-session meeting. */
export type EventMeetingUpdate = {
  provider?: MeetingProvider | null;
  auto_generate?: boolean | null;
  manual_link?: string | null;
};

/** A normalized Event-level meeting returned by the Meeting Integration API. */
export type EventMeeting = {
  event_id: string;
  virtual: boolean;
  provider?: MeetingProvider | null;
  provider_label?: string | null;
  auto_generate: boolean;
  connection_status: MeetingConnectionStatus;
  manual_link?: string | null;
  status: MeetingResourceStatus;
  meeting_link?: string | null;
  link_source: MeetingLinkSource;
  passcode?: string | null;
  dial_in?: Record<string, unknown> | null;
  last_error?: string | null;
  attempts?: number;
  needs_attention?: boolean;
  generated_at?: string | null;
};

/** A normalized Event- or Training-session meeting returned by the API. */
export type SessionMeeting = {
  kind: "event_session" | "training_session" | "training_lesson";
  resource_id: string;
  session_id?: string | null;
  title?: string | null;
  virtual: boolean;
  provider?: MeetingProvider | null;
  provider_label?: string | null;
  auto_generate: boolean;
  connection_status: MeetingConnectionStatus;
  manual_link?: string | null;
  status: MeetingResourceStatus;
  meeting_link?: string | null;
  link_source: MeetingLinkSource;
  passcode?: string | null;
  dial_in?: Record<string, unknown> | null;
  last_error?: string | null;
  attempts?: number;
  needs_attention?: boolean;
  generated_at?: string | null;
};

/** The Event- or Training-session meeting collection response. */
export type SessionMeetingList = {
  items: SessionMeeting[];
};

/** A customer's meeting access state for one Event. */
export type CustomerMeeting = {
  event_id: string;
  title?: string | null;
  link_ready: boolean;
  meeting_link?: string | null;
  provider?: MeetingProvider | null;
  provider_label?: string | null;
  passcode?: string | null;
  dial_in?: Record<string, unknown> | null;
  starts_at?: string | null;
  ends_at?: string | null;
  join_opens_at?: string | null;
  can_join_now: boolean;
  sessions?: CustomerSession[];
};

/** A customer's meeting access state for one Event or Training Session. */
export type CustomerSession = {
  session_id?: string | null;
  title?: string | null;
  link_ready: boolean;
  meeting_link?: string | null;
  provider?: MeetingProvider | null;
  provider_label?: string | null;
  passcode?: string | null;
  dial_in?: Record<string, unknown> | null;
  starts_at?: string | null;
  ends_at?: string | null;
  join_opens_at?: string | null;
  can_join_now: boolean;
};

/** A customer's live-session meeting collection for one Training. */
export type CustomerTrainingMeetings = {
  training_id: string;
  title?: string | null;
  sessions: CustomerSession[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOwn(value: Record<string, unknown>, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(value, key);
}

function requiredString(value: unknown, field: string): string {
  if (typeof value !== "string") throw new Error(`Meeting field ${field} is malformed.`);
  return value;
}

function nullableString(value: unknown, field: string): string | null {
  if (value === null) return null;
  return requiredString(value, field);
}

function optionalNullableString(value: Record<string, unknown>, field: string): string | null | undefined {
  return hasOwn(value, field) ? nullableString(value[field], field) : undefined;
}

function requiredBoolean(value: unknown, field: string): boolean {
  if (typeof value !== "boolean") throw new Error(`Meeting field ${field} is malformed.`);
  return value;
}

function optionalBoolean(value: Record<string, unknown>, field: string): boolean | undefined {
  if (!hasOwn(value, field)) return undefined;
  return requiredBoolean(value[field], field);
}

function requiredProvider(value: unknown, field: string): MeetingProvider {
  if (!MEETING_PROVIDERS.includes(value as MeetingProvider)) throw new Error(`Meeting field ${field} is malformed.`);
  return value as MeetingProvider;
}

function optionalNullableProvider(value: Record<string, unknown>, field: string): MeetingProvider | null | undefined {
  if (!hasOwn(value, field)) return undefined;
  return value[field] === null ? null : requiredProvider(value[field], field);
}

function requiredConnectionStatus(value: unknown, field: string): MeetingConnectionStatus {
  if (!MEETING_CONNECTION_STATUSES.includes(value as MeetingConnectionStatus)) throw new Error(`Meeting field ${field} is malformed.`);
  return value as MeetingConnectionStatus;
}

function requiredMeetingStatus(value: unknown, field: string): MeetingResourceStatus {
  if (!["none", "created", "failed", "manual"].includes(value as string)) throw new Error(`Meeting field ${field} is malformed.`);
  return value as MeetingResourceStatus;
}

function requiredLinkSource(value: unknown, field: string): MeetingLinkSource {
  if (!["manual", "generated", "none"].includes(value as string)) throw new Error(`Meeting field ${field} is malformed.`);
  return value as MeetingLinkSource;
}

function optionalDialIn(value: Record<string, unknown>, field: string): Record<string, unknown> | null | undefined {
  if (!hasOwn(value, field)) return undefined;
  if (value[field] === null) return null;
  if (!isRecord(value[field])) throw new Error(`Meeting field ${field} is malformed.`);
  return value[field];
}

function optionalAttempts(value: Record<string, unknown>): number | undefined {
  if (!hasOwn(value, "attempts")) return undefined;
  if (typeof value.attempts !== "number" || !Number.isInteger(value.attempts)) throw new Error("Meeting field attempts is malformed.");
  return value.attempts;
}

function optionalTimestamp(value: Record<string, unknown>, field: string): string | null | undefined {
  const result = optionalNullableString(value, field);
  if (result === null || result === undefined) return result;
  if (!Number.isFinite(Date.parse(result))) throw new Error(`Meeting field ${field} is malformed.`);
  return result;
}

function optionalMeetingFields(value: Record<string, unknown>): Pick<SessionMeeting, "provider" | "provider_label" | "manual_link" | "meeting_link" | "passcode" | "dial_in" | "last_error" | "attempts" | "needs_attention" | "generated_at"> {
  const fields: Pick<SessionMeeting, "provider" | "provider_label" | "manual_link" | "meeting_link" | "passcode" | "dial_in" | "last_error" | "attempts" | "needs_attention" | "generated_at"> = {};
  if (hasOwn(value, "provider")) fields.provider = optionalNullableProvider(value, "provider");
  if (hasOwn(value, "provider_label")) fields.provider_label = optionalNullableString(value, "provider_label");
  if (hasOwn(value, "manual_link")) fields.manual_link = optionalNullableString(value, "manual_link");
  if (hasOwn(value, "meeting_link")) fields.meeting_link = optionalNullableString(value, "meeting_link");
  if (hasOwn(value, "passcode")) fields.passcode = optionalNullableString(value, "passcode");
  if (hasOwn(value, "dial_in")) fields.dial_in = optionalDialIn(value, "dial_in");
  if (hasOwn(value, "last_error")) fields.last_error = optionalNullableString(value, "last_error");
  if (hasOwn(value, "attempts")) fields.attempts = optionalAttempts(value);
  if (hasOwn(value, "needs_attention")) fields.needs_attention = optionalBoolean(value, "needs_attention");
  if (hasOwn(value, "generated_at")) fields.generated_at = optionalTimestamp(value, "generated_at");
  return fields;
}

/** Normalizes the strict Event meeting response while preserving optional fields. */
export function normalizeEventMeeting(value: unknown): EventMeeting {
  if (!isRecord(value)) throw new Error("The Event meeting response is malformed.");
  return {
    event_id: requiredString(value.event_id, "event_id"),
    virtual: requiredBoolean(value.virtual, "virtual"),
    ...optionalMeetingFields(value),
    auto_generate: requiredBoolean(value.auto_generate, "auto_generate"),
    connection_status: requiredConnectionStatus(value.connection_status, "connection_status"),
    status: requiredMeetingStatus(value.status, "status"),
    link_source: requiredLinkSource(value.link_source, "link_source"),
  };
}

function normalizeSessionMeetingForKinds(value: unknown, acceptedKinds: readonly SessionMeeting["kind"][]): SessionMeeting {
  if (!isRecord(value)) throw new Error("The Session meeting response is malformed.");
  const kind = value.kind;
  if (typeof kind !== "string" || !acceptedKinds.includes(kind as SessionMeeting["kind"])) throw new Error("Meeting field kind is malformed.");
  const meeting: SessionMeeting = {
    kind: kind as SessionMeeting["kind"],
    resource_id: requiredString(value.resource_id, "resource_id"),
    virtual: requiredBoolean(value.virtual, "virtual"),
    ...optionalMeetingFields(value),
    auto_generate: requiredBoolean(value.auto_generate, "auto_generate"),
    connection_status: requiredConnectionStatus(value.connection_status, "connection_status"),
    status: requiredMeetingStatus(value.status, "status"),
    link_source: requiredLinkSource(value.link_source, "link_source"),
  };
  if (hasOwn(value, "session_id")) meeting.session_id = optionalNullableString(value, "session_id");
  if (hasOwn(value, "title")) meeting.title = optionalNullableString(value, "title");
  return meeting;
}

/** Normalizes the strict Event-session or legacy Training-session meeting response. */
export function normalizeSessionMeeting(value: unknown): SessionMeeting {
  return normalizeSessionMeetingForKinds(value, ["event_session", "training_session"]);
}

/** Normalizes the strict Training lesson meeting response, including the deployed `training_lesson` kind. */
export function normalizeTrainingSessionMeeting(value: unknown): SessionMeeting {
  return normalizeSessionMeetingForKinds(value, ["training_session", "training_lesson"]);
}

/** Normalizes the strict Event- or Training-session meeting list response. */
export function normalizeSessionMeetingList(value: unknown): SessionMeetingList {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new Error("The Session meeting list response is malformed.");
  return { items: value.items.map(normalizeSessionMeeting) };
}

/** Normalizes the strict list of Training lesson meeting responses. */
export function normalizeTrainingSessionMeetingList(value: unknown): SessionMeetingList {
  if (!isRecord(value) || !Array.isArray(value.items)) throw new Error("The Session meeting list response is malformed.");
  return { items: value.items.map(normalizeTrainingSessionMeeting) };
}

/** Normalizes one customer's Event or Training Session meeting state. */
export function normalizeCustomerSession(value: unknown): CustomerSession {
  if (!isRecord(value)) throw new Error("The Customer session meeting response is malformed.");
  const session: CustomerSession = {
    link_ready: requiredBoolean(value.link_ready, "link_ready"),
    ...optionalMeetingFields(value),
    can_join_now: requiredBoolean(value.can_join_now, "can_join_now"),
  };
  if (hasOwn(value, "session_id")) session.session_id = optionalNullableString(value, "session_id");
  if (hasOwn(value, "title")) session.title = optionalNullableString(value, "title");
  return session;
}

/** Normalizes the customer Event meeting response and its independently linked Sessions. */
export function normalizeCustomerEventMeeting(value: unknown): CustomerMeeting {
  if (!isRecord(value)) throw new Error("The Customer Event meeting response is malformed.");
  const sessions = hasOwn(value, "sessions")
    ? Array.isArray(value.sessions) ? value.sessions.map(normalizeCustomerSession) : (() => { throw new Error("Meeting field sessions is malformed."); })()
    : undefined;
  const meeting: CustomerMeeting = {
    event_id: requiredString(value.event_id, "event_id"),
    link_ready: requiredBoolean(value.link_ready, "link_ready"),
    ...optionalMeetingFields(value),
    can_join_now: requiredBoolean(value.can_join_now, "can_join_now"),
  };
  if (hasOwn(value, "title")) meeting.title = optionalNullableString(value, "title");
  if (sessions !== undefined) meeting.sessions = sessions;
  return meeting;
}

/** Normalizes the customer Training live-session meeting response. */
export function normalizeCustomerTrainingMeetings(value: unknown): CustomerTrainingMeetings {
  if (!isRecord(value) || !Array.isArray(value.sessions)) throw new Error("The Customer Training meeting response is malformed.");
  const meetings: CustomerTrainingMeetings = {
    training_id: requiredString(value.training_id, "training_id"),
    sessions: value.sessions.map(normalizeCustomerSession),
  };
  if (hasOwn(value, "title")) meetings.title = optionalNullableString(value, "title");
  return meetings;
}

/** Validates an Event/Session meeting update without collapsing omitted, false, null, or empty values. */
export function normalizeMeetingResourceUpdate(value: EventMeetingUpdate): EventMeetingUpdate {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Meeting update must be an object.");
  const body: EventMeetingUpdate = {};
  if (Object.prototype.hasOwnProperty.call(value, "provider")) {
    if (value.provider !== null && !MEETING_PROVIDERS.includes(value.provider as MeetingProvider)) throw new Error("The meeting provider is invalid.");
    body.provider = value.provider ?? null;
  }
  if (Object.prototype.hasOwnProperty.call(value, "auto_generate")) {
    if (value.auto_generate !== null && typeof value.auto_generate !== "boolean") throw new Error("Automatic meeting generation must be boolean or null.");
    body.auto_generate = value.auto_generate ?? null;
  }
  if (Object.prototype.hasOwnProperty.call(value, "manual_link")) {
    if (value.manual_link !== null && typeof value.manual_link !== "string") throw new Error("The manual meeting link must be a string or null.");
    if (typeof value.manual_link === "string" && value.manual_link.length > 2000) throw new Error("The manual meeting link cannot exceed 2000 characters.");
    body.manual_link = value.manual_link ?? null;
  }
  if (Object.keys(body).length === 0) throw new Error("At least one meeting setting must change.");
  return body;
}
