"use client";

import Link from "next/link";
import React, { useMemo, type ReactNode } from "react";

import { useQuery } from "@tanstack/react-query";
import { formatCurrency } from "@ihp/shared";

import { getServiceNameInitials } from "../service-media";
import { providerServiceCopy } from "../provider-service-copy.en";
import type { ServiceDto } from "../types/service.types";
import type { ProviderMyServicesScreenProps } from "../types/service-screen-config.types";
import { ServiceBannerImage } from "./ServiceBannerImage";

function getServiceStatus(service: ServiceDto) {
  if (service.status === "draft") return "Draft";
  return service.service_status === false || service.status === "inactive" ? "Inactive" : "Active";
}

function getStatusClass(status: string) {
  if (status === "Active") return "bg-[#e8f6ee] text-[#16825b]";
  if (status === "Draft") return "bg-[#eef4ff] text-[#315ea8]";
  return "bg-[#fff7e5] text-[#b7791f]";
}

function formatAvailability(service: ServiceDto) {
  const schedule = service.availability_schedule?.filter((item) => item.is_available) ?? [];
  const entries = schedule.map((item) => {
    const times = item.start_time && item.end_time ? ` ${item.start_time}–${item.end_time}` : "";
    return `${item.day}${times}`;
  });

  return entries.length > 0 ? entries.join(" · ") : providerServiceCopy.noAvailability;
}

function isProviderAssignedService(service: ServiceDto, providerUserId: string) {
  return service.provider_user_id?.trim() === providerUserId;
}

function readVerifiedServices(data: { items: ServiceDto[] } | undefined, providerUserId: string | null) {
  if (!providerUserId || !data) return { services: [] as ServiceDto[], isValid: true };

  const services = data.items ?? [];
  return {
    services: services.filter((service) => isProviderAssignedService(service, providerUserId)),
    isValid: services.every((service) => isProviderAssignedService(service, providerUserId)),
  };
}

function ServiceCard({ service, detailHrefBase }: { service: ServiceDto; detailHrefBase?: string }) {
  const status = getServiceStatus(service);
  const serviceName = service.service_name.trim() || "Unnamed Service";

  return (
    <article className="rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm transition hover:border-[#c7ddd4] hover:shadow-md">
      <div className="flex min-w-0 flex-col gap-4 sm:flex-row">
        <ServiceBannerImage
          url={service.banner_image}
          alt={`${serviceName} banner`}
          className="h-20 w-full shrink-0 rounded-2xl object-cover sm:w-28"
          fallback={(
            <span className="flex h-20 w-full shrink-0 items-center justify-center rounded-2xl bg-[#e8f6ee] text-sm font-bold text-[#1f6a58] sm:w-28">
              {getServiceNameInitials(serviceName)}
            </span>
          )}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="break-words text-lg font-bold text-[#06201c]">{serviceName}</h3>
              <p className="mt-1 text-sm text-[#52736a]">{service.service_category || providerServiceCopy.notProvided}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${getStatusClass(status)}`}>{status}</span>
          </div>

          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{providerServiceCopy.fields.duration}</dt>
              <dd className="mt-1 font-semibold text-[#06201c]">{service.duration || service.duration_minutes || 0} min</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{providerServiceCopy.fields.price}</dt>
              <dd className="mt-1 font-semibold text-[#06201c]">{formatCurrency(service.service_price ?? service.price ?? 0, service.currency)}</dd>
            </div>
            <div>
              <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{providerServiceCopy.fields.deliveryMode}</dt>
              <dd className="mt-1 font-semibold text-[#06201c]">{service.delivery_format || providerServiceCopy.notProvided}</dd>
            </div>
            <div className="sm:col-span-2 lg:col-span-1">
              <dt className="text-xs font-bold uppercase tracking-[0.08em] text-[#7f9d94]">{providerServiceCopy.fields.availability}</dt>
              <dd className="mt-1 break-words font-semibold text-[#06201c]">{formatAvailability(service)}</dd>
            </div>
          </dl>

          {detailHrefBase ? (
            <div className="mt-4">
              <Link
                href={`${detailHrefBase}/${service.id}`}
                className="inline-flex h-10 items-center rounded-full border border-[#d7e5df] px-4 text-sm font-bold text-[#1f6a58] hover:bg-[#f4faf7]"
              >
                {providerServiceCopy.viewDetails}
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}

/** Renders the provider-only Services surface without falling back to enterprise-wide data. */
export default function ProviderMyServicesScreen({
  providerUserId,
  enterpriseId,
  assignedServicesLoader,
  detailHrefBase,
}: ProviderMyServicesScreenProps) {
  const canQuery = Boolean(providerUserId && enterpriseId && assignedServicesLoader);
  const assignedServicesQuery = useQuery({
    queryKey: ["provider-services", "assigned", providerUserId, enterpriseId],
    queryFn: ({ signal }) => {
      if (!providerUserId || !assignedServicesLoader) {
        throw new Error(providerServiceCopy.contractUnavailableDescription);
      }

      return assignedServicesLoader({ providerUserId, enterpriseId, signal });
    },
    enabled: canQuery,
    staleTime: 30_000,
    retry: 1,
  });

  const verification = useMemo(
    () => readVerifiedServices(assignedServicesQuery.data, providerUserId),
    [assignedServicesQuery.data, providerUserId],
  );

  return (
    <>
      <div>
        <h2 className="text-2xl font-bold text-[#06201c]">{providerServiceCopy.title}</h2>
        <p className="mt-1 text-sm text-[#52736a]">{providerServiceCopy.subtitle}</p>
      </div>

      <section className="mt-5 rounded-2xl border border-[#e1ebe6] bg-[#f9fcfa] p-4 shadow-sm">
        <div className="grid gap-3 sm:grid-cols-2">
          {[providerServiceCopy.futureScheduleTitle, providerServiceCopy.futureBookingsTitle].map((title) => (
            <div key={title} className="rounded-2xl border border-dashed border-[#c7ddd4] bg-white p-4">
              <h3 className="font-bold text-[#06201c]">{title}</h3>
              <p className="mt-1 text-sm text-[#52736a]">{providerServiceCopy.futureDescription}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-5">
        {assignedServicesQuery.isPending && canQuery ? (
          <div role="status" className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
            <p className="font-bold text-[#06201c]">{providerServiceCopy.loading}</p>
            <p className="mt-2 text-sm text-[#52736a]">{providerServiceCopy.loadingDescription}</p>
          </div>
        ) : !providerUserId ? (
          <StatePanel title={providerServiceCopy.identityUnavailableTitle} description={providerServiceCopy.identityUnavailableDescription} />
        ) : !assignedServicesLoader ? (
          <StatePanel title={providerServiceCopy.contractUnavailableTitle} description={providerServiceCopy.contractUnavailableDescription} />
        ) : assignedServicesQuery.error ? (
          <StatePanel
            title={providerServiceCopy.loadErrorTitle}
            description={assignedServicesQuery.error instanceof Error ? assignedServicesQuery.error.message : providerServiceCopy.loadErrorDescription}
            action={<button type="button" onClick={() => void assignedServicesQuery.refetch()} className="mt-5 h-11 rounded-full bg-[#1f6a58] px-5 text-sm font-bold text-white">{providerServiceCopy.retry}</button>}
          />
        ) : !verification.isValid ? (
          <StatePanel title={providerServiceCopy.responseInvalidTitle} description={providerServiceCopy.responseInvalidDescription} />
        ) : verification.services.length === 0 ? (
          <StatePanel title={providerServiceCopy.emptyTitle} description={providerServiceCopy.emptyDescription} />
        ) : (
          <div className="grid gap-4">
            {verification.services.map((service) => <ServiceCard key={service.id} service={service} detailHrefBase={detailHrefBase} />)}
          </div>
        )}
      </section>
    </>
  );
}

function StatePanel({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-16 text-center shadow-sm">
      <p className="font-bold text-[#06201c]">{title}</p>
      <p className="mt-2 text-sm text-[#52736a]">{description}</p>
      {action}
    </div>
  );
}
