"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { getEnterprises } from "@ihp/enterprises";
import { getProducts } from "@ihp/products";

import type { DashboardApprovalActivity, PendingApplication, PlatformDashboardScreenProps } from "./types";

type KpiState = {
  enterprises: number | null;
  products: number | null;
  pendingApplications: PendingApplication[] | null;
  profile: { fullName?: string; name?: string; username?: string } | null;
  loading: boolean;
};


function RevenueIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M12 2v20M16.5 6.5c0-1.9-2-3.5-4.5-3.5S7.5 4.6 7.5 6.5 9.3 9 12 9s4.5 1.1 4.5 3-2 3.5-4.5 3.5-4.5 1.6-4.5 3.5S9.5 22 12 22s4.5-1.4 4.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function BuildingIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M4 21V4h10v17M14 8h6v13M7 7h.01M10 7h.01M7 10h.01M10 10h.01M7 13h.01M10 13h.01M7 16h.01M10 16h.01M17 11h.01M17 14h.01M17 17h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function UsersIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M17 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm5 14v-2a4 4 0 0 0-3-3.87M17 4.13a4 4 0 0 1 0 7.74" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function PackageIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9ZM12 3v18M3 7.5l9 4.5 9-4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function CalendarIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function GraduationIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M2 9.5 12 4l10 5.5-10 5.5L2 9.5ZM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function MiniArrow() {
  return <svg aria-hidden="true" className="h-3 w-3" viewBox="0 0 24 24" fill="none"><path d="M5 12h14M12 5l7 7-7 7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function ActivityIcon({ kind }: { kind: "event" | "training" | "tenant" }) {
  const classes = { event: "bg-[#e8f6ee] text-[#1f6a58]", training: "bg-[#f4f0ff] text-[#7c3aed]", tenant: "bg-[#f1f4f3] text-[#52736a]" }[kind];
  return <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${classes}`}>{kind === "event" ? <CalendarIcon /> : kind === "training" ? <GraduationIcon /> : <BuildingIcon />}</span>;
}

export default function PlatformDashboardScreen({
  newEnterpriseHref = "/enterprises/create",
  approvalQueueHref = "/approval-queue",
  enterprisesLoader = getEnterprises,
  profileLoader,
  pendingApplicationsLoader,
  approvalActivityLoader,
}: PlatformDashboardScreenProps) {
  const [kpis, setKpis] = useState<KpiState & { approvalActivity: DashboardApprovalActivity[] | null }>({ enterprises: null, products: null, pendingApplications: null, profile: null, approvalActivity: null, loading: true });
  const [revenueYear, setRevenueYear] = useState("2026");

  async function loadDashboardCounts() {
    setKpis((current) => ({ ...current, loading: true }));
    try {
      const [enterpriseData, productData, applications, profile, approvalActivity] = await Promise.all([enterprisesLoader(), getProducts(), pendingApplicationsLoader?.() ?? Promise.resolve([]), profileLoader?.() ?? Promise.resolve(null), approvalActivityLoader?.() ?? Promise.resolve([])]);
      setKpis({ enterprises: enterpriseData.length, products: productData.length, pendingApplications: applications, profile, approvalActivity, loading: false });
    } catch {
      setKpis((current) => ({ ...current, loading: false, approvalActivity: current.approvalActivity ?? [] }));
    }
  }

  useEffect(() => { void loadDashboardCounts(); }, [enterprisesLoader]);

  const displayName = kpis.profile?.fullName?.trim() || kpis.profile?.name?.trim() || kpis.profile?.username?.trim();
  const stats = [
    { label: "Total Enterprises", value: kpis.enterprises === null ? kpis.loading ? "Loading" : "Unavailable" : String(kpis.enterprises), change: "" },
    { label: "Platform Revenue", value: "$0", subtitle: "Platform Revenue", change: "" },
    { label: "Active Users", value: "Unavailable", subtitle: "Active Users", change: "" },
    { label: "Pending Approvals", value: kpis.loading ? "Loading" : kpis.pendingApplications === null ? "Unavailable" : String(kpis.pendingApplications.length), subtitle: "Needs your attention", change: "" },
  ] as const;

  return (
    <div className="w-full min-w-0 overflow-x-hidden">
      <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-2xl font-bold text-[#06201c]">Good morning{displayName ? `, ${displayName}` : ""} &#128075;</h2></div>
        <div className="flex items-center gap-3"><button type="button" onClick={() => void loadDashboardCounts()} className="min-h-11 rounded-full border border-[#d7e5df] px-4 py-2 text-sm font-semibold text-[#1f6a58] transition hover:bg-[#f5faf7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">Refresh</button><Link href={newEnterpriseHref} className="flex min-h-11 items-center rounded-full bg-[#1f6a58] px-5 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-[#195646] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">+ New Enterprise</Link></div>
      </div>
      <div className="grid w-full min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {stats.map((item, index) => <div key={item.label} className="group min-h-[142px] w-full min-w-0 rounded-2xl border border-[#e1ebe6] bg-white p-5 shadow-sm transition-all duration-200 hover:bg-gradient-to-br hover:from-[#1f6a58] hover:to-[#8fc9a8] hover:shadow-md"><div className="mb-4 flex items-center justify-between"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#e8f6ee] text-[#1f6a58] transition-all duration-200 group-hover:bg-white/20 group-hover:text-white">{index === 0 ? <BuildingIcon /> : index === 1 ? <RevenueIcon /> : index === 2 ? <UsersIcon /> : <PackageIcon />}</div>{item.change ? <span className="flex items-center gap-1 text-xs font-bold text-[#08a36b] transition-all duration-200 group-hover:text-white"><MiniArrow />{item.change}</span> : null}</div><h3 className="text-2xl font-bold text-[#06201c] transition-colors duration-200 group-hover:text-white">{item.value}</h3><p className="mt-1 text-sm font-normal text-[#52736a] transition-colors duration-200 group-hover:text-white">{item.label}</p>{"subtitle" in item ? <p className="mt-1 text-xs font-medium text-[#7f9d94] transition-colors duration-200 group-hover:text-white/90">{item.subtitle}</p> : null}</div>)}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.6fr_0.8fr]">
        <section className="w-full min-w-0 rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5"><div className="mb-5 flex items-center justify-between gap-3"><div><h3 className="text-lg font-semibold text-[#06201c]">Platform Revenue</h3><p className="text-sm text-[#52736a]">Monthly GMV across all enterprises</p></div><div className="flex shrink-0 items-center gap-2"><label htmlFor="platform-revenue-year" className="sr-only">Revenue year</label><select id="platform-revenue-year" value={revenueYear} onChange={(event) => setRevenueYear(event.target.value)} className="h-11 rounded-full border border-[#d7e5df] bg-white px-3 text-sm text-[#52736a] transition hover:border-[#b9cfc7] focus:border-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]"><option value="2026">2026</option><option value="2025">2025</option></select></div></div><div className="flex h-36 items-end gap-1.5 sm:h-48 sm:gap-3">{[42, 58, 49, 74, 65, 82, 76, 91, 84, 98, 93, 106].map((height, index) => <div key={index} className="flex min-w-0 flex-1 flex-col items-center gap-1.5 sm:gap-2"><div className={`w-full rounded-t-xl transition-colors duration-200 hover:bg-[#8fb0a8] ${index === 11 ? "bg-[#1f6a58]" : "bg-[#c8d8d3]"}`} style={{ height: `${Math.max(24, Math.round(height * 0.7))}px` }} /><span className="text-[10px] leading-none text-[#52736a] sm:text-xs">{["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][index]}</span></div>)}</div></section>
        <section className="w-full min-w-0 rounded-2xl border border-[#e1ebe6] bg-white p-4 shadow-sm sm:p-5"><div className="mb-4 flex items-center justify-between"><h3 className="text-lg font-bold text-[#06201c]">Approval Queue</h3><Link href={approvalQueueHref} className="text-sm font-semibold text-[#1f6a58] transition-colors duration-200 hover:text-[#185746] hover:underline">Review All &rarr;</Link></div><div className="space-y-2.5">{kpis.pendingApplications?.length ? kpis.pendingApplications.slice(0, 4).map((item) => <div key={item.id} className="flex min-w-0 items-center justify-between gap-3 rounded-2xl px-3 py-2.5"><div className="min-w-0"><p className="truncate text-sm font-semibold text-[#06201c]">{item.tenantName || item.name || "Unnamed application"}</p><p className="truncate text-xs text-[#52736a]">{item.industryType || "Tenant application"}{item.submittedAt ? ` · ${new Date(item.submittedAt).toLocaleDateString()}` : ""}</p></div><span className="shrink-0 rounded-full bg-[#fff7e5] px-2.5 py-1 text-[11px] font-bold text-[#b7791f]">Pending</span></div>) : <p className="px-3 py-6 text-center text-sm text-[#52736a]">{kpis.loading ? "Loading" : kpis.pendingApplications === null ? "Unavailable" : "No pending applications"}</p>}</div></section>
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <section className="w-full min-w-0 rounded-2xl border border-[#e1ebe6] bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-[#edf3f0] p-5"><div><h3 className="text-lg font-bold text-[#06201c]">Approval Activity</h3><p className="mt-1 text-sm text-[#52736a]">Live items awaiting platform review</p></div><Link href={approvalQueueHref} className="text-sm font-semibold text-[#1f6a58] hover:underline">View all →</Link></div>
          <div>{kpis.approvalActivity?.length ? kpis.approvalActivity.slice(0, 5).map((item) => <div key={`${item.kind}-${item.id}`} className="flex gap-3 border-b border-[#edf3f0] p-4 last:border-0"><ActivityIcon kind={item.kind} /><div><p className="text-sm font-medium text-[#06201c]">{item.title}</p><p className="text-xs text-[#52736a]">{item.detail}{item.createdAt ? ` · ${new Date(item.createdAt).toLocaleDateString()}` : ""}</p></div></div>) : <p className="px-5 py-8 text-center text-sm text-[#52736a]">{kpis.loading ? "Loading" : "No pending approval activity"}</p>}</div>
        </section>
        <section className="w-full min-w-0 rounded-2xl border border-[#e1ebe6] bg-white shadow-sm"><div className="flex items-center justify-between border-b border-[#edf3f0] p-5"><div><h3 className="text-lg font-bold text-[#06201c]">Platform Snapshot</h3><p className="mt-1 text-sm text-[#52736a]">Current values from platform data sources</p></div><span className="rounded-full bg-[#e8f6ee] px-3 py-1 text-xs font-bold text-[#16825b]">Live</span></div><div className="grid gap-3 p-5 sm:grid-cols-2"><div className="rounded-xl bg-[#f4faf7] p-4"><p className="text-xs text-[#52736a]">Enterprises</p><p className="mt-1 text-2xl font-bold text-[#06201c]">{kpis.enterprises === null ? "Unavailable" : kpis.enterprises}</p></div><div className="rounded-xl bg-[#f4faf7] p-4"><p className="text-xs text-[#52736a]">Products</p><p className="mt-1 text-2xl font-bold text-[#06201c]">{kpis.products === null ? "Unavailable" : kpis.products}</p></div><div className="rounded-xl bg-[#f4faf7] p-4"><p className="text-xs text-[#52736a]">Tenant applications</p><p className="mt-1 text-2xl font-bold text-[#06201c]">{kpis.pendingApplications === null ? "Unavailable" : kpis.pendingApplications.length}</p></div><div className="rounded-xl bg-[#f4faf7] p-4"><p className="text-xs text-[#52736a]">Pending approvals</p><p className="mt-1 text-2xl font-bold text-[#06201c]">{kpis.approvalActivity === null ? "Unavailable" : kpis.approvalActivity.length}</p></div></div></section>
      </div>
    </div>
  );
}
