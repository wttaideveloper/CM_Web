"use client";

import Link from "next/link";
import React, { useEffect, useState, type ReactNode } from "react";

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

function formatAvailabilitySummary(service: ServiceDto) {
  const schedule = service.availability_schedule?.filter((item) => item.is_available) ?? [];
  if (schedule.length === 0) return formatAvailability(service);

  const groups = new Map<string, string[]>();
  schedule.forEach((item) => {
    const time = item.start_time && item.end_time ? `${item.start_time}-${item.end_time}` : "hours vary";
    groups.set(time, [...(groups.get(time) ?? []), item.day.slice(0, 3)]);
  });

  return Array.from(groups.entries())
    .map(([time, days]) => `${days.length > 3 ? `${days.slice(0, 2).join(", ")} +${days.length - 2} more` : days.join(", ")} · ${time}`)
    .join("; ");
}

function ServiceCard({ service, detailHrefBase }: { service: ServiceDto; detailHrefBase?: string }) {
  const status = getServiceStatus(service);
  const serviceName = service.service_name.trim() || "Unnamed Service";
  const availability = formatAvailability(service);

  return (
    <article className="rounded-2xl border border-[#e1ebe6] bg-white p-2.5 shadow-sm transition hover:border-[#c7ddd4] hover:shadow-md sm:p-3">
      <div className="flex min-w-0 items-center gap-3">
        <ServiceBannerImage
          url={service.banner_image}
          alt={`${serviceName} banner`}
          className="h-14 w-14 shrink-0 rounded-xl object-cover sm:h-16 sm:w-16"
          fallback={(
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#e8f6ee] text-sm font-bold text-[#1f6a58] sm:h-16 sm:w-16">
              {getServiceNameInitials(serviceName)}
            </span>
          )}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
            <div className="min-w-0">
              <h3 className="break-words text-base font-bold text-[#06201c]">{serviceName}</h3>
              <p className="mt-0.5 text-sm text-[#52736a]">{service.service_category || providerServiceCopy.notProvided}</p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${getStatusClass(status)}`}>{status}</span>
              {detailHrefBase ? (
                <Link
                  href={`${detailHrefBase}/${service.id}`}
                  className="inline-flex h-8 items-center rounded-full border border-[#d7e5df] px-3 text-xs font-bold text-[#1f6a58] hover:bg-[#f4faf7]"
                >
                  {providerServiceCopy.viewDetails}
                </Link>
              ) : null}
            </div>
          </div>

          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[#31594d] sm:text-sm">
            <span>{service.duration || service.duration_minutes || 0} min</span>
            <span aria-hidden="true" className="text-[#9ab5aa]">·</span>
            <span>{formatCurrency(service.service_price ?? service.price ?? 0, service.currency)}</span>
            <span aria-hidden="true" className="text-[#9ab5aa]">·</span>
            <span className="min-w-0 max-w-full truncate" title={availability} aria-label={`${providerServiceCopy.fields.availability}: ${availability}`}>
              {formatAvailabilitySummary(service)}
            </span>
            <span className="sr-only">{providerServiceCopy.fields.deliveryMode}: {service.delivery_format || providerServiceCopy.notProvided}</span>
          </div>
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
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const canQuery = Boolean(providerUserId && enterpriseId && assignedServicesLoader);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timeoutId);
  }, [search]);

  const assignedServicesQuery = useQuery({
    queryKey: ["provider-services", "assigned", providerUserId, enterpriseId, debouncedSearch, page, pageSize],
    queryFn: ({ signal }) => {
      if (!providerUserId || !assignedServicesLoader) {
        throw new Error(providerServiceCopy.contractUnavailableDescription);
      }

      return assignedServicesLoader({ providerUserId, enterpriseId, search: debouncedSearch, page, pageSize, signal });
    },
    enabled: canQuery,
    staleTime: 30_000,
    retry: 1,
  });

  const services = assignedServicesQuery.data?.items ?? [];
  const pagination = assignedServicesQuery.data?.pagination;
  const totalPages = pagination ? Math.max(1, pagination.total_pages) : 1;

  return (
    <>
      <div>
        <h2 className="text-2xl font-bold text-[#06201c]">{providerServiceCopy.title}</h2>
        <p className="mt-1 text-sm text-[#52736a]">{providerServiceCopy.subtitle}</p>
      </div>

      <section className="mt-4">
        <label className="mb-3 block max-w-xl text-sm font-semibold text-[#52736a]">
          <span className="sr-only">Search assigned Services</span>
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search assigned Services"
            className="h-10 w-full rounded-xl border border-[#d7e5df] bg-white px-3 text-sm text-[#06201c] placeholder:text-[#8ca69e]"
          />
        </label>
        {assignedServicesQuery.isPending && canQuery ? (
          <div role="status" className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-10 text-center shadow-sm">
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
        ) : services.length === 0 ? (
          <StatePanel title={providerServiceCopy.emptyTitle} description={providerServiceCopy.emptyDescription} />
        ) : (
          <div className="grid gap-4">
            {services.map((service) => <ServiceCard key={service.id} service={service} detailHrefBase={detailHrefBase} />)}
          </div>
        )}
        {pagination && !assignedServicesQuery.error && services.length > 0 ? (
          <div className="mt-4 flex items-center justify-between gap-3">
            <span className="text-sm text-[#52736a]" role="status">Page {pagination.page} of {totalPages} · {pagination.total} Services</span>
            <div className="flex gap-2">
              <button type="button" disabled={pagination.page <= 1 || assignedServicesQuery.isFetching} onClick={() => setPage((current) => Math.max(1, current - 1))} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] disabled:opacity-40">Previous</button>
              <button type="button" disabled={pagination.page >= totalPages || assignedServicesQuery.isFetching} onClick={() => setPage((current) => current + 1)} className="h-10 rounded-full border border-[#d7e5df] px-4 text-sm font-semibold text-[#1f6a58] disabled:opacity-40">Next</button>
            </div>
          </div>
        ) : null}
      </section>
    </>
  );
}

function StatePanel({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-[#e1ebe6] bg-white px-5 py-10 text-center shadow-sm">
      <p className="font-bold text-[#06201c]">{title}</p>
      <p className="mt-2 text-sm text-[#52736a]">{description}</p>
      {action}
    </div>
  );
}
