"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import {
  formatEventDiscussionNotificationDetails,
  formatEventFeedbackNotificationDetails,
  formatBlogWorkflowNotification,
  formatGroupChatNotificationDetails,
  getGroupChatNotificationTarget,
  formatNotificationTimestamp,
  formatRelativeBackendTimestamp,
  formatReviewModerationNotificationTitle,
  formatReviewNotificationDetails,
  formatReviewSubmissionNotification,
  formatServiceBookingNotificationDetails,
  formatTrainingNotificationDetails,
  notificationReason,
  resolveNotificationTarget,
} from "@ihp/realtime";
import { getEnterpriseHeaderRoleLabel, getEnterpriseSidebarRoleLabel, isInternalUserRole, resolveEnterprisePortalRole } from "@ihp/auth";
import { AppFrame, HeaderFrame, SidebarFrame } from "@ihp/ui";

import {
  enterpriseNavigationGroups,
  type EnterpriseNavigationIcon,
  type EnterpriseNavigationItem,
} from "./enterprise-navigation";

type EnterpriseAdminLayoutProps = {
  children: ReactNode;
  enterpriseReady?: boolean;
  profileHref: string;
  messagesHref?: string;
  notificationsHref?: string;
  resolveNavigationHref?: (item: EnterpriseNavigationItem) => string;
  user?: {
    fullName?: string;
    email?: string;
    tenantRole?: string | null;
  } | null;
  onLogout: () => Promise<void> | void;
  notifications?: Array<{ id: string; notification_type: string; title: string; body: string; is_read: boolean; created_at: string | null; data: Record<string, unknown> }>;
  totalUnreadCount?: number;
  onNotificationRead?: (id: string) => Promise<void>;
  onMarkAllNotificationsRead?: () => Promise<void>;
  onNotificationNavigate?: (target: string) => void;
  workflowNotifications?: { items: readonly { id: string; title: string; message: string; notification_type: string; category?: string; is_read: boolean; metadata: Record<string, unknown>; created_at?: string | null }[]; unreadCount: number; error?: string | null; onRead: (id: string) => Promise<unknown> | void; onMarkAllRead: () => Promise<unknown> | void };
};

type OpenMenu = "notifications" | "settings" | "profile" | null;

function DashboardIcon() {
  return <Icon path="M4 4h7v7H4V4Zm9 0h7v5h-7V4ZM4 13h5v7H4v-7Zm7 0h9v7h-9v-7Z" />;
}

function BuildingIcon() {
  return <Icon path="M4 20V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v15M14 8h5a1 1 0 0 1 1 1v11M8 8h.01M8 12h.01M8 16h.01M11 8h.01M11 12h.01M11 16h.01M17 12h.01M17 16h.01" />;
}

function DetailsIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2" /><circle cx="12" cy="12" r="2" fill="currentColor" /></svg>;
}

function PackageIcon() {
  return <Icon path="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9ZM12 3v18M3 7.5l9 4.5 9-4.5" />;
}

function ServiceIcon() {
  return <Icon path="M14 7 7 14M6 8l2-2a2.8 2.8 0 1 1 4 4l-2 2M12 14l2-2a2.8 2.8 0 1 1 4 4l-2 2M5 19l4-4" />;
}

function CalendarIcon() {
  return <Icon path="M7 3v4M17 3v4M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />;
}

function TrainingIcon() {
  return <Icon path="M2 9.5 12 4l10 5.5-10 5.5L2 9.5ZM6 11.5V16c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.5" />;
}

function ProgramIcon() {
  return <Icon path="M4 4h6v6H4V4ZM14 4h6v6h-6V4ZM4 14h6v6H4v-6ZM14 14h6v6h-6v-6Z" />;
}

function ChartIcon() {
  return <Icon path="M4 19.5h16M7 16v-4M12 16V8M17 16v-7" />;
}

function FinanceIcon() {
  return <Icon path="M3 7h18v12H3zM3 10h18M7 15h3" />;
}

function SettingsIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M12 8.2A3.8 3.8 0 1 0 12 15.8 3.8 3.8 0 0 0 12 8.2Zm7.4 3.8a7.1 7.1 0 0 0-.1-1l2-1.5-2-3.4-2.4.8a7.2 7.2 0 0 0-1.7-1L15.1 3h-4.2l-.9 2.9a7.2 7.2 0 0 0-1.7 1l-2.4-.8-2 3.4 2 1.5a7.1 7.1 0 0 0 0 2l-2 1.5 2 3.4 2.4-.8a7.2 7.2 0 0 0 1.7 1l.9 2.9h4.2l.9-2.9a7.2 7.2 0 0 0 1.7-1l2.4.8 2-3.4-2-1.5c.1-.3.1-.7.1-1Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" /></svg>;
}

function Icon({ path }: { path: string }) {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d={path} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function BellIcon() {
  return <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M13.7 21a2 2 0 0 1-3.4 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
}

function MessageIcon() {
  return <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M7 18.5 4 21V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M8.5 10h7M8.5 13h4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
}

function HeaderSettingsIcon() {
  return <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="2" /><path d="M19 13.5a7.8 7.8 0 0 0 0-3l2-1.5-2-3.4-2.4 1a8.5 8.5 0 0 0-2.6-1.5L13.7 2h-3.4L10 5.1a8.5 8.5 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.5a7.8 7.8 0 0 0 0 3L3 15l2 3.4 2.4-1a8.5 8.5 0 0 0 2.6 1.5l.3 3.1h3.4l.3-3.1a8.5 8.5 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function ChevronRightIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function getInitials(name: string | undefined, email: string | undefined) {
  const initials = (name ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
  return initials || email?.trim().slice(0, 2).toUpperCase() || "IH";
}

const navigationIcons: Record<EnterpriseNavigationIcon, () => React.JSX.Element> = {
  dashboard: DashboardIcon,
  building: BuildingIcon,
  details: DetailsIcon,
  package: PackageIcon,
  service: ServiceIcon,
  calendar: CalendarIcon,
  training: TrainingIcon,
  program: ProgramIcon,
  chart: ChartIcon,
  finance: FinanceIcon,
  settings: SettingsIcon,
};

function isActive(pathname: string, item: EnterpriseNavigationItem) {
  if (item.activeMatch === "never") return false;
  if (item.activeMatch === "exact") return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function Brand({ roleLabel }: { roleLabel: string }) {
  return <Link href="/admin/dashboard" aria-label={`Invigorate Health ${roleLabel}`} className="flex items-center gap-3 transition-opacity hover:opacity-90"><div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1f6a58] text-white"><svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 32 32" fill="none"><path d="M25 7C15.2 7.9 8.3 13.6 7.6 23.7C15.7 24.2 23.1 18.8 25 7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M8.5 22.8C12 19.4 15.4 17.5 20 16.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></div><div className="hidden sm:block"><h1 className="text-lg font-bold text-[#07352d]">Invigorate Health</h1><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#52736a]">{roleLabel}</p></div></Link>;
}

export function EnterpriseAdminLayout({
  children,
  enterpriseReady = true,
  profileHref,
  messagesHref,
  notificationsHref,
  resolveNavigationHref = (item) => item.href,
  user,
  onLogout,
  notifications = [],
  totalUnreadCount = 0,
  onNotificationRead,
  onMarkAllNotificationsRead,
  onNotificationNavigate,
  workflowNotifications,
}: EnterpriseAdminLayoutProps) {
  const pathname = usePathname();
  const portalRole = resolveEnterprisePortalRole(user?.tenantRole);
  const notificationScope = isInternalUserRole(user?.tenantRole)
    ? "provider"
    : "enterprise";
  const sidebarRoleLabel = getEnterpriseSidebarRoleLabel(portalRole);
  const headerRoleLabel = getEnterpriseHeaderRoleLabel(portalRole);
  const headerRef = useRef<HTMLElement | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const [notificationActionFailed, setNotificationActionFailed] = useState(false);
  const showEnterpriseChrome = enterpriseReady;

  useEffect(() => {
    document.body.style.overflow = mobileSidebarOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileSidebarOpen]);

  useEffect(() => {
    const closeMenu = (event: MouseEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) setOpenMenu(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setOpenMenu(null); };
    document.addEventListener("mousedown", closeMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, []);

  const navigation = useMemo(
    () => enterpriseNavigationGroups.map((group) => ({ ...group, items: group.items.map((item) => ({ item, href: resolveNavigationHref(item) })) })),
    [resolveNavigationHref],
  );
  const displayNotifications = useMemo(() => {
    return (workflowNotifications?.items ?? []).map((item) => ({
      id: item.id,
      notification_type: item.notification_type,
      category: item.category,
      metadata: item.metadata,
      title: item.title,
      body: item.message,
      is_read: item.is_read,
      created_at: item.created_at ?? null,
      data: item.metadata,
    }));
  }, [workflowNotifications]);
  const displayUnreadCount = workflowNotifications?.unreadCount ?? 0;

  const handleNotificationClick = (item: (typeof displayNotifications)[number]) => {
    setNotificationActionFailed(false);
    const target = (messagesHref ? getGroupChatNotificationTarget(item, messagesHref) : null)
      ?? resolveNotificationTarget(item, notificationScope);
    if (target) {
      closeMenu();
      if (onNotificationNavigate) onNotificationNavigate(target);
      else window.location.assign(target);
    }
    if (item.is_read) return;
    const readResult = workflowNotifications?.items.some((notification) => notification.id === item.id)
      ? workflowNotifications.onRead(item.id)
      : onNotificationRead?.(item.id);
    void Promise.resolve(readResult).catch(() => setNotificationActionFailed(true));
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotificationActionFailed(false);
    try {
      await workflowNotifications?.onMarkAllRead();
    } catch {
      setNotificationActionFailed(true);
    }
  };

  const sidebarContent = (onNavigate?: () => void) => (
    <nav className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-3 py-4 pb-6">
      <div className="space-y-6">
        <div className="px-3 pt-1"><p className="text-sm font-bold uppercase tracking-[0.22em] text-[#6b4fd3]">{sidebarRoleLabel}</p></div>
        {navigation.map((group) => (
          <div key={group.title}>
            <p className="mb-2 px-3 text-[11px] font-bold uppercase tracking-[0.22em] text-[#52736a]">{group.title}</p>
            <div className="space-y-1">
              {group.items.map(({ item, href }) => {
                const IconComponent = navigationIcons[item.icon];
                return <Link key={`${item.label}-${item.href}`} href={href} onClick={onNavigate} className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive(pathname, item) ? "bg-[#e9f4ee] font-bold text-[#0f5d4a]" : "text-[#4f6f67] hover:bg-[#f4faf7] hover:text-[#0f5d4a]"}`}><span className="flex w-4 shrink-0 items-center justify-center text-current"><IconComponent /></span><span>{item.label}</span></Link>;
              })}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );

  const closeMenu = () => setOpenMenu(null);

  return (
    <AppFrame
      sidebar={showEnterpriseChrome ? <SidebarFrame desktopContent={sidebarContent()} mobileHeader={<><p className="text-sm font-bold text-[#06201c]">Menu</p><button type="button" onClick={() => setMobileSidebarOpen(false)} className="flex h-9 w-9 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f4faf7]" aria-label="Close sidebar"><svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button></>} mobileContent={sidebarContent(() => setMobileSidebarOpen(false))} mobileOpen={mobileSidebarOpen} onMobileSidebarClose={() => setMobileSidebarOpen(false)} /> : null}
      sidebarVisible={showEnterpriseChrome}
      header={<HeaderFrame headerRef={headerRef} left={<>{showEnterpriseChrome ? <button type="button" onClick={() => setMobileSidebarOpen((current) => !current)} className="flex h-9 w-9 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f1f7f4] lg:hidden" aria-label="Open menu"><svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button> : null}<Brand roleLabel={headerRoleLabel} /></>} right={<>
        {showEnterpriseChrome && notificationsHref ? (
          <div className="relative">
            <button type="button" onClick={() => setOpenMenu((current) => current === "notifications" ? null : "notifications")} className="relative flex h-9 w-9 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f1f7f4]" aria-label="Notifications" title="Notifications" aria-expanded={openMenu === "notifications"}>
              <BellIcon />
              {displayUnreadCount > 0 ? <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#b42318] px-1 text-[10px] font-bold text-white">{displayUnreadCount > 99 ? "99+" : displayUnreadCount}</span> : null}
            </button>
            <div className={`absolute right-0 top-[calc(100%+10px)] w-80 origin-top-right rounded-2xl border border-[#e1ebe6] bg-white shadow-[0_18px_30px_rgba(7,53,45,0.12)] transition duration-150 ${openMenu === "notifications" ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}>
              <div className="flex items-center justify-between border-b border-[#edf3f0] px-4 py-3">
                <span className="text-sm font-bold text-[#06201c]">Notifications</span>
                {displayUnreadCount > 0 ? <button type="button" onClick={() => { void handleMarkAllNotificationsRead(); }} className="text-xs font-bold text-[#1f6a58]">Mark all read</button> : null}
              </div>
              <div className="max-h-96 overflow-y-auto">
                {displayNotifications.length === 0 ? <p className="px-4 py-6 text-sm text-[#52736a]">No new notifications</p> : displayNotifications.slice(0, 8).map((item) => {
                  const reviewSubmission = formatReviewSubmissionNotification(item);
                  const blogWorkflow = formatBlogWorkflowNotification(item);
                  const feedbackDetails = formatEventFeedbackNotificationDetails(item);
                  const groupMessage = formatGroupChatNotificationDetails(item);
                  const serviceBooking = formatServiceBookingNotificationDetails(item);
                  const notificationTitle = groupMessage?.title ?? blogWorkflow?.title ?? reviewSubmission?.title ?? formatReviewModerationNotificationTitle(item) ?? serviceBooking?.title ?? item.title;
                  const notificationBody = groupMessage?.message ?? blogWorkflow?.message ?? reviewSubmission?.message ?? serviceBooking?.message ?? item.body;
                  const { trainingTitle, senderName, learnerName, enrollmentStatus } = formatTrainingNotificationDetails(item);
                  const discussion = formatEventDiscussionNotificationDetails(item);
                  const review = formatReviewNotificationDetails(item);
                  const reason = serviceBooking ? null : notificationReason(item);
                  return (
                    <button key={item.id} type="button" onClick={() => { void handleNotificationClick(item); }} className={`flex w-full gap-3 border-b border-[#edf3f0] px-3 py-2 text-left hover:bg-[#f4faf7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1f6a58] ${item.is_read ? "bg-[#fbfdfc]" : "bg-white"}`}>
                      <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${item.is_read ? "bg-[#d0dbd7]" : "bg-[#1f6a58]"}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold text-[#06201c]">{notificationTitle || "Notification"}</span>
                        <span className="mt-1 block text-xs text-[#52736a]">{notificationBody}</span>
                        {groupMessage ? <span className="mt-1 block truncate text-[11px] font-semibold text-[#1f6a58]">{groupMessage.contextLabel}{groupMessage.groupName ? ` \u00b7 ${groupMessage.groupName}` : ""}</span> : null}
                        {!groupMessage && discussion.eventName ? <span className="mt-1 block truncate text-[11px] font-semibold text-[#1f6a58]">Event: {discussion.eventName}</span> : null}
                        {discussion.isAnnouncement ? <span className="mt-0.5 inline-block rounded bg-[#e8f6ee] px-1.5 py-0.5 text-[10px] font-bold text-[#1f6a58]">📢 Announcement</span> : null}
                        {discussion.isPendingReview ? <span className="mt-0.5 inline-block rounded bg-[#fef3f2] px-1.5 py-0.5 text-[10px] font-bold text-[#b42318]">⏳ Pending Review</span> : null}
                        {feedbackDetails?.attendeeName ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">Attendee: {feedbackDetails.attendeeName}</span> : null}
                        {feedbackDetails?.eventTitle ? <span className="mt-1 block text-[11px] font-semibold text-[#1f6a58]">Event: {feedbackDetails.eventTitle}</span> : null}
                        {feedbackDetails?.comment ? <span className="mt-1 block whitespace-pre-wrap rounded-lg bg-[#f4faf7] p-2 text-xs text-[#31594d]">{feedbackDetails.comment}</span> : null}
                        {!groupMessage && (discussion.senderName ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">From: {discussion.senderName}</span> : senderName ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">From: {senderName}</span> : null)}
                        {learnerName ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">Learner: {learnerName}</span> : null}
                        {enrollmentStatus ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">Enrollment status: {enrollmentStatus.replace(/[_-]+/g, " ")}</span> : null}
                        {review.learnerName ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">Learner: {review.learnerName}</span> : null}
                        {review.rating !== null ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">Rating: {review.rating} ★</span> : null}
                        {review.itemName ? <span className="mt-1 block truncate text-[11px] font-semibold text-[#1f6a58]">{review.itemType ?? "Item"}: {review.itemName}</span> : !groupMessage && trainingTitle ? <span className="mt-1 block truncate text-[11px] font-semibold text-[#1f6a58]">Training: {trainingTitle}</span> : null}
                        {serviceBooking?.serviceName ? <span className="mt-1 block truncate text-[11px] font-semibold text-[#1f6a58]">Service: {serviceBooking.serviceName}</span> : null}
                        {serviceBooking?.status ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">Booking status: {serviceBooking.status}</span> : null}
                        {serviceBooking?.appointment ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">Appointment: {serviceBooking.appointment}</span> : null}
                        {serviceBooking?.deliveryMode ? <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">Delivery: {serviceBooking.deliveryMode}</span> : null}
                        {reason ? <span className="mt-0.5 block text-[11px] text-[#8a5a00]">Reason: {reason}</span> : null}
                        <span className="mt-1 block text-[11px] font-semibold text-[#52736a]">{item.created_at ? formatNotificationTimestamp(item.created_at) : ""}</span>
                      </span>
                    </button>
                  );
                })}
              </div>
              <Link href={notificationsHref} onClick={closeMenu} className="block border-t border-[#edf3f0] px-4 py-3 text-center text-xs font-bold text-[#1f6a58]">View all notifications</Link>
            </div>
          </div>
        ) : null}
        {showEnterpriseChrome && messagesHref ? <Link href={messagesHref} className="flex h-9 w-9 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f1f7f4]" aria-label="Messages" title="Messages"><MessageIcon /></Link> : null}
        {showEnterpriseChrome ? <div className="relative"><button type="button" onClick={() => setOpenMenu((current) => current === "settings" ? null : "settings")} className="flex h-9 w-9 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f1f7f4]" aria-label="Settings" aria-expanded={openMenu === "settings"}><HeaderSettingsIcon /></button><div className={`absolute right-0 top-[calc(100%+10px)] w-64 origin-top-right rounded-2xl border border-[#e1ebe6] bg-white p-2 shadow-[0_18px_30px_rgba(7,53,45,0.12)] transition duration-150 ${openMenu === "settings" ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}><Link href="/admin/settings" onClick={closeMenu} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#06201c] hover:bg-[#f7fbf9]"><span>Account Settings</span><ChevronRightIcon /></Link>{["Platform Preferences", "Billing Settings", "Integrations"].map((label) => <button key={label} type="button" disabled aria-disabled="true" className="flex w-full cursor-not-allowed items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#52736a] opacity-60"><span>{label}</span><ChevronRightIcon /></button>)}</div></div> : null}
        <div className="relative"><button type="button" onClick={() => setOpenMenu((current) => current === "profile" ? null : "profile")} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e8f6ee] font-bold text-[#1f6a58] hover:bg-[#def0e7]" aria-label="Profile" aria-expanded={openMenu === "profile"}>{getInitials(user?.fullName, user?.email)}</button><div className={`absolute right-0 top-[calc(100%+10px)] w-60 origin-top-right rounded-2xl border border-[#e1ebe6] bg-white p-2 shadow-[0_18px_30px_rgba(7,53,45,0.12)] transition duration-150 ${openMenu === "profile" ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}><Link href={profileHref} onClick={closeMenu} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#06201c] hover:bg-[#f7fbf9]"><span>View Profile</span><ChevronRightIcon /></Link>{showEnterpriseChrome ? <Link href="/admin/enterprise" onClick={closeMenu} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#06201c] hover:bg-[#f7fbf9]"><span>My Enterprise</span><ChevronRightIcon /></Link> : null}<button type="button" disabled aria-disabled="true" className="flex w-full cursor-not-allowed items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#52736a] opacity-60"><span>Help Center</span><ChevronRightIcon /></button><button type="button" onClick={() => { closeMenu(); void onLogout(); }} className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#06201c] hover:bg-[#f7fbf9]"><span>Logout</span><ChevronRightIcon /></button></div></div>
      </>} />}
    >
      {notificationActionFailed ? (
        <p
          role="alert"
          className="border-b border-[#f3d5d1] bg-[#fff7f6] px-6 py-3 text-sm font-medium text-[#8f3b2f]"
        >
          Unable to update notification status. Please try again.
        </p>
      ) : null}
      {children}
    </AppFrame>
  );
}
