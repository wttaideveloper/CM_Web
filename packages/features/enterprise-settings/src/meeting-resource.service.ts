import {
  MEETINGS_BASE_PATH,
  requestMeetingIntegration,
} from "./meeting-integration.service";
import {
  normalizeCustomerEventMeeting,
  normalizeCustomerTrainingMeetings,
  normalizeEventMeeting,
  normalizeMeetingResourceUpdate,
  normalizeSessionMeeting,
  normalizeSessionMeetingList,
  normalizeTrainingSessionMeeting,
  normalizeTrainingSessionMeetingList,
  type CustomerMeeting,
  type CustomerTrainingMeetings,
  type EventMeeting,
  type EventMeetingUpdate,
  type SessionMeeting,
  type SessionMeetingList,
} from "./meeting-resource.models";

function resourceId(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized) throw new Error(`A ${field} is required.`);
  return encodeURIComponent(normalized);
}

function eventMeetingPath(eventId: string): string {
  return `${MEETINGS_BASE_PATH}/events/${resourceId(eventId, "Event id")}`;
}

function eventSessionMeetingPath(eventId: string, sessionId: string): string {
  return `${eventMeetingPath(eventId)}/sessions/${resourceId(sessionId, "Session id")}`;
}

function trainingSessionMeetingPath(trainingId: string, sessionId: string): string {
  return `${MEETINGS_BASE_PATH}/trainings/${resourceId(trainingId, "Training id")}/sessions/${resourceId(sessionId, "Session id")}`;
}

/** Builds the Event-level meeting settings URL. */
export function buildEventMeetingUrl(eventId: string): string {
  return eventMeetingPath(eventId);
}

/** Builds the Event Session meeting settings URL. */
export function buildEventSessionMeetingUrl(eventId: string, sessionId: string): string {
  return eventSessionMeetingPath(eventId, sessionId);
}

/** Builds the Training live-session meeting settings URL. */
export function buildTrainingSessionMeetingUrl(trainingId: string, sessionId: string): string {
  return trainingSessionMeetingPath(trainingId, sessionId);
}

/** Loads the meeting settings and link for one Event. */
export function getEventMeeting(eventId: string, signal?: AbortSignal): Promise<EventMeeting> {
  return requestMeetingIntegration(eventMeetingPath(eventId), { method: "GET" }, normalizeEventMeeting, signal);
}

/** Updates only the supplied Event meeting settings. */
export function updateEventMeeting(eventId: string, update: EventMeetingUpdate, signal?: AbortSignal): Promise<EventMeeting> {
  return requestMeetingIntegration(eventMeetingPath(eventId), { method: "PUT", body: JSON.stringify(normalizeMeetingResourceUpdate(update)) }, normalizeEventMeeting, signal);
}

/** Generates or retries the generated meeting for one Event. */
export function generateEventMeeting(eventId: string, signal?: AbortSignal): Promise<EventMeeting> {
  return requestMeetingIntegration(`${eventMeetingPath(eventId)}/generate`, { method: "POST" }, normalizeEventMeeting, signal);
}

/** Deletes only the generated meeting for one Event. */
export function deleteGeneratedEventMeeting(eventId: string, signal?: AbortSignal): Promise<EventMeeting> {
  return requestMeetingIntegration(`${eventMeetingPath(eventId)}/generated`, { method: "DELETE" }, normalizeEventMeeting, signal);
}

/** Loads the independent meeting settings for every Event Session. */
export function getEventSessionMeetings(eventId: string, signal?: AbortSignal): Promise<SessionMeetingList> {
  return requestMeetingIntegration(`${eventMeetingPath(eventId)}/sessions`, { method: "GET" }, normalizeSessionMeetingList, signal);
}

/** Loads the independent meeting settings for one Event Session. */
export function getEventSessionMeeting(eventId: string, sessionId: string, signal?: AbortSignal): Promise<SessionMeeting> {
  return requestMeetingIntegration(eventSessionMeetingPath(eventId, sessionId), { method: "GET" }, normalizeSessionMeeting, signal);
}

/** Updates only the supplied Event Session meeting settings. */
export function updateEventSessionMeeting(eventId: string, sessionId: string, update: EventMeetingUpdate, signal?: AbortSignal): Promise<SessionMeeting> {
  return requestMeetingIntegration(eventSessionMeetingPath(eventId, sessionId), { method: "PUT", body: JSON.stringify(normalizeMeetingResourceUpdate(update)) }, normalizeSessionMeeting, signal);
}

/** Generates or retries the generated meeting for one Event Session. */
export function generateEventSessionMeeting(eventId: string, sessionId: string, signal?: AbortSignal): Promise<SessionMeeting> {
  return requestMeetingIntegration(`${eventSessionMeetingPath(eventId, sessionId)}/generate`, { method: "POST" }, normalizeSessionMeeting, signal);
}

/** Deletes only the generated meeting for one Event Session. */
export function deleteGeneratedEventSessionMeeting(eventId: string, sessionId: string, signal?: AbortSignal): Promise<SessionMeeting> {
  return requestMeetingIntegration(`${eventSessionMeetingPath(eventId, sessionId)}/generated`, { method: "DELETE" }, normalizeSessionMeeting, signal);
}

/** Loads the independent meeting settings for every live Session in one Training. */
export function getTrainingSessionMeetings(trainingId: string, signal?: AbortSignal): Promise<SessionMeetingList> {
  return requestMeetingIntegration(`${MEETINGS_BASE_PATH}/trainings/${resourceId(trainingId, "Training id")}/sessions`, { method: "GET" }, normalizeTrainingSessionMeetingList, signal);
}

/** Loads the independent meeting settings for one Training live Session. */
export function getTrainingSessionMeeting(trainingId: string, sessionId: string, signal?: AbortSignal): Promise<SessionMeeting> {
  return requestMeetingIntegration(trainingSessionMeetingPath(trainingId, sessionId), { method: "GET" }, normalizeTrainingSessionMeeting, signal);
}

/** Updates only the supplied Training live-session meeting settings. */
export function updateTrainingSessionMeeting(trainingId: string, sessionId: string, update: EventMeetingUpdate, signal?: AbortSignal): Promise<SessionMeeting> {
  return requestMeetingIntegration(trainingSessionMeetingPath(trainingId, sessionId), { method: "PUT", body: JSON.stringify(normalizeMeetingResourceUpdate(update)) }, normalizeTrainingSessionMeeting, signal);
}

/** Generates or retries the generated meeting for one Training live Session. */
export function generateTrainingSessionMeeting(trainingId: string, sessionId: string, signal?: AbortSignal): Promise<SessionMeeting> {
  return requestMeetingIntegration(`${trainingSessionMeetingPath(trainingId, sessionId)}/generate`, { method: "POST" }, normalizeTrainingSessionMeeting, signal);
}

/** Deletes only the generated meeting for one Training live Session. */
export function deleteGeneratedTrainingSessionMeeting(trainingId: string, sessionId: string, signal?: AbortSignal): Promise<SessionMeeting> {
  return requestMeetingIntegration(`${trainingSessionMeetingPath(trainingId, sessionId)}/generated`, { method: "DELETE" }, normalizeTrainingSessionMeeting, signal);
}

/** Loads customer meeting access for one registered Event. */
export function getCustomerEventMeeting(eventId: string, signal?: AbortSignal): Promise<CustomerMeeting> {
  return requestMeetingIntegration(`${MEETINGS_BASE_PATH}/my/events/${resourceId(eventId, "Event id")}`, { method: "GET" }, normalizeCustomerEventMeeting, signal);
}

/** Loads customer meeting access for one enrolled Training. */
export function getCustomerTrainingMeetings(trainingId: string, signal?: AbortSignal): Promise<CustomerTrainingMeetings> {
  return requestMeetingIntegration(`${MEETINGS_BASE_PATH}/my/trainings/${resourceId(trainingId, "Training id")}`, { method: "GET" }, normalizeCustomerTrainingMeetings, signal);
}
