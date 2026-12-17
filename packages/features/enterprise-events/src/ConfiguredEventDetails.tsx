"use client";

import { SafeRichText } from "@ihp/enterprise-dashboard";
import { formatEventFieldValue, humanizeEventFieldCode, parseEventFieldValue } from "@ihp/shared";
import { useTranslation } from "react-i18next";
import { formatEventDeliveryMode as formatDeliveryMode, formatEventDurationType, formatTimeZoneLabel } from "./event-detail-formatters";
import { getEventFormFieldType, getEventMediaKind, isEventMediaRenderer } from "./event-form-field-type";
import { useEventTypes } from "./event-categories.queries";
import type { ActiveEventFormConfiguration, ActiveEventFormField, Event, EventCustomValue } from "./events.service";
import { isDeliveryFieldApplicable } from "./delivery-mode";
import EventMediaPreview from "./EventMediaPreview";
import { configuredMediaItems, mediaItemUrl } from "./event-media";
import { isProtectedMeetingLink } from "./event-meeting-link";

type Props = { configuration: ActiveEventFormConfiguration; event: Event; sessionsSection?: React.ReactNode };

function formatEventDeliveryMode(value: string): string { return formatDeliveryMode(value); }

/** Renders saved Event values with the form version's labels and preview metadata. */
export default function ConfiguredEventDetails({ configuration, event, sessionsSection }: Props) {
  const customValues = new Map((event.custom_values ?? []).map((item) => [item.field_id, item.value]));
  const sections = [...configuration.sections].filter((section) => section.is_enabled).sort((a, b) => a.position - b.position);
  const eventTypesQuery = useEventTypes(sections.some((section) => section.fields.some((field) => (field.core_key ?? field.stable_key ?? field.id) === "event_type")));
  const eventTypeNames = new Map((eventTypesQuery.data ?? []).flatMap((item) => [[item.key, item.name], [item.id, item.name]]));
  return <>{sections.map((section) => <DetailSection key={section.id} title={section.label} description={section.description}>{[...section.fields].filter((field) => field.is_enabled !== false).filter((field) => isDeliveryFieldApplicable(field.core_key ?? field.stable_key ?? field.id, event.delivery_mode)).sort((a, b) => a.position - b.position).map((field) => sessionsSection && isSessionsField(field) ? <div key={field.id} className="sm:col-span-2">{sessionsSection}</div> : <ConfiguredField key={field.id} field={field} event={event} eventTypeNames={eventTypeNames} value={field.source === "custom" ? customValueForField(field, customValues) : (field.core_key === "duration_type" ? event.duration_type : coreValue(field, event))} />)}</DetailSection>)}</>;
}

function DetailSection({ title, description, children }: { title: string; description?: string | null; children: React.ReactNode }) { return <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm"><h2 className="text-lg font-bold text-[#06201c]">{title}</h2>{description?.trim() ? <p className="mt-1 whitespace-pre-wrap text-sm text-[#52736a]">{description}</p> : null}<div className="mt-4 grid gap-4 sm:grid-cols-2">{children}</div></section>; }
function ConfiguredField({ field, event, eventTypeNames, value }: { field: ActiveEventFormField; event: Event; eventTypeNames: ReadonlyMap<string, string>; value: unknown }) {
  const { t, i18n } = useTranslation("enterpriseEvents");
  const labels = {
    missing: t("eventDetails.fieldDisplay.notProvided"),
    yes: t("eventDetails.fieldDisplay.yes"),
    no: t("eventDetails.fieldDisplay.no"),
    unavailable: t("eventDetails.fieldDisplay.unavailable"),
    linkAvailable: t("eventDetails.fieldDisplay.linkAvailable"),
    openLink: t("eventDetails.fieldDisplay.openLink"),
    sendEmail: t("eventDetails.fieldDisplay.sendEmail"),
    callPhone: t("eventDetails.fieldDisplay.callPhone"),
    protectedMeetingLink: t("eventDetails.fieldDisplay.protectedMeetingLink"),
    ticketFallback: (number: number) => t("eventDetails.fieldDisplay.ticketFallback", { number }),
    sessionFallback: (number: number) => t("eventDetails.fieldDisplay.sessionFallback", { number }),
    questionFallback: (number: number) => t("eventDetails.fieldDisplay.questionFallback", { number }),
    price: t("eventDetails.fieldDisplay.price"),
    capacity: t("eventDetails.fieldDisplay.capacity"),
    speaker: t("eventDetails.fieldDisplay.speaker"),
    speakerBio: t("eventDetails.fieldDisplay.speakerBio"),
    location: t("eventDetails.fieldDisplay.location"),
    meetingLink: t("eventDetails.fieldDisplay.meetingLink"),
    venueName: t("eventDetails.fieldDisplay.venueName"),
    address: t("eventDetails.fieldDisplay.address"),
    city: t("eventDetails.fieldDisplay.city"),
    coordinates: t("eventDetails.fieldDisplay.coordinates"),
    questionType: t("eventDetails.fieldDisplay.questionType"),
    options: t("eventDetails.fieldDisplay.options"),
    mediaFallback: (number: number) => t("eventDetails.fieldDisplay.mediaFallback", { number }),
  };
  const key = field.core_key ?? field.stable_key ?? field.id;
  return <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[0.12em] text-[#7f9d94]">{field.label}</p><div className="mt-1 text-sm font-semibold text-[#06201c]"><ReadOnlyValue field={field} keyName={key} value={value} event={event} eventTypeNames={eventTypeNames} labels={labels} locale={i18n.resolvedLanguage} /></div></div>;
}
function isSessionsField(field: ActiveEventFormField): boolean { const key = field.core_key ?? field.stable_key ?? field.id; return field.source === "core" && key === "sessions" && field.renderer === "sessions"; }
function ReadOnlyValue({ field, keyName, value, event, eventTypeNames, labels, locale }: { field: ActiveEventFormField; keyName: string; value: unknown; event: Event; eventTypeNames: ReadonlyMap<string, string>; labels: { missing: string; yes: string; no: string; unavailable: string; linkAvailable: string; openLink: string; sendEmail: string; callPhone: string; protectedMeetingLink: string }; locale?: string }) {
  const parsed = parseEventFieldValue(value);
  const fieldType = getEventFormFieldType(field);
  if (keyName === "ticket_types" || field.renderer === "ticket_types") return <TicketTypes value={parsed} field={field} />;
  if (keyName === "sessions" || field.renderer === "sessions") return <Sessions value={parsed} field={field} timeZone={event.time_zone} />;
  if (["venue", "location"].includes(keyName)) return <Venue value={parsed} />;
  if (["custom_fields", "registration_questions", "registration_fields"].includes(keyName) || field.renderer === "registration_fields") return <RegistrationQuestions value={parsed} field={field} />;
  if (["primary_image", "gallery_images", "videos", "documents"].includes(keyName)) return <Media value={parsed} kind={keyName} />;
  if (isEventMediaRenderer(fieldType)) return <Media value={parsed} kind={getEventMediaKind(fieldType)} />;
  if (["time_zone", "timezone"].includes(keyName)) return <span className="font-semibold text-[#06201c]">{formatTimeZoneLabel(String(value || event.time_zone), locale)}</span>;
  if (fieldType === "rich_text") return <SafeRichText html={typeof parsed === "string" ? parsed : null} className="prose prose-sm max-w-none break-words font-normal text-[#06201c]" fallback={labels.missing} />;
  if (keyName === "meeting_link" && isProtectedMeetingLink(String(value))) return <span>{labels.protectedMeetingLink}</span>;
  const linkType = getLinkType(field);
  if (linkType) return <FieldLink value={parsed} kind={linkType} labels={labels} />;
  return <span className="whitespace-pre-wrap break-words">{formatScalar(parsed, keyName, event, eventTypeNames, field, labels, locale)}</span>;
}

function getLinkType(field: ActiveEventFormField): "url" | "email" | "phone" | null {
  const type = `${field.renderer} ${field.value_type} ${field.core_key ?? ""} ${field.stable_key ?? ""}`.toLowerCase();
  if (/\b(email|e_mail)\b/.test(type)) return "email";
  if (/\b(phone|telephone|tel)\b/.test(type)) return "phone";
  return /\b(url|website|link|hyperlink)\b/.test(type) ? "url" : null;
}

function FieldLink({ value, kind, labels }: { value: unknown; kind: "url" | "email" | "phone"; labels: { missing: string; unavailable: string; openLink: string; sendEmail: string; callPhone: string } }) {
  if (typeof value !== "string" || !value.trim()) return <span>{labels.missing}</span>;
  const text = value.trim();
  const href = kind === "email" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)
    ? `mailto:${text}`
    : kind === "phone" && /^[+\d().\-\s]+$/.test(text)
      ? `tel:${text.replace(/[^\d+]/g, "")}`
      : kind === "url" ? safeUrl(text) : null;
  if (!href) return <span>{labels.unavailable}</span>;
  const label = kind === "email" ? labels.sendEmail : kind === "phone" ? labels.callPhone : labels.openLink;
  return <a href={href} target={kind === "url" ? "_blank" : undefined} rel={kind === "url" ? "noreferrer" : undefined} className="text-[#1f6a58] underline">{label}</a>;
}
function TicketTypes({ value, field }: { value: unknown; field: ActiveEventFormField }) {
  const { t, i18n } = useTranslation("enterpriseEvents");
  const items = asRecords(value);
  if (!items.length) return <span>{t("eventDetails.fieldDisplay.notProvided")}</span>;
  return <div className="space-y-3">{items.map((item, index) => <article key={String(item.id ?? index)} className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3"><p className="font-bold">{text(item.name) || t("eventDetails.fieldDisplay.ticketFallback", { number: index + 1 })}</p><div className="mt-1 grid gap-1 text-sm font-normal sm:grid-cols-2">{enabled(field, "price") && text(item.price) ? <span>{t("eventDetails.fieldDisplay.price")}: {formatPrice(text(item.price), text(item.currency), i18n.resolvedLanguage)}</span> : null}{enabled(field, "capacity") && text(item.capacity) ? <span>{t("eventDetails.fieldDisplay.capacity")}: {formatEventFieldValue(item.capacity, { value_type: "number" }, { missing: t("eventDetails.fieldDisplay.notProvided"), yes: t("eventDetails.fieldDisplay.yes"), no: t("eventDetails.fieldDisplay.no"), unavailable: t("eventDetails.fieldDisplay.unavailable"), linkAvailable: t("eventDetails.fieldDisplay.linkAvailable") }, i18n.resolvedLanguage)}</span> : null}</div></article>)}</div>;
}
function Sessions({ value, field, timeZone }: { value: unknown; field: ActiveEventFormField; timeZone: string }) {
  const { t, i18n } = useTranslation("enterpriseEvents");
  const items = asRecords(value);
  if (!items.length) return <span>{t("eventDetails.fieldDisplay.notProvided")}</span>;
  const labels = { missing: t("eventDetails.fieldDisplay.notProvided"), yes: t("eventDetails.fieldDisplay.yes"), no: t("eventDetails.fieldDisplay.no"), unavailable: t("eventDetails.fieldDisplay.unavailable"), linkAvailable: t("eventDetails.fieldDisplay.linkAvailable") };
  return <div className="space-y-3">{items.map((item, index) => <article key={String(item.id ?? index)} className="rounded-xl border border-[#edf3f0] bg-[#f9fcfa] p-3"><p className="break-words font-bold">{text(item.title) || t("eventDetails.fieldDisplay.sessionFallback", { number: index + 1 })}</p><div className="mt-1 space-y-1 text-sm font-normal">{enabled(field, "session_date") && text(item.session_date) ? <p>{formatEventFieldValue(item.session_date, { renderer: "date" }, labels, i18n.resolvedLanguage, timeZone)}</p> : null}{enabled(field, "start_time") && (text(item.start_time) || text(item.end_time)) ? <p>{[item.start_time, item.end_time].map((itemTime) => text(itemTime) ? formatEventFieldValue(itemTime, { renderer: "time" }, labels, i18n.resolvedLanguage, timeZone) : "").filter(Boolean).join(" – ")}</p> : null}{enabled(field, "description") && text(item.description) ? <p className="whitespace-pre-wrap">{text(item.description)}</p> : null}{enabled(field, "speaker") && text(item.speaker) ? <p>{t("eventDetails.fieldDisplay.speaker")}: {text(item.speaker)}</p> : null}{enabled(field, "speaker_bio") && text(item.speaker_bio) ? <p className="whitespace-pre-wrap">{t("eventDetails.fieldDisplay.speakerBio")}: {text(item.speaker_bio)}</p> : null}{enabled(field, "location") && text(item.location) ? <p>{t("eventDetails.fieldDisplay.location")}: {text(item.location)}</p> : null}{enabled(field, "meeting_link") && safeUrl(text(item.meeting_link)) ? <p><ExternalLink href={safeUrl(text(item.meeting_link))!} label={t("eventDetails.fieldDisplay.meetingLink")} /></p> : null}</div></article>)}</div>;
}
function Venue({ value }: { value: unknown }) {
  const { t } = useTranslation("enterpriseEvents");
  const item = asRecords(value)[0];
  if (!item) return <span>{t("eventDetails.fieldDisplay.notProvided")}</span>;
  const coordinates = asRecords(item.coordinates)[0];
  const details: Array<[string, unknown]> = [[t("eventDetails.fieldDisplay.venueName"), item.name], [t("eventDetails.fieldDisplay.address"), item.address], [t("eventDetails.fieldDisplay.city"), item.city]];
  return <div className="space-y-1 font-normal">{details.filter(([, part]) => text(part)).map(([label, part], index) => <p key={index}><span className="font-semibold">{label}:</span> {text(part)}</p>)}{coordinates && (text(coordinates.lat) || text(coordinates.lng)) ? <p><span className="font-semibold">{t("eventDetails.fieldDisplay.coordinates")}:</span> {[coordinates.lat, coordinates.lng].filter((part) => text(part)).join(", ")}</p> : null}</div>;
}
function RegistrationQuestions({ value, field }: { value: unknown; field: ActiveEventFormField }) {
  const { t } = useTranslation("enterpriseEvents");
  const items = asRecords(value);
  if (!items.length) return <span>{t("eventDetails.fieldDisplay.notProvided")}</span>;
  return <div className="space-y-2">{items.map((item, index) => <div key={index}><p className="font-bold">{text(item.label) || t("eventDetails.fieldDisplay.questionFallback", { number: index + 1 })}</p>{enabled(field, "type") && text(item.type) ? <p className="font-normal">{t("eventDetails.fieldDisplay.questionType")}: {humanizeEventFieldCode(text(item.type))}</p> : null}{enabled(field, "options") && asStrings(item.options).length ? <p className="font-normal">{t("eventDetails.fieldDisplay.options")}: {asStrings(item.options).join(", ")}</p> : null}</div>)}</div>;
}
function Media({ value, kind }: { value: unknown; kind: string }) {
  const { t } = useTranslation("enterpriseEvents");
  const values = configuredMediaItems(value);
  const mediaKind = kind === "videos" || kind === "video" ? "video" : kind === "documents" || kind === "document" ? "document" : "image";
  if (!values.length) return <span>{t("eventDetails.fieldDisplay.notProvided")}</span>;
  return <ul className="min-w-0 max-w-full space-y-2 overflow-hidden font-normal">{values.map((item, index) => <li key={`${mediaItemUrl(item)}-${index}`} className="min-w-0 max-w-full overflow-hidden"><EventMediaPreview item={item} kind={mediaKind} label={t("eventDetails.fieldDisplay.mediaFallback", { number: index + 1 })} /></li>)}</ul>;
}
function ExternalLink({ href, label }: { href: string; label: string }) { return <a href={href} target="_blank" rel="noopener noreferrer" className="break-all text-[#1f6a58] underline">{label}</a>; }
function formatPrice(value: string, currency: string, locale?: string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return value;
  if (currency) {
    try { return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 2 }).format(amount); } catch { return `${value} ${currency}`; }
  }
  return new Intl.NumberFormat(locale).format(amount);
}
function coreValue(field: ActiveEventFormField, event: Event): unknown {
  const key = field.core_key ?? field.stable_key ?? field.id;
  const explicitValues: Record<string, unknown> = {
    title: event.title, event_name: event.title, description: event.description,
    category: event.category, subcategory: event.subcategory, tags: event.tags,
    organiser_name: event.organiser_name, organiser_contact: event.organiser_contact,
    start_date: event.start_date, start_datetime: event.start_date, end_date: event.end_date,
    end_datetime: event.end_date, duration_type: event.duration_type,
    timezone: event.time_zone, time_zone: event.time_zone,
    registration_cutoff: event.registration_cutoff, registration_open_at: event.registration_open_at,
    registration_close_at: event.registration_close_at, delivery_mode: event.delivery_mode,
    event_type: event.event_type, pricing_type: event.pricing_type ?? (Number(event.price) === 0 ? "free" : "paid"),
    meeting_provider: event.meeting_provider, meeting_link: event.meeting_link, price: event.price,
    currency: event.currency, capacity: event.capacity, min_participants: event.min_participants,
    max_participants: event.max_participants, primary_image: event.primary_image,
    gallery_images: event.gallery_images, videos: event.videos, documents: event.documents,
    ticket_types: event.ticket_types, sessions: event.sessions, custom_fields: event.custom_fields,
    venue: event.venue, meals: event.meals, accommodation: event.accommodation,
  };
  if (Object.prototype.hasOwnProperty.call(explicitValues, key)) return explicitValues[key];
  if (Object.prototype.hasOwnProperty.call(event, key)) return event[key];
  const snakeCaseKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
  return Object.prototype.hasOwnProperty.call(event, snakeCaseKey) ? event[snakeCaseKey] : undefined;
}
function customValueForField(field: ActiveEventFormField, values: ReadonlyMap<string, EventCustomValue["value"]>): unknown {
  const keys = [field.id, field.stable_key, field.core_key].filter((key): key is string => Boolean(key));
  for (const key of keys) if (values.has(key)) return values.get(key);
  return undefined;
}
function formatScalar(value: unknown, key: string, event: Event, eventTypeNames: ReadonlyMap<string, string>, field: ActiveEventFormField, labels: { missing: string; yes: string; no: string; unavailable: string; linkAvailable: string; protectedMeetingLink: string }, locale?: string): string {
  if (value === null || value === undefined || value === "") return labels.missing;
  if (key === "duration_type") return formatEventDurationType(String(value));
  if (key === "delivery_mode") return formatEventDeliveryMode(String(value));
  if (key === "event_type") {
    const eventType = typeof value === "object" && value !== null ? value as { id?: string; key?: string; name?: string } : null;
    const typeKey = eventType?.key ?? eventType?.id ?? (typeof value === "string" ? value : "");
    if (eventType?.name) return eventType.name;
    if (typeKey && eventTypeNames.has(typeKey)) return eventTypeNames.get(typeKey) ?? labels.unavailable;
    return typeKey && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(typeKey)
      ? formatEventFieldValue(typeKey, field, labels, locale)
      : labels.unavailable;
  }
  if (["time_zone", "timezone"].includes(key)) return formatTimeZoneLabel(String(value), locale);
  if (["start_date", "start_datetime"].includes(key)) return formatEventFieldValue(event.start_date, { renderer: "datetime" }, labels, locale, event.time_zone);
  if (["end_date", "end_datetime"].includes(key)) return formatEventFieldValue(event.end_date, { renderer: "datetime" }, labels, locale, event.time_zone);
  if (["registration_cutoff", "registration_open_at", "registration_close_at"].includes(key)) return formatEventFieldValue(value, { renderer: "datetime" }, labels, locale, event.time_zone);
  if (key === "meeting_link" && isProtectedMeetingLink(String(value))) return labels.protectedMeetingLink;
  return formatEventFieldValue(value, field, labels, locale, event.time_zone);
}
function asRecords(value: unknown): Array<Record<string, unknown>> { if (Array.isArray(value)) return value.filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null && !Array.isArray(item)); if (typeof value === "object" && value !== null) return [value as Record<string, unknown>]; return []; }
function asStrings(value: unknown): string[] { return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []; }
function text(value: unknown): string { return value === null || value === undefined ? "" : String(value).trim(); }
function enabled(field: ActiveEventFormField, name: string): boolean { return !field.composite_config?.enabled_fields || field.composite_config.enabled_fields.includes(name); }
function safeUrl(value: string): string | null { try { const url = new URL(value); return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null; } catch { return null; } }
