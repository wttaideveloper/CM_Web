"use client";

import { useTranslation } from "react-i18next";
import { formatEventFieldValue, humanizeEventFieldCode } from "@ihp/shared";

import type {
  EventSession,
  EventTicketType,
  PublishedEventDetails,
} from "./platform-events.service";

type Props = { event: PublishedEventDetails };
type DisplayLabels = {
  missing: string;
  yes: string;
  no: string;
  unavailable: string;
  linkAvailable: string;
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-bold text-[#06201c]">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value?.trim()) return null;
  return (
    <div className="min-w-0">
      <dt className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">{label}</dt>
      <dd className="mt-1 break-words text-sm text-[#183d32]">{value}</dd>
    </div>
  );
}

function eventDateTime(value: string | null | undefined, locale: string | undefined, timeZone: string | null | undefined, labels: DisplayLabels): string {
  if (!value?.trim()) return "";
  return formatEventFieldValue(value, { renderer: "datetime" }, labels, locale, timeZone);
}

function eventDate(value: string | null | undefined, locale: string | undefined, labels: DisplayLabels): string {
  if (!value?.trim()) return "";
  return formatEventFieldValue(value, { renderer: "date" }, labels, locale);
}

function eventTime(value: string | null | undefined, locale: string | undefined, labels: DisplayLabels): string {
  if (!value?.trim()) return "";
  return formatEventFieldValue(value, { renderer: "time" }, labels, locale);
}

function timeZoneLabel(value: string | null | undefined, locale: string | undefined, unavailable: string): string {
  if (!value?.trim()) return "";
  const zone = value.trim();
  const readableZone = zone.replace(/_/g, " ").replace(/\//g, " / ");
  try {
    const timeZoneName = new Intl.DateTimeFormat(locale, {
      timeZone: zone,
      timeZoneName: "shortOffset",
    }).formatToParts(new Date()).find((part) => part.type === "timeZoneName")?.value;
    return timeZoneName ? `${readableZone} (${timeZoneName})` : readableZone;
  } catch {
    return unavailable;
  }
}

function priceLabel(price: string | null | undefined, currency: string | null | undefined, locale: string | undefined): string | null {
  if (!price?.trim()) return null;
  const amount = Number(price);
  if (!Number.isFinite(amount)) return null;
  if (!currency?.trim()) {
    try {
      return new Intl.NumberFormat(locale).format(amount);
    } catch {
      return String(amount);
    }
  }
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currency.trim(),
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${new Intl.NumberFormat(locale).format(amount)} ${currency.trim()}`;
  }
}

function eventTypeLabel(value: PublishedEventDetails["event_type"], unavailable: string): string {
  const label = typeof value === "string" ? value : value?.name ?? value?.key;
  if (!label?.trim() || /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(label)) return unavailable;
  return humanizeEventFieldCode(label);
}

function TicketCard({ ticket, locale, fields }: { ticket: EventTicketType; locale?: string; fields: { price: string; capacity: string } }) {
  return (
    <article className="rounded-xl border border-[#e1ebe6] bg-[#fbfdfc] p-3">
      <h3 className="font-semibold text-[#183d32]">{ticket.name}</h3>
      <dl className="mt-2 grid gap-2 sm:grid-cols-2">
        <DetailField label={fields.price} value={priceLabel(ticket.price, ticket.currency, locale)} />
        <DetailField label={fields.capacity} value={ticket.capacity} />
      </dl>
    </article>
  );
}

function SessionCard({ session, locale, fields, labels }: { session: EventSession; locale?: string; fields: { date: string; time: string; speaker: string; speakerBio: string; location: string }; labels: DisplayLabels }) {
  const startTime = eventTime(session.start_time, locale, labels);
  const endTime = eventTime(session.end_time, locale, labels);
  const sessionTime = [startTime, endTime].filter((value) => value && value !== labels.missing).join(" – ");
  return (
    <article className="rounded-xl border border-[#e1ebe6] bg-[#fbfdfc] p-4">
      <h3 className="font-semibold text-[#183d32]">{session.title}</h3>
      <dl className="mt-2 grid gap-2 sm:grid-cols-2">
        <DetailField label={fields.date} value={eventDate(session.session_date, locale, labels)} />
        <DetailField label={fields.time} value={sessionTime} />
        <DetailField label={fields.speaker} value={session.speaker} />
        <DetailField label={fields.location} value={session.location} />
      </dl>
      {session.description ? <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-[#31594d]">{session.description}</p> : null}
      {session.speaker_bio ? <p className="mt-2 text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">{fields.speakerBio}<span className="mt-1 block whitespace-pre-wrap text-sm font-normal normal-case leading-6 tracking-normal text-[#52736a]">{session.speaker_bio}</span></p> : null}
    </article>
  );
}

/** Renders the public-safe core Event fields in localized, review-style sections. */
export default function PublishedEventSummarySections({ event }: Props) {
  const { t, i18n } = useTranslation("platformConfiguration");
  const locale = i18n.resolvedLanguage;
  const labels = {
    missing: t("eventDetails.fieldDisplay.notProvided"),
    yes: t("eventDetails.fieldDisplay.yes"),
    no: t("eventDetails.fieldDisplay.no"),
    unavailable: t("eventDetails.fieldDisplay.unavailable"),
    linkAvailable: t("eventDetails.fieldDisplay.linkAvailable"),
  };
  const fields = (key: string) => t(`eventDetails.fieldDisplay.fields.${key}`);
  const price = priceLabel(event.price, event.currency, locale);
  const venueHasDetails = Boolean(event.venue?.name || event.venue?.address || event.venue?.city);
  const tags = event.tags?.filter((tag) => tag.trim()) ?? [];

  return (
    <div className="space-y-5">
      <Section title={t("eventDetails.fieldDisplay.sections.overview")}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <DetailField label={fields("eventType")} value={eventTypeLabel(event.event_type, labels.unavailable)} />
          <DetailField label={fields("category")} value={event.category} />
          <DetailField label={fields("subcategory")} value={event.subcategory} />
          <DetailField label={fields("organizedBy")} value={event.enterprise_name || event.organiser_name} />
        </dl>
        {event.description ? <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#31594d]">{event.description}</p> : null}
        {tags.length ? <div className="mt-3"><p className="text-xs font-bold uppercase tracking-[.08em] text-[#7f9d94]">{fields("tags")}</p><div className="mt-2 flex flex-wrap gap-2">{tags.map((tag) => <span key={tag} className="rounded-full bg-[#edf3f0] px-3 py-1 text-sm font-semibold text-[#31594d]">{tag}</span>)}</div></div> : null}
      </Section>
      <Section title={t("eventDetails.fieldDisplay.sections.schedule")}>
        <dl className="grid gap-4 sm:grid-cols-2">
          <DetailField label={fields("starts")} value={eventDateTime(event.start_date, locale, event.time_zone, labels)} />
          <DetailField label={fields("ends")} value={eventDateTime(event.end_date, locale, event.time_zone, labels)} />
          <DetailField label={fields("timeZone")} value={timeZoneLabel(event.time_zone, locale, labels.unavailable)} />
          <DetailField label={fields("registrationOpens")} value={eventDateTime(event.registration_open_at, locale, event.time_zone, labels)} />
          <DetailField label={fields("registrationCloses")} value={eventDateTime(event.registration_close_at, locale, event.time_zone, labels)} />
          <DetailField label={fields("registrationCutoff")} value={eventDateTime(event.registration_cutoff, locale, event.time_zone, labels)} />
        </dl>
      </Section>
      {venueHasDetails || event.delivery_mode ? (
        <Section title={t("eventDetails.fieldDisplay.sections.location")}>
          <dl className="grid gap-4 sm:grid-cols-2">
            <DetailField label={fields("deliveryMode")} value={event.delivery_mode ? humanizeEventFieldCode(event.delivery_mode) : null} />
            <DetailField label={fields("venue")} value={event.venue?.name} />
            <DetailField label={fields("address")} value={event.venue?.address} />
            <DetailField label={fields("city")} value={event.venue?.city} />
          </dl>
        </Section>
      ) : null}
      {price || event.capacity || event.ticket_types?.length ? (
        <Section title={t("eventDetails.fieldDisplay.sections.tickets")}>
          <dl className="grid gap-4 sm:grid-cols-2">
            <DetailField label={fields("price")} value={price} />
            <DetailField label={fields("capacity")} value={event.capacity} />
            <DetailField label={fields("minimumParticipants")} value={event.min_participants} />
            <DetailField label={fields("maximumParticipants")} value={event.max_participants} />
          </dl>
          {event.ticket_types?.length ? <div className="mt-4 grid gap-3 md:grid-cols-2">{event.ticket_types.map((ticket, index) => <TicketCard key={`${ticket.id ?? ticket.name}-${index}`} ticket={ticket} locale={locale} fields={{ price: fields("price"), capacity: fields("capacity") }} />)}</div> : null}
        </Section>
      ) : null}
      {event.sessions?.length ? (
        <Section title={t("eventDetails.fieldDisplay.sections.sessions")}>
          <div className="space-y-3">{event.sessions.map((session, index) => <SessionCard key={`${session.id ?? session.title}-${index}`} session={session} locale={locale} fields={{ date: fields("date"), time: fields("time"), speaker: fields("speaker"), speakerBio: fields("speakerBio"), location: fields("location") }} labels={labels} />)}</div>
        </Section>
      ) : null}
    </div>
  );
}
