import type {
  CreateEventPayload,
  CreateEventCustomField,
  EventCustomField,
  EventSessionRecord,
  EventSessionInput,
  EventTicketType,
  CreateEventVenue,
  Event,
  UpdateEventPayload,
  EventModules,
  EventMealsInput,
  EventAccommodationInput,
} from "./events.service";
import { buildEventMediaPayload, buildEventMediaUpdatePayload, normalizeDocumentEntries, validateEventMediaLink, type EventDocumentEntry } from "./event-media";
import { validateSessions } from "./SessionTableEditor";
import { EVENT_DESCRIPTION_MAX_LENGTH, eventServiceOptionLengthError } from "./event-field-limits";
import { assertEventCurrencyConsistency, DEFAULT_EVENT_CURRENCY, eventCurrencyForSource, normalizeEventFormCurrency, normalizeEventPricingPayload, resolveEventCurrencySource, synchronizeEventCurrencies, synchronizeEventServiceEnablement, type EventCurrencyPolicy } from "./event-currency";
import { deriveEventPurchaseWindow, syncPurchaseWindows } from "./event-service-purchase-window";
import { buildEventVenue } from "./event-location";
import {
  hasUnsafeProtectedSessionMeetingLinkEdit,
  isProtectedMeetingLink,
  isUnsafeProtectedMeetingLinkEdit,
} from "./event-meeting-link";

/** An editable ticket row in the Create Event workspace. */
export interface EventTicketFormValue extends EventTicketType {}

/** An editable custom registration-field row. */
export interface EventCustomFieldFormValue extends EventCustomField {}

/** Local session value that retains backend identity while an Event is edited. */
export interface EventSessionFormValue extends EventSessionInput {
  client_id?: string;
  id?: string;
  location: string;
  description: string;
  speaker_bio: string;
  meeting_link?: string | null;
}

/** All local values maintained by the Create Event workspace. */
export interface CreateEventFormValues {
  title: string;
  description: string;
  category: string;
  subcategory: string;
  tags: string[];
  organiser_name: string;
  organiser_contact: string;
  start_date: string;
  end_date: string;
  duration_type: string;
  registration_cutoff: string;
  registration_open_at: string;
  registration_close_at: string;
  time_zone: string;
  event_type: string;
  delivery_mode: string;
  venue_name: string;
  venue_address: string;
  venue_city: string;
  meeting_link: string;
  meeting_provider: string;
  price: string;
  pricing_type: "free" | "paid";
  currency: string;
  tax_class: string;
  ticket_types: EventTicketFormValue[];
  capacity: string;
  min_participants: string;
  max_participants: string;
  primary_image: string;
  gallery_images: string[];
  videos: string[];
  documents: EventDocumentEntry[];
  custom_fields: EventCustomFieldFormValue[];
  sessions: EventSessionFormValue[];
  modules: EventModules | null;
  meals: EventMealsInput | null;
  accommodation: EventAccommodationInput | null;
}

/** Returns blank values for a newly opened Create Event workspace. */
export function createEmptyEventForm(): CreateEventFormValues {
  return {
    title: "", description: "", category: "", subcategory: "", tags: [], organiser_name: "",
    organiser_contact: "", start_date: "", end_date: "", duration_type: "", registration_cutoff: "",
    registration_open_at: "", registration_close_at: "", time_zone: "America/New_York", event_type: "", delivery_mode: "in_person",
    venue_name: "", venue_address: "", venue_city: "",
    meeting_link: "", meeting_provider: "", price: "", pricing_type: "paid", currency: DEFAULT_EVENT_CURRENCY, tax_class: "", ticket_types: [], capacity: "",
    min_participants: "", max_participants: "", primary_image: "", gallery_images: [], videos: [], documents: [],
    custom_fields: [], sessions: [], modules: null, meals: null, accommodation: null,
  };
}

/** Keeps Create Event service purchasing windows derived from registration dates. */
export function synchronizeCreateEventServiceWindows(values: CreateEventFormValues): CreateEventFormValues {
  const purchaseWindow = deriveEventPurchaseWindow(values.registration_open_at, values.registration_close_at, values.registration_cutoff);
  return synchronizeEventServiceEnablement({
    ...values,
    meals: values.modules?.meals === true && values.meals
      ? { ...values.meals, options: syncPurchaseWindows(values.meals.options ?? [], purchaseWindow) }
      : values.meals,
    accommodation: values.modules?.accommodation === true && values.accommodation
      ? { ...values.accommodation, options: syncPurchaseWindows(values.accommodation.options ?? [], purchaseWindow) }
      : values.accommodation,
  });
}

/** Applies the authoritative service currency and module flags to writable service payloads. */
function synchronizeServicePayloadValues(values: CreateEventFormValues, currencyPolicy?: EventCurrencyPolicy): CreateEventFormValues {
  const source = currencyPolicy ? resolveEventCurrencySource(values, currencyPolicy, null) : null;
  const currency = eventCurrencyForSource(values, source);
  const currencyValues = currencyPolicy && currency ? synchronizeEventCurrencies(values, currencyPolicy, currency) : values;
  return synchronizeEventServiceEnablement(currencyValues);
}

/** Builds a confirmed Create Event payload without response-only fields. */
export function buildCreateEventPayload(
  values: CreateEventFormValues,
  tenantId: string,
  enterpriseId: string,
  locationId: string,
  formConfigurationVersionId?: string,
  customValues?: Array<{ field_id: string; value: string | string[] | boolean | number | null }>,
  configuredCoreKeys?: ReadonlySet<string>,
  sessionsEnabledFields?: readonly string[],
  currencyPolicy?: EventCurrencyPolicy,
): CreateEventPayload {
  if (currencyPolicy) assertEventCurrencyConsistency(values, currencyPolicy);
  const synchronizedValues = synchronizeCreateEventServiceWindows(synchronizeServicePayloadValues(values, currencyPolicy));
  const resolvedPayloadCurrency = synchronizedValues.currency.trim()
    || (currencyPolicy ? eventCurrencyForSource(synchronizedValues, resolveEventCurrencySource(synchronizedValues, currencyPolicy, null)) : "")
    || "USD";
  const eventType = values.event_type.trim();
  if (!eventType) throw new Error("Select an Event Type before creating this Event.");
  const venue: CreateEventVenue = buildEventVenue(values.venue_name, values.venue_address, values.venue_city);

  const mediaPayload = buildEventMediaPayload(values);
  const pricingPayload = normalizeEventPricingPayload(synchronizedValues);
  const payload: CreateEventPayload = {
    tenant_id: tenantId,
    enterprise_id: enterpriseId,
    location_id: values.delivery_mode === "online" ? null : locationId || null,
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category.trim(),
    subcategory: values.subcategory.trim(),
    tags: values.tags,
    organiser_name: values.organiser_name.trim(),
    organiser_contact: values.organiser_contact.trim(),
    start_date: toBackendLocalDateTime(values.start_date),
    end_date: toBackendLocalDateTime(values.end_date),
    duration_type: values.duration_type,
    time_zone: values.time_zone,
    event_type: eventType,
    registration_cutoff: toBackendLocalDateTime(values.registration_cutoff),
    ...mediaPayload,
    delivery_mode: values.delivery_mode as "in_person",
    venue: values.delivery_mode === "online" ? null : venue,
    meeting_link: values.delivery_mode === "in_person" ? null : values.meeting_link.trim() || null,
    meeting_provider: values.delivery_mode === "in_person" ? null : values.meeting_provider.trim() || null,
    price: pricingPayload.price,
    pricing_type: pricingPayload.pricing_type,
    currency: pricingPayload.currency,
    tax_class: pricingPayload.pricing_type === "paid" ? values.tax_class.trim() || null : null,
    ticket_types: pricingPayload.ticket_types,
    capacity: toOptionalNumericString(values.capacity),
    min_participants: toOptionalNumericString(values.min_participants),
    max_participants: toOptionalNumericString(values.max_participants),
    registration_open_at: toBackendLocalDateTime(values.registration_open_at),
    registration_close_at: toBackendLocalDateTime(values.registration_close_at),
    custom_fields: values.custom_fields as CreateEventCustomField[],
    sessions: values.sessions.map((session) => mapSessionForPayload(session, sessionsEnabledFields, values.delivery_mode)),
    status: "draft",
    ...(formConfigurationVersionId ? { form_configuration_version_id: formConfigurationVersionId } : {}),
    ...(customValues ? { custom_values: customValues } : {}),
    ...(synchronizedValues.modules ? { modules: synchronizedValues.modules } : {}),
    ...(synchronizedValues.modules?.meals === true && synchronizedValues.meals ? { meals: synchronizedValues.meals } : {}),
    ...(synchronizedValues.modules?.accommodation === true && synchronizedValues.accommodation ? { accommodation: synchronizedValues.accommodation } : {}),
  };
  if (configuredCoreKeys) {
    const payloadFields: Record<string, keyof CreateEventPayload> = { title: "title", description: "description", category: "category", subcategory: "subcategory", tags: "tags", organiser_name: "organiser_name", organiser_contact: "organiser_contact", start_date: "start_date", start_datetime: "start_date", end_date: "end_date", end_datetime: "end_date", registration_cutoff: "registration_cutoff", registration_open_at: "registration_open_at", registration_close_at: "registration_close_at", timezone: "time_zone", time_zone: "time_zone", event_type: "event_type", delivery_mode: "delivery_mode", venue: "venue", meeting_link: "meeting_link", meeting_provider: "meeting_provider", pricing_type: "pricing_type", price: "price", currency: "currency", ticket_types: "ticket_types", capacity: "capacity", min_participants: "min_participants", max_participants: "max_participants", primary_image: "primary_image", gallery_images: "gallery_images", videos: "videos", documents: "documents", media: "primary_image", sessions: "sessions", custom_fields: "custom_fields", registration_questions: "custom_fields" };
    const configuredPayloadFields = new Set(
      Object.entries(payloadFields)
        .filter(([configurationKey]) => configuredCoreKeys.has(configurationKey))
        .map(([, payloadKey]) => payloadKey),
    );
    if (configuredCoreKeys.has("media")) for (const payloadKey of ["primary_image", "gallery_images", "videos", "documents"] as const) configuredPayloadFields.add(payloadKey);
    for (const payloadKey of new Set(Object.values(payloadFields))) {
      if (!configuredPayloadFields.has(payloadKey)) {
        delete (payload as Partial<CreateEventPayload>)[payloadKey];
      }
    }
  }
  if (values.modules) payload.modules = values.modules;
  if (synchronizedValues.modules?.meals === true && synchronizedValues.meals) payload.meals = synchronizedValues.meals;
  if (synchronizedValues.modules?.accommodation === true && synchronizedValues.accommodation) payload.accommodation = synchronizedValues.accommodation;
  return payload;
}

/** Converts a real Event response into usable editable controls without literal null values. */
export function eventToFormValues(event: Event): CreateEventFormValues {
  const pricingType = event.pricing_type ?? (Number(event.price) === 0 ? "free" : "paid");
  return {
    title: event.title, description: event.description, category: event.category, subcategory: event.subcategory,
    tags: event.tags, organiser_name: event.organiser_name, organiser_contact: event.organiser_contact,
    start_date: toDateTimeLocal(event.start_date), end_date: toDateTimeLocal(event.end_date), duration_type: event.duration_type,
    registration_cutoff: toDateTimeLocal(event.registration_cutoff), registration_open_at: toDateTimeLocal(event.registration_open_at),
    registration_close_at: toDateTimeLocal(event.registration_close_at), time_zone: event.time_zone, event_type: event.event_type ?? "", delivery_mode: event.delivery_mode,
    venue_name: event.venue?.name ?? "", venue_address: event.venue?.address ?? "", venue_city: event.venue?.city ?? "",
    meeting_link: event.meeting_link ?? "", meeting_provider: event.meeting_provider ?? "", price: event.price ?? "", pricing_type: pricingType,
    currency: normalizeEventFormCurrency(event.currency), tax_class: event.tax_class ?? "", ticket_types: event.ticket_types, capacity: event.capacity,
    min_participants: event.min_participants, max_participants: event.max_participants, primary_image: event.primary_image ?? "",
    gallery_images: event.gallery_images, videos: event.videos, documents: normalizeDocumentEntries(event.documents),
    custom_fields: event.custom_fields, sessions: event.sessions.map((session) => ({ ...(session.id ? { id: session.id } : {}), ...(session.speaker_user_id !== undefined ? { speaker_user_id: session.speaker_user_id } : {}), session_date: session.session_date ?? "", title: session.title, description: session.description ?? "", speaker: session.speaker ?? "", speaker_bio: session.speaker_bio ?? "", start_time: session.start_time ?? "", end_time: session.end_time ?? "", location: session.location ?? "", meeting_link: session.meeting_link ?? null })),
    modules: event.modules ?? null, meals: event.meals ?? null, accommodation: event.accommodation ?? null,
  };
}

const sessionFormKeys = ["session_date", "title", "description", "speaker", "speaker_user_id", "speaker_bio", "start_time", "end_time", "location", "meeting_link"] as const;
type SessionFormKey = typeof sessionFormKeys[number];

function formSessionFromRecord(session: EventSessionRecord): EventSessionFormValue {
  return {
    ...(session.id ? { id: session.id } : {}),
    ...(session.speaker_user_id !== undefined ? { speaker_user_id: session.speaker_user_id } : {}),
    session_date: session.session_date ?? "",
    title: session.title,
    description: session.description ?? "",
    speaker: session.speaker ?? "",
    speaker_bio: session.speaker_bio ?? "",
    start_time: session.start_time ?? "",
    end_time: session.end_time ?? "",
    location: session.location ?? "",
    meeting_link: session.meeting_link ?? null,
  };
}

/** Applies intentional form edits to the newest canonical session list before replacement. */
export function mergeLatestEventSessions(
  initialSessions: readonly EventSessionFormValue[],
  editedSessions: readonly EventSessionFormValue[],
  latestSessions: readonly EventSessionRecord[],
): EventSessionFormValue[] {
  const latest = latestSessions.map(formSessionFromRecord);
  const initialById = new Map(initialSessions.flatMap((session) => session.id ? [[session.id, session] as const] : []));
  const editedIds = new Set(editedSessions.flatMap((session) => session.id ? [session.id] : []));
  const deletedIds = new Set(initialById.keys());
  editedIds.forEach((id) => deletedIds.delete(id));
  const initialWithoutId = initialSessions.filter((session) => !session.id);
  const editedWithoutId = editedSessions.filter((session) => !session.id);
  const latestWithoutId = latest.filter((session) => !session.id);
  const mergedWithoutId = editedWithoutId.flatMap((editedSession, index) => {
    const initialSession = initialWithoutId[index];
    const latestSession = latestWithoutId[index];
    if (!initialSession) return [editedSession];
    if (!latestSession) return [];
    return [mergeChangedSession(initialSession, editedSession, latestSession)];
  });
  if (latestWithoutId.length > initialWithoutId.length) mergedWithoutId.push(...latestWithoutId.slice(initialWithoutId.length));
  const result = latest.filter((session) => session.id && !deletedIds.has(session.id));
  const resultIndexById = new Map(result.flatMap((session, index) => session.id ? [[session.id, index] as const] : []));

  editedSessions.forEach((editedSession) => {
    if (!editedSession.id) return;
    if (!initialById.has(editedSession.id)) {
      result.push(editedSession);
      return;
    }

    const latestIndex = resultIndexById.get(editedSession.id);
    if (latestIndex === undefined) return;
    const initialSession = initialById.get(editedSession.id)!;
    result[latestIndex] = mergeChangedSession(initialSession, editedSession, result[latestIndex]);
  });

  return [...result, ...mergedWithoutId];
}

function mergeChangedSession(
  initialSession: EventSessionFormValue,
  editedSession: EventSessionFormValue,
  latestSession: EventSessionFormValue,
): EventSessionFormValue {
  const merged = { ...latestSession };
  sessionFormKeys.forEach((key: SessionFormKey) => {
    if (editedSession[key] !== initialSession[key]) Object.assign(merged, { [key]: editedSession[key] });
  });
  return merged;
}

/** Builds the partial writable EventUpdate request, preserving untouched backend values. */
export function buildUpdateEventPayload(values: CreateEventFormValues, initialValues: CreateEventFormValues, locationId: string, initialLocationId: string, configuredCoreKeys?: ReadonlySet<string>, sessionsEnabledFields?: readonly string[], currencyPolicy?: EventCurrencyPolicy): UpdateEventPayload {
  if (currencyPolicy) assertEventCurrencyConsistency(values, currencyPolicy);
  const synchronizedValues = synchronizeServicePayloadValues(values, currencyPolicy);
  const changed = <Key extends keyof CreateEventFormValues>(key: Key): boolean => JSON.stringify(synchronizedValues[key]) !== JSON.stringify(initialValues[key]);
  const payload: UpdateEventPayload = {};
  const mediaUpdate = buildEventMediaUpdatePayload(values, initialValues);
  const scalarKeys: Array<keyof Pick<CreateEventFormValues, "title" | "description" | "category" | "subcategory" | "tags" | "organiser_name" | "organiser_contact" | "duration_type" | "time_zone" | "event_type" | "delivery_mode" | "primary_image" | "gallery_images" | "videos" | "documents" | "price" | "pricing_type" | "currency" | "ticket_types" | "capacity" | "min_participants" | "max_participants" | "custom_fields" | "sessions">> = ["title", "description", "category", "subcategory", "tags", "organiser_name", "organiser_contact", "duration_type", "time_zone", "event_type", "delivery_mode", "primary_image", "gallery_images", "videos", "documents", "price", "pricing_type", "currency", "ticket_types", "capacity", "min_participants", "max_participants", "custom_fields", "sessions"];
  for (const key of scalarKeys) {
    if (!changed(key)) continue;
    if (key === "capacity" || key === "min_participants" || key === "max_participants") {
      Object.assign(payload, { [key]: toOptionalNumericString(synchronizedValues[key]) });
    } else {
      if (key === "primary_image" || key === "gallery_images" || key === "videos" || key === "documents") Object.assign(payload, mediaUpdate);
      else Object.assign(payload, { [key]: synchronizedValues[key] });
    }
  }
  if (changed("sessions")) {
    if (hasUnsafeProtectedSessionMeetingLinkEdit(synchronizedValues.sessions, initialValues.sessions)) {
      throw new Error("One or more Sessions have protected meeting links. Enter replacement URLs before clearing or changing other fields.");
    }
    payload.sessions = synchronizedValues.sessions.map((session) => mapSessionForPayload(
      session,
      sessionsEnabledFields,
      synchronizedValues.delivery_mode,
      initialValues.sessions.find((initialSession) => initialSession.id === session.id),
    ));
  }
  if (changed("modules")) payload.modules = synchronizedValues.modules;
  if (changed("tax_class")) payload.tax_class = synchronizedValues.tax_class.trim() || null;
  if (changed("meals")) payload.meals = synchronizedValues.meals;
  if (changed("accommodation")) payload.accommodation = synchronizedValues.accommodation;
  const datetimeKeys: Array<keyof Pick<CreateEventFormValues, "start_date" | "end_date" | "registration_cutoff" | "registration_open_at" | "registration_close_at">> = ["start_date", "end_date", "registration_cutoff", "registration_open_at", "registration_close_at"];
  for (const key of datetimeKeys) if (changed(key)) Object.assign(payload, { [key]: toBackendLocalDateTime(synchronizedValues[key]) });
  const deliveryModeChanged = changed("delivery_mode");
  if (synchronizedValues.meeting_link !== initialValues.meeting_link) {
    if (isUnsafeProtectedMeetingLinkEdit(initialValues.meeting_link, synchronizedValues.meeting_link)) {
      throw new Error("This Event has a protected meeting link. Enter a replacement URL before clearing it.");
    }
    payload.meeting_link = synchronizedValues.meeting_link.trim() || null;
  }
  if (synchronizedValues.meeting_provider !== initialValues.meeting_provider) payload.meeting_provider = synchronizedValues.meeting_provider.trim() || null;
  if (deliveryModeChanged && synchronizedValues.delivery_mode === "in_person") {
    if (isUnsafeProtectedMeetingLinkEdit(initialValues.meeting_link, synchronizedValues.meeting_link)) {
      throw new Error("This Event has a protected meeting link and cannot be changed to In Person until the link is replaced.");
    }
    payload.meeting_link = null;
    payload.meeting_provider = null;
  }
  if (locationId !== initialLocationId) payload.location_id = locationId || null;
  if (deliveryModeChanged && synchronizedValues.delivery_mode === "online") {
    payload.location_id = null;
    payload.venue = null;
  }
  const venueFields: Array<keyof CreateEventFormValues> = ["venue_name", "venue_address", "venue_city"];
  if (venueFields.some((field) => changed(field)) || (deliveryModeChanged && synchronizedValues.delivery_mode !== "online")) {
    payload.venue = synchronizedValues.delivery_mode === "online" ? null : buildVenue(synchronizedValues);
  }
  if (synchronizedValues.pricing_type === "free" && (changed("pricing_type") || changed("price"))) payload.price = null;
  if (configuredCoreKeys) {
    const payloadKeys: Record<string, keyof UpdateEventPayload> = { title: "title", description: "description", category: "category", subcategory: "subcategory", tags: "tags", organiser_name: "organiser_name", organiser_contact: "organiser_contact", duration_type: "duration_type", start_date: "start_date", end_date: "end_date", registration_cutoff: "registration_cutoff", registration_open_at: "registration_open_at", registration_close_at: "registration_close_at", time_zone: "time_zone", event_type: "event_type", delivery_mode: "delivery_mode", venue: "venue", location_id: "location_id", meeting_link: "meeting_link", meeting_provider: "meeting_provider", pricing_type: "pricing_type", price: "price", currency: "currency", ticket_types: "ticket_types", capacity: "capacity", min_participants: "min_participants", max_participants: "max_participants", primary_image: "primary_image", gallery_images: "gallery_images", videos: "videos", documents: "documents", sessions: "sessions" };
    for (const [configurationKey, payloadKey] of Object.entries(payloadKeys)) if (!configuredCoreKeys.has(configurationKey) && !(configuredCoreKeys.has("media") && ["primary_image", "gallery_images", "videos", "documents"].includes(configurationKey))) delete (payload as Partial<UpdateEventPayload>)[payloadKey];
  }
  return payload;
}

export function mapSessionForPayload(session: EventSessionFormValue, enabledFields?: readonly string[], deliveryMode?: string, initialSession?: EventSessionFormValue): EventSessionInput {
  const { id: _id, client_id: _clientId, meeting_link, location, ...base } = session;
  const meetingLinkEnabled = enabledFields === undefined || enabledFields.length === 0 || enabledFields.includes("meeting_link");
  const locationApplicable = deliveryMode !== "online";
  const meetingLinkApplicable = deliveryMode === undefined || deliveryMode === "online" || deliveryMode === "hybrid";
  const normalizedMeetingLink = meeting_link?.trim();
  const speakerUserId = initialSession && session.speaker !== initialSession.speaker && session.speaker_user_id === initialSession.speaker_user_id
    ? null
    : session.speaker_user_id;
  const { speaker_user_id: _speakerUserId, ...baseWithoutSpeakerUserId } = base;
  return {
    ...baseWithoutSpeakerUserId,
    ...(speakerUserId !== undefined ? { speaker_user_id: speakerUserId } : {}),
    description: base.description?.trim() || null,
    speaker_bio: base.speaker_bio?.trim() || null,
    ...(locationApplicable && location?.trim() ? { location: location.trim() } : {}),
    ...(meetingLinkApplicable && meetingLinkEnabled && normalizedMeetingLink && !isProtectedMeetingLink(normalizedMeetingLink) ? { meeting_link: normalizedMeetingLink } : {}),
  };
}

function toOptionalNumericString(value: string | number | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  const normalized = String(value).trim();
  return normalized || null;
}

/** Validates the shared Event capacity and participant constraints. */
export function validateParticipantCapacity(values: Pick<CreateEventFormValues, "capacity" | "min_participants" | "max_participants">, errors: Record<string, string[]>): void {
  const fields = ["capacity", "min_participants", "max_participants"] as const;
  const valuesByField = Object.fromEntries(fields.map((field) => {
    const rawValue = values[field];
    const textValue = rawValue === null ? "" : String(rawValue).trim();
    return [field, { text: textValue, number: textValue ? Number(textValue) : null }];
  })) as Record<typeof fields[number], { text: string; number: number | null }>;
  for (const field of fields) {
    const value = valuesByField[field];
    if (value.text && (value.number === null || !Number.isFinite(value.number) || value.number < 0)) {
      errors[field] = ["Enter a non-negative number."];
    } else if (value.number !== null && !Number.isInteger(value.number)) {
      errors[field] = ["Enter a whole number."];
    }
  }
  const minimum = valuesByField.min_participants.number;
  const maximum = valuesByField.max_participants.number;
  const capacity = valuesByField.capacity.number;
  if (!valuesByField.capacity.text) {
    errors.capacity = ["Capacity is required."];
  }
  if (capacity !== null && Number.isFinite(capacity) && capacity <= 0) {
    errors.capacity = ["Capacity must be greater than 0."];
  }
  if (minimum !== null && maximum !== null && Number.isFinite(minimum) && Number.isFinite(maximum) && minimum > maximum) {
    errors.min_participants = ["Minimum participants must not exceed maximum participants."];
  }
  if (maximum !== null && capacity !== null && Number.isFinite(maximum) && Number.isFinite(capacity) && maximum > capacity) {
    errors.max_participants = ["Maximum participants must not exceed overall capacity."];
  }
}

/** Validates the safe, user-supplied Create Event values before submission. */
export function validateServiceSchedule(values: CreateEventFormValues, includePurchaseWindow = true): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const start = values.start_date;
  const end = values.end_date;
  const check = (key: "meals" | "accommodation", options: readonly { name?: string | null; description?: string | null; date?: string | null; purchase_start_at?: string | null; purchase_end_at?: string | null; service_start_at?: string | null; service_end_at?: string | null }[]) => {
    options.forEach((option, index) => {
      const prefix = `${key}.${index}`;
      const addError = (field: string, message: string) => {
        errors[`${prefix}.${field}`] = [message];
        errors[key] = [...(errors[key] ?? []), message];
      };
      const nameError = eventServiceOptionLengthError(key, "name", option.name ?? "");
      const descriptionError = eventServiceOptionLengthError(key, "description", option.description ?? "");
      if (nameError) addError("name", nameError);
      if (descriptionError) addError("description", descriptionError);
      if (option.date && ((start && option.date < start.slice(0, 10)) || (end && option.date > end.slice(0, 10)))) addError("date", "Service date must be within the Event schedule.");
      if (option.service_start_at && start && option.service_start_at < start || option.service_start_at && end && option.service_start_at > end) addError("service_start_at", "Service start must be within the Event schedule.");
      if (option.service_end_at && start && option.service_end_at < start || option.service_end_at && end && option.service_end_at > end) addError("service_end_at", "Service end must be within the Event schedule.");
      if (option.service_start_at && option.service_end_at && option.service_end_at < option.service_start_at) addError("service_end_at", "Service end must be after service start.");
      if (includePurchaseWindow && option.purchase_start_at && option.purchase_end_at && option.purchase_end_at < option.purchase_start_at) addError("purchase_end_at", "Purchase end must be after purchase start.");
    });
  };
  if (!includePurchaseWindow || values.modules?.meals === true) check("meals", values.meals?.options ?? []);
  if (!includePurchaseWindow || values.modules?.accommodation === true) check("accommodation", values.accommodation?.options ?? []);
  return errors;
}

export function validateEventForm(values: CreateEventFormValues, mode: "create" | "edit" = "create", requireTaxClass = false): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  const require = (field: keyof CreateEventFormValues, label: string) => {
    if (!String(values[field]).trim()) errors[field] = [`${label} is required.`];
  };
  if (mode === "create") {
    require("event_type", "Event Type");
    require("title", "Event name"); require("description", "Description"); require("category", "Category");
    require("organiser_name", "Organizer"); require("organiser_contact", "Organizer contact");
    require("start_date", "Start date and time"); require("end_date", "End date and time");
    require("registration_cutoff", "Registration cutoff"); require("registration_open_at", "Registration opening");
    require("registration_close_at", "Registration closing");
    require("pricing_type", "Pricing type");
    if (values.pricing_type === "paid") {
      if (!values.price.trim() && values.ticket_types.length === 0) errors.price = ["Paid Events need a price or at least one ticket type."];
      require("currency", "Currency");
      if (requireTaxClass && !values.tax_class.trim()) errors.tax_class = ["Choose a tax class for this paid Event."];
    }
    require("capacity", "Overall capacity");
    require("min_participants", "Minimum participants"); require("max_participants", "Maximum participants");
  }
  if (values.description.length > EVENT_DESCRIPTION_MAX_LENGTH) errors.description = [`Description must be ${EVENT_DESCRIPTION_MAX_LENGTH} characters or fewer.`];
  if (values.delivery_mode !== "online") {
    if (!values.venue_name.trim()) errors.venue = ["Venue name is required."];
    else if (!values.venue_address.trim()) errors.venue = ["Venue address is required."];
    else if (!values.venue_city.trim()) errors.venue = ["Venue city is required."];
  }
  validateDateOrder(values, errors);
  validateNumbers(values, errors);
  validateUrls(values, errors);
  validateRepeatingValues(values, errors);
  Object.assign(errors, validateServiceSchedule(values, mode === "create"));
  return errors;
}

function validateDateOrder(values: CreateEventFormValues, errors: Record<string, string[]>): void {
  const start = localDateTimeOrderValue(values.start_date); const end = localDateTimeOrderValue(values.end_date);
  const opens = localDateTimeOrderValue(values.registration_open_at); const closes = localDateTimeOrderValue(values.registration_close_at);
  const cutoff = localDateTimeOrderValue(values.registration_cutoff);
  if (start !== null && end !== null && end <= start) errors.end_date = ["End date and time must be after the start date and time."];
  if (opens !== null && closes !== null && closes <= opens) errors.registration_close_at = ["Registration closing time must be after registration opening time."];
  if (closes !== null && start !== null && closes > start) errors.registration_close_at = ["Registration closing time must be on or before the Event start."];
  if (cutoff !== null && opens !== null && cutoff <= opens) errors.registration_cutoff = ["Registration cutoff must be after registration opening time."];
  if (cutoff !== null && closes !== null && cutoff > closes) errors.registration_cutoff = ["Registration cutoff must not be after registration closing time."];
  if (cutoff !== null && start !== null && cutoff > start) errors.registration_cutoff = ["Registration cutoff must not be after the event starts."];
}

/** Converts a timezone-less datetime-local value into an orderable wall-clock value. */
export function localDateTimeOrderValue(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/.exec(value);
  if (!match) return null;

  const [, yearText, monthText, dayText, hourText, minuteText, secondText = "0", fraction = ""] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const millisecond = Number((fraction + "000").slice(0, 3));
  if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) return null;

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  date.setUTCHours(hour, minute, second, millisecond);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.getTime();
}

function validateNumbers(values: CreateEventFormValues, errors: Record<string, string[]>): void {
  const numericFields: Array<keyof CreateEventFormValues> = ["price", "capacity", "min_participants", "max_participants"];
  for (const field of numericFields) if (Number(values[field]) < 0 || !Number.isFinite(Number(values[field]))) errors[field] = ["Enter a non-negative number."];
  validateParticipantCapacity(values, errors);
}

function validateUrls(values: CreateEventFormValues, errors: Record<string, string[]>): void {
  const mediaValues: Array<[string, string]> = [["primary_image", values.primary_image], ...values.gallery_images.map((value) => ["gallery_images", value] as [string, string]), ...values.videos.map((value) => ["videos", value] as [string, string]), ...values.documents.map((value) => ["documents", value.url] as [string, string])];
  for (const [field, value] of mediaValues) if (value && validateEventMediaLink(value).error) errors[field] = [validateEventMediaLink(value).error as string];
  if (values.meeting_link && !isProtectedMeetingLink(values.meeting_link) && !isUrl(values.meeting_link)) errors.media = ["Enter a valid meeting link."];
}

function validateRepeatingValues(values: CreateEventFormValues, errors: Record<string, string[]>): void {
  const invalidTicket = values.pricing_type === "paid" && values.ticket_types.some(
    (ticket) =>
      !ticket.id.trim() ||
      !ticket.name.trim() ||
      !ticket.currency.trim() ||
      !isNonNegativeNumber(ticket.price) ||
      !isNonNegativeNumber(ticket.capacity),
  );
  if (invalidTicket) errors.ticket_types = ["Each ticket needs an ID, name, currency, non-negative price, and capacity."];

  const sessionError = validateSessions(values.sessions, values.start_date, values.end_date, undefined, ["session_date", "title", "speaker", "start_time", "end_time", "location"], [], values.delivery_mode);
  if (sessionError) errors.sessions = [sessionError];

  const invalidCustomField = values.custom_fields.some(
    (field) => !field.label.trim() || field.options.length === 0);
  if (invalidCustomField) errors.custom_fields = ["Each custom field needs a label and at least one option."];
}

function isNonNegativeNumber(value: string): boolean {
  return Number.isFinite(Number(value)) && Number(value) >= 0;
}

function isUrl(value: string): boolean {
  try { new URL(value); return true; } catch { return false; }
}

function buildVenue(values: CreateEventFormValues): CreateEventVenue {
  return buildEventVenue(values.venue_name, values.venue_address, values.venue_city);
}

function toDateTimeLocal(value: string): string {
  return /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})/.exec(value)?.[1] ?? "";
}

/** Serializes a datetime-local control value as the backend's timezone-less wall-clock datetime. */
function toBackendLocalDateTime(value: string): string {
  if (!value) return "";
  const match = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2})(?::(\d{2})(?:\.\d+)?)?$/.exec(value);
  return match ? `${match[1]}:${match[2] ?? "00"}` : value;
}
