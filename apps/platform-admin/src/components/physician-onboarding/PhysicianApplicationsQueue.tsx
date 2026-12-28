"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { DateCell, ShortId, StatusPill } from "@ihp/ui";
import SearchableSelectField from "@/components/SearchableSelectField";
import {
  getPhysicianQueueStatusLabelKey,
  physicianQueryKeys,
  platformAdminPhysicianService,
} from "@ihp/physician-onboarding/service";
import type {
  ApplicationStatus,
  ApplicationsQueueQuery,
  ProviderPortalAccess,
} from "@ihp/physician-onboarding/types";

const STATUSES: ApplicationStatus[] = [
  "submitted",
  "changes_requested",
  "approved",
  "rejected",
  "suspended",
];
const SEARCH_DEBOUNCE_MS = 300;
const PORTAL_ACCESS_STATES: ProviderPortalAccess[] = [
  "not_set_up",
  "pending",
  "invited",
  "active",
  "failed",
];

/** Searches and filters the paginated individual-provider review queue. */
export function PhysicianApplicationsQueue() {
  const { t } = useTranslation("physicianOnboarding");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [query, setQuery] = useState<ApplicationsQueueQuery>({
    page: 1,
    page_size: 20,
  });
  const countriesQuery = useQuery({
    queryKey: physicianQueryKeys.countries(true),
    queryFn: () => platformAdminPhysicianService.getCountries(true),
    staleTime: 60_000,
    retry: 1,
  });
  const professionsQuery = useQuery({
    queryKey: physicianQueryKeys.professions(true),
    queryFn: () => platformAdminPhysicianService.getProfessions(true),
    staleTime: 60_000,
    retry: 1,
  });
  const listQuery = useQuery({
    queryKey: physicianQueryKeys.applications({
      ...query,
      q: debouncedSearch || undefined,
    }),
    queryFn: () =>
      platformAdminPhysicianService.listApplications({
        ...query,
        q: debouncedSearch || undefined,
      }),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: 1,
  });
  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => window.clearTimeout(timeoutId);
  }, [search]);
  const totalPages = Math.max(
    1,
    Math.ceil(
      (listQuery.data?.total ?? 0) / (query.page_size ?? 20),
    ),
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#52736a]">
          {t("common.platformEyebrow")}
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-[#06201c]">{t("queue.title")}</h1>
        <p className="text-sm text-[#52736a]">{t("queue.subtitle")}</p>
      </div>
      <div className="grid gap-3 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm sm:p-6 md:grid-cols-5">
        <label className="text-xs font-medium text-[#52736a]" htmlFor="queue-search">
          {t("queue.searchPlaceholder")}
          <input
            id="queue-search"
            type="search"
            placeholder={t("queue.searchPlaceholder")}
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setQuery((current) => ({ ...current, page: 1 }));
            }}
            className="mt-1 w-full rounded-xl border px-3 py-2"
          />
          <span className="mt-1 block text-[11px] font-normal text-[#52736a]">
            {t("queue.help.search")}
          </span>
        </label>
        <div>
          <label htmlFor="queue-status-filter" className="mb-1 block text-xs font-medium text-[#52736a]">{t("queue.filterStatus")}</label>
          <SearchableSelectField id="queue-status-filter" ariaLabel={t("queue.filterStatus")} value={query.status ?? ""} placeholder={t("queue.allStatuses")} options={[{ value: "", label: t("queue.allStatuses") }, ...STATUSES.map((status) => ({ value: status, label: t(getPhysicianQueueStatusLabelKey(status)) }))]} onChange={(value) => setQuery({ ...query, status: value as ApplicationStatus | "", page: 1 })} />
        </div>
        <div>
          <label htmlFor="queue-country-filter" className="mb-1 block text-xs font-medium text-[#52736a]">{t("queue.filterCountry")}</label>
          <SearchableSelectField id="queue-country-filter" ariaLabel={t("queue.filterCountry")} value={query.country ?? ""} placeholder={t("queue.allCountries")} options={[{ value: "", label: t("queue.allCountries") }, ...(countriesQuery.data ?? []).map((country) => ({ value: country.country, label: country.country_name }))]} onChange={(value) => setQuery({ ...query, country: value, page: 1 })} />
        </div>
        <div>
          <label htmlFor="queue-profession-filter" className="mb-1 block text-xs font-medium text-[#52736a]">{t("queue.filterProfession")}</label>
          <SearchableSelectField id="queue-profession-filter" ariaLabel={t("queue.filterProfession")} value={query.profession ?? ""} placeholder={t("queue.allProfessions")} options={[{ value: "", label: t("queue.allProfessions") }, ...(professionsQuery.data ?? []).map((profession) => ({ value: profession.code, label: profession.label }))]} onChange={(value) => setQuery({ ...query, profession: value, page: 1 })} />
        </div>
        <div>
          <label htmlFor="queue-portal-access-filter" className="mb-1 block text-xs font-medium text-[#52736a]">{t("queue.filterPortalAccess")}</label>
          <SearchableSelectField
            id="queue-portal-access-filter"
            ariaLabel={t("queue.filterPortalAccess")}
            value={query.portal_access ?? ""}
            placeholder={t("queue.allPortalAccess")}
            options={[
              { value: "", label: t("queue.allPortalAccess") },
              ...PORTAL_ACCESS_STATES.map((portalAccess) => ({
                value: portalAccess,
                label: t(`portalAccess.states.${portalAccess}`),
              })),
            ]}
            onChange={(value) =>
              setQuery({
                ...query,
                portal_access: value as ProviderPortalAccess | "",
                page: 1,
              })
            }
          />
        </div>
      </div>
      {countriesQuery.isError || professionsQuery.isError ? (
        <div role="alert" className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{t("queue.filterOptionsUnavailable")}</span>
          <button
            type="button"
            onClick={() => {
              if (countriesQuery.isError) void countriesQuery.refetch();
              if (professionsQuery.isError) void professionsQuery.refetch();
            }}
            className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
          >
            {t("common.retry")}
          </button>
        </div>
      ) : null}
      {listQuery.isFetching && listQuery.data ? (
        <p role="status" className="text-sm text-[#52736a]">
          {t("queue.updating")}
        </p>
      ) : null}
      {listQuery.isLoading && <div className="h-56 animate-pulse rounded-2xl bg-[#f0f5f2]" />}
      {listQuery.isError && <div role="alert" className="flex items-center justify-between rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><span>{t("errors.generic")}</span><button type="button" onClick={() => void listQuery.refetch()} className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]">{t("common.retry")}</button></div>}
      {listQuery.data && (
        <div className="overflow-x-auto rounded-2xl border border-[#e1ebe6] bg-white shadow-sm">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="border-b bg-[#f8fbf9] text-xs uppercase text-[#52736a]">
              <tr>
                <th className="px-4 py-3">{t("queue.columns.id")}</th>
                <th className="px-4 py-3">{t("queue.columns.applicant")}</th>
                <th className="px-4 py-3">{t("queue.columns.profession")}</th>
                <th className="px-4 py-3">{t("queue.columns.country")}</th>
                <th className="px-4 py-3">{t("queue.columns.registration")}</th>
                <th className="px-4 py-3">{t("queue.columns.status")}</th>
                <th className="px-4 py-3">{t("queue.columns.portalAccess")}</th>
                <th className="px-4 py-3">{t("queue.columns.submittedAt")}</th>
                <th className="px-4 py-3">{t("queue.columns.action")}</th>
              </tr>
            </thead>
            <tbody>
              {listQuery.data.items.length === 0 ? (
                <tr><td colSpan={9} className="px-4 py-8 text-center text-[#52736a]">{t("queue.empty")}</td></tr>
              ) : listQuery.data.items.map((item) => (
                <tr key={item.id} className="border-b last:border-none">
                  <td className="px-4 py-3"><ShortId value={item.id} /></td>
                  <td className="px-4 py-3"><div className="font-medium">{item.full_name ?? "—"}</div><div className="text-xs text-[#52736a]">{item.email ?? ""}</div></td>
                  <td className="px-4 py-3">{item.profession ?? "—"}</td>
                  <td className="px-4 py-3">{item.country ?? "—"}</td>
                  <td className="px-4 py-3 font-mono text-xs">{item.registration_number ?? "—"}</td>
                  <td className="px-4 py-3"><StatusPill status={item.status} label={t(getPhysicianQueueStatusLabelKey(item.status))} /></td>
                  <td className="px-4 py-3">
                    {item.portal_access
                      ? t(`portalAccess.states.${item.portal_access}`)
                      : "—"}
                  </td>
                  <td className="px-4 py-3"><DateCell value={item.submitted_at ?? undefined} /></td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      <Link
                        href={`/physician-applications/${item.id}`}
                        className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
                      >
                        {t("queue.reviewAction")}
                      </Link>
                      {item.enterprise_id ? (
                        <Link
                          href={`/enterprises/${encodeURIComponent(item.enterprise_id)}`}
                          className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#1f6a58] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7]"
                        >
                          {t("review.viewEnterprise")}
                        </Link>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-[#52736a]">
            <span>{t("common.pageOf", { page: query.page ?? 1, totalPages })}</span>
            <div className="flex gap-2">
              <button type="button" disabled={(query.page ?? 1) <= 1} onClick={() => setQuery({ ...query, page: (query.page ?? 1) - 1 })} className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50">{t("common.previous")}</button>
              <button type="button" disabled={(query.page ?? 1) >= totalPages} onClick={() => setQuery({ ...query, page: (query.page ?? 1) + 1 })} className="rounded-xl border border-[#d8e4df] bg-white px-3 py-1.5 text-xs font-semibold text-[#06201c] transition hover:border-[#9cc9b6] hover:bg-[#f4faf7] disabled:opacity-50">{t("common.next")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
