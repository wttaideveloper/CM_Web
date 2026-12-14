"use client";

import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { GroupChatApiError, getMyGroupChatReport, listMyGroupChatReports } from "./group-chat/group-chat.service";
import { isValidGroupChatUuid } from "./group-chat-models";
import { formatGroupChatManagementTimestamp } from "./group-chat-timestamps";
import { groupChatMyReportDetailQueryKey, groupChatMyReportsQueryKey } from "./group-chat-my-reports";
import type { GroupChatMyReport, GroupChatMyReportStatus } from "./group-chat/group-chat.types";

type Props = {
  userScope: string;
  tenantScope: string;
  status: GroupChatMyReportStatus | "";
  page: number;
  selectedReportId: string;
  onStatusChange: (status: GroupChatMyReportStatus | "") => void;
  onPageChange: (page: number) => void;
  onSelectReport: (reportId: string) => void;
  onBackToGroups: () => void;
};

const PAGE_SIZE = 20;
const statuses: readonly (GroupChatMyReportStatus | "")[] = ["", "open", "reviewing", "resolved", "dismissed"];

function statusLabel(status: GroupChatMyReportStatus, t: (key: string) => string): string {
  return t(`submittedReports.status.${status}`);
}

function apiErrorMessage(error: unknown, t: (key: string) => string): string {
  if (error instanceof GroupChatApiError && error.status === 401) return t("submittedReports.unauthorized");
  if (error instanceof GroupChatApiError && error.status === 403) return t("submittedReports.unauthorized");
  if (error instanceof GroupChatApiError && error.status === 404) return t("submittedReports.notFound");
  return t("submittedReports.error");
}

function ReportSummary({ report, onSelect, t }: { report: GroupChatMyReport; onSelect: () => void; t: (key: string) => string }) {
  const groupName = report.group_name?.trim() || t("submittedReports.groupUnavailable");
  const target = report.report_type === "message" ? t("submittedReports.messageReport") : t("submittedReports.groupReport");
  return <article className="rounded-xl border border-[#e1ebe6] bg-white p-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h2 className="truncate text-sm font-bold text-[#16332b]">{groupName}</h2><p className="mt-1 text-xs text-[#52736a]">{target} · {t("submittedReports.reason")}: {report.reason}</p></div>
      <span className="shrink-0 rounded-full bg-[#e8f6ee] px-2.5 py-1 text-xs font-semibold text-[#1f6a58]">{statusLabel(report.status, t)}</span>
    </div>
    <dl className="mt-3 grid gap-2 text-xs text-[#52736a] sm:grid-cols-2"><div><dt className="font-semibold">{t("submittedReports.submitted")}</dt><dd>{formatGroupChatManagementTimestamp(report.submitted_at)}</dd></div><div><dt className="font-semibold">{t("submittedReports.updated")}</dt><dd>{formatGroupChatManagementTimestamp(report.updated_at)}</dd></div></dl>
    {report.resolution_summary ? <p className="mt-3 break-words text-sm text-[#16332b]"><span className="font-semibold">{t("submittedReports.resolution")}:</span> {report.resolution_summary}</p> : null}
    <button type="button" onClick={onSelect} className="mt-3 rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] hover:bg-[#e8f6ee]">{t("submittedReports.viewDetails")}</button>
  </article>;
}

function ReportDetails({ report, onBack, t }: { report: GroupChatMyReport; onBack: () => void; t: (key: string) => string }) {
  const target = report.report_type === "message" ? t("submittedReports.messageReport") : t("submittedReports.groupReport");
  return <div className="space-y-4"><button type="button" onClick={onBack} className="text-sm font-semibold text-[#1f6a58] hover:underline">← {t("submittedReports.back")}</button><div><p className="text-xs font-bold uppercase tracking-[0.14em] text-[#7f9d94]">{target}</p><h2 className="mt-1 text-xl font-bold text-[#06201c]">{report.group_name?.trim() || t("submittedReports.groupUnavailable")}</h2></div>
    <section className="rounded-xl border border-[#e1ebe6] bg-white p-4"><dl className="grid gap-3 text-sm sm:grid-cols-2"><div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">{t("submittedReports.reportId")}</dt><dd className="mt-1 break-all text-[#16332b]">{report.id}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">{t("submittedReports.statusLabel")}</dt><dd className="mt-1 text-[#16332b]">{statusLabel(report.status, t)}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">{t("submittedReports.submitted")}</dt><dd className="mt-1 text-[#16332b]">{formatGroupChatManagementTimestamp(report.submitted_at)}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wide text-[#7f9d94]">{t("submittedReports.updated")}</dt><dd className="mt-1 text-[#16332b]">{formatGroupChatManagementTimestamp(report.updated_at)}</dd></div></dl><div className="mt-4 space-y-3 text-sm text-[#16332b]"><p><span className="font-semibold">{t("submittedReports.reason")}:</span> {report.reason}</p>{report.details ? <p className="whitespace-pre-wrap break-words"><span className="font-semibold">{t("submittedReports.details")}:</span> {report.details}</p> : null}<p className="whitespace-pre-wrap break-words"><span className="font-semibold">{t("submittedReports.resolution")}:</span> {report.resolution_summary || t("submittedReports.noResolution")}</p></div></section>
    <section className="rounded-xl border border-[#e1ebe6] bg-white p-4"><h3 className="text-sm font-bold text-[#16332b]">{t("submittedReports.statusHistory")}</h3>{report.history?.length ? <ol className="mt-3 space-y-2">{report.history.map((step, index) => <li key={`${step.status}:${step.at}:${index}`} className="flex items-start justify-between gap-3 text-sm"><span className="font-semibold text-[#16332b]">{statusLabel(step.status, t)}</span><time className="text-xs text-[#52736a]">{formatGroupChatManagementTimestamp(step.at)}</time></li>)}</ol> : <p className="mt-2 text-sm text-[#52736a]">{t("submittedReports.noHistory")}</p>}</section>
  </div>;
}

/** Shows the authenticated user's own Group Chat reports without requesting message content. */
export default function GroupChatMySubmittedReports({ userScope, tenantScope, status, page, selectedReportId, onStatusChange, onPageChange, onSelectReport, onBackToGroups }: Props) {
  const { t } = useTranslation("groupChatSpeech");
  const listQuery = useQuery({ queryKey: groupChatMyReportsQueryKey(userScope, tenantScope, status, page), queryFn: ({ signal }) => listMyGroupChatReports({ status: status || undefined, page, pageSize: PAGE_SIZE, signal }), enabled: Boolean(userScope && tenantScope), retry: false, staleTime: 15000 });
  const detailQuery = useQuery({ queryKey: groupChatMyReportDetailQueryKey(userScope, tenantScope, selectedReportId), queryFn: () => getMyGroupChatReport(selectedReportId), enabled: Boolean(userScope && tenantScope && isValidGroupChatUuid(selectedReportId)), retry: false, staleTime: 15000 });
  const totalPages = listQuery.data ? Math.max(1, Math.ceil(listQuery.data.total / listQuery.data.page_size)) : 1;
  if (selectedReportId) {
    if (!isValidGroupChatUuid(selectedReportId)) return <div className="space-y-4"><button type="button" onClick={() => onSelectReport("")} className="text-sm font-semibold text-[#1f6a58] hover:underline">← {t("submittedReports.back")}</button><p className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#7a271a]" role="alert">{t("submittedReports.invalidId")}</p></div>;
    if (detailQuery.isPending) return <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]" role="status">{t("submittedReports.loading")}</p>;
    if (detailQuery.isError || !detailQuery.data) return <div className="space-y-3"><button type="button" onClick={() => onSelectReport("")} className="text-sm font-semibold text-[#1f6a58] hover:underline">← {t("submittedReports.back")}</button><div className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#7a271a]" role="alert"><p>{apiErrorMessage(detailQuery.error, t)}</p><button type="button" onClick={() => void detailQuery.refetch()} className="mt-2 font-semibold underline">{t("submittedReports.retry")}</button></div></div>;
    return <ReportDetails report={detailQuery.data} onBack={() => onSelectReport("")} t={t} />;
  }
  return <div className="space-y-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><button type="button" onClick={onBackToGroups} className="text-sm font-semibold text-[#1f6a58] hover:underline">← {t("submittedReports.backToGroups")}</button><h1 className="mt-3 text-xl font-bold text-[#06201c]">{t("submittedReports.title")}</h1><p className="mt-1 text-sm text-[#52736a]">{t("submittedReports.description")}</p></div><button type="button" onClick={() => void listQuery.refetch()} disabled={listQuery.isFetching} className="rounded-full border border-[#1f6a58] px-3 py-1.5 text-xs font-semibold text-[#1f6a58] disabled:opacity-50">{listQuery.isFetching ? t("submittedReports.refreshing") : t("submittedReports.refresh")}</button></div>
    <label className="block text-xs font-semibold text-[#16332b]">{t("submittedReports.statusLabel")}<select value={status} onChange={(event) => { onStatusChange(event.target.value as GroupChatMyReportStatus | ""); onPageChange(1); }} className="mt-1 h-9 rounded-lg border border-[#d7e5df] bg-white px-2 text-sm font-normal"><option value="">{t("submittedReports.allStatuses")}</option>{statuses.slice(1).map((value) => <option key={value} value={value}>{statusLabel(value as GroupChatMyReportStatus, t)}</option>)}</select></label>
    {listQuery.isPending ? <p className="rounded-xl bg-[#f9fcfa] p-4 text-sm text-[#52736a]" role="status">{t("submittedReports.loading")}</p> : listQuery.isError ? <div className="rounded-xl border border-[#f3d5d1] bg-[#fff7f6] p-4 text-sm text-[#7a271a]" role="alert"><p>{apiErrorMessage(listQuery.error, t)}</p><button type="button" onClick={() => void listQuery.refetch()} className="mt-2 font-semibold underline">{t("submittedReports.retry")}</button></div> : listQuery.data.items.length === 0 ? <p className="rounded-xl border border-dashed border-[#d7e5df] bg-[#f9fcfa] p-6 text-sm text-[#52736a]">{t("submittedReports.empty")}</p> : <div className="space-y-3">{listQuery.data.items.map((report) => <ReportSummary key={report.id} report={report} onSelect={() => onSelectReport(report.id)} t={t} />)}</div>}
    {listQuery.data && totalPages > 1 ? <div className="flex items-center justify-between text-xs text-[#52736a]"><span>Page {listQuery.data.page} of {totalPages}</span><span className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)} className="rounded-lg border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-40">Previous</button><button type="button" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} className="rounded-lg border border-[#d7e5df] px-3 py-1.5 font-semibold disabled:opacity-40">Next</button></span></div> : null}
  </div>;
}
