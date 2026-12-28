"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { HeaderFrame } from "@ihp/ui";
import { formatEventFeedbackNotificationDetails, formatGroupChatNotificationDetails, formatNotificationTimestamp, formatReviewModerationNotificationDetails, formatReviewModerationNotificationTitle, formatReviewNotificationDetails, formatReviewSubmissionNotification, notificationReason } from "@ihp/realtime";

import type { PlatformAdminHeaderProps } from "./types";

type OpenMenu = "notifications" | "settings" | "profile" | null;

type SettingsMenuItem = { key: string; href?: string; disabled?: boolean };

const settingsItems: readonly SettingsMenuItem[] = [
  { key: "settingsMenu.accountSettings", href: "/account-settings" },
  { key: "settingsMenu.buildingPages", href: "/building-pages" },
  { key: "settingsMenu.integrations", href: "/integrations" },
];

function BellIcon() {
  return <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 7h18s-3 0-3-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M13.7 21a2 2 0 0 1-3.4 0" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
}

function MessageIcon() {
  return <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M7 18.5 4 21V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H7Z" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /><path d="M8.5 10h7M8.5 13h4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>;
}

function SettingsIcon() {
  return <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="3.5" stroke="currentColor" strokeWidth="2" /><path d="M19 13.5a7.8 7.8 0 0 0 0-3l2-1.5-2-3.4-2.4 1a8.5 8.5 0 0 0-2.6-1.5L13.7 2h-3.4L10 5.1a8.5 8.5 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.5a7.8 7.8 0 0 0 0 3L3 15l2 3.4 2.4-1a8.5 8.5 0 0 0 2.6 1.5l.3 3.1h3.4l.3-3.1a8.5 8.5 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.5Z" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function ChevronRightIcon() {
  return <svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="none"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function Brand({ homeHref }: { homeHref: string }) {
  return (
    <Link href={homeHref} aria-label="Invigorate Health" className="flex items-center gap-3 transition-opacity hover:opacity-90">
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1f6a58] text-white">
        <svg aria-hidden="true" className="h-6 w-6" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M25 7C15.2 7.9 8.3 13.6 7.6 23.7C15.7 24.2 23.1 18.8 25 7Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M8.5 22.8C12 19.4 15.4 17.5 20 16.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>
      <span className="hidden text-lg font-bold text-[#07352d] sm:block">Invigorate Health</span>
    </Link>
  );
}

export function PlatformAdminHeader({
  homeHref,
  notificationsHref,
  approvalNotifications,
  workflowNotifications,
  messagesHref,
  profileHref,
  profileInitials = "IH",
  profileName = null,
  profileEmail = null,
  onLogout,
  onMenuClick,
}: PlatformAdminHeaderProps) {
  const headerRef = useRef<HTMLElement | null>(null);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const { t } = useTranslation("platform");

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const closeMenu = () => setOpenMenu(null);
  const toggleMenu = (menu: OpenMenu) => setOpenMenu((current) => (current === menu ? null : menu));
  const pendingNotificationCount = approvalNotifications?.eventCount !== null
    && approvalNotifications?.eventCount !== undefined
    && approvalNotifications.trainingCount !== null
    && approvalNotifications.trainingCount !== undefined
    && (!approvalNotifications.tenantApplicationsHref || typeof approvalNotifications.enterpriseRequestCount === "number")
    ? approvalNotifications.eventCount
      + approvalNotifications.trainingCount
      + (approvalNotifications.ebookCount ?? 0)
      + (approvalNotifications.tenantApplicationsHref ? approvalNotifications.enterpriseRequestCount ?? 0 : 0)
      + (approvalNotifications.blogApprovalQueueHref && typeof approvalNotifications.blogCount === "number" ? approvalNotifications.blogCount : 0)
    : null;
  const unreadNotificationCount = workflowNotifications?.unreadCount ?? 0;

  return (
    <HeaderFrame
      headerRef={headerRef}
      left={(
        <>
          <button type="button" onClick={onMenuClick} className="flex h-10 w-10 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f1f7f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] lg:hidden" aria-label="Open menu" aria-haspopup="dialog">
            <svg aria-hidden="true" className="h-5 w-5" viewBox="0 0 24 24" fill="none"><path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
          <Brand homeHref={homeHref} />
        </>
      )}
      right={(
        <>
          <div className="relative">
            <button type="button" onClick={() => toggleMenu("notifications")} className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f1f7f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]" aria-label={unreadNotificationCount > 0 ? `Notifications, ${unreadNotificationCount} unread` : t("header.notifications", { defaultValue: "Notifications" })} aria-expanded={openMenu === "notifications"} aria-haspopup="dialog">
              <BellIcon />
              {unreadNotificationCount > 0 ? (
                <span className="absolute -right-1 -top-1 flex min-h-4 min-w-4 items-center justify-center rounded-full bg-[#b42318] px-1 text-[10px] font-bold text-white">
                  {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
                </span>
              ) : null}
            </button>
            <div role="dialog" aria-label={t("header.notifications", { defaultValue: "Notifications" })} className={`absolute right-0 top-12 z-50 max-h-[70vh] w-[min(360px,calc(100vw-24px))] origin-top-right overflow-y-auto rounded-2xl border border-[#e1ebe6] bg-white p-3 shadow-[0_18px_30px_rgba(7,53,45,0.12)] transition duration-150 ${openMenu === "notifications" ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}>
              {approvalNotifications || workflowNotifications ? (
                <>
                  {approvalNotifications ? (
                    <>
                      <div className="flex items-center justify-between border-b border-[#edf3f0] px-2 pb-3">
                        <p className="text-sm font-bold text-[#06201c]">{t("approvalNotifications.title", { defaultValue: "Pending approvals" })}</p>
                        {pendingNotificationCount !== null ? (
                          <span className="text-xs font-semibold text-[#1f6a58]">
                            {t("approvalNotifications.pendingCount", { count: pendingNotificationCount, defaultValue: "{{count}} pending" })}
                          </span>
                        ) : null}
                      </div>
                      <div className="mt-1 space-y-1">
                        <Link href={`${approvalNotifications.approvalQueueHref}?type=events`} onClick={closeMenu} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-[#1f6a58] transition hover:bg-[#eef7f2]">
                          <span>{t("approvalNotifications.events", { defaultValue: "Events" })}</span>
                          <span className="font-semibold">{approvalNotifications.eventCount === null
                            ? t("approvalNotifications.countUnavailable", { defaultValue: "Unavailable" })
                            : t("approvalNotifications.pendingCount", { count: approvalNotifications.eventCount, defaultValue: "{{count}} pending" })}</span>
                        </Link>
                        <Link href={`${approvalNotifications.approvalQueueHref}?type=trainings`} onClick={closeMenu} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-[#1f6a58] transition hover:bg-[#eef7f2]">
                          <span>{t("approvalNotifications.trainings", { defaultValue: "Trainings" })}</span>
                          <span className="font-semibold">{approvalNotifications.trainingCount === null
                            ? t("approvalNotifications.countUnavailable", { defaultValue: "Unavailable" })
                            : t("approvalNotifications.pendingCount", { count: approvalNotifications.trainingCount, defaultValue: "{{count}} pending" })}</span>
                        </Link>
                        <Link href={`${approvalNotifications.approvalQueueHref}?type=ebooks`} onClick={closeMenu} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-[#1f6a58] transition hover:bg-[#eef7f2]">
                          <span>{t("approvalNotifications.ebooks", { defaultValue: "eBooks" })}</span>
                          <span className="font-semibold">{approvalNotifications.ebookCount === null || approvalNotifications.ebookCount === undefined
                            ? t("approvalNotifications.countUnavailable", { defaultValue: "Unavailable" })
                            : t("approvalNotifications.pendingCount", { count: approvalNotifications.ebookCount, defaultValue: "{{count}} pending" })}</span>
                        </Link>
                        {approvalNotifications.blogApprovalQueueHref ? (
                          <Link href={approvalNotifications.blogApprovalQueueHref} onClick={closeMenu} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-[#1f6a58] transition hover:bg-[#eef7f2]">
                            <span>{t("approvalNotifications.blogsAndNews", { defaultValue: "Blogs & News" })}</span>
                            <span className="font-semibold">{approvalNotifications.blogCount === null || approvalNotifications.blogCount === undefined
                              ? t("approvalNotifications.countUnavailable", { defaultValue: "Unavailable" })
                              : t("approvalNotifications.pendingCount", { count: approvalNotifications.blogCount, defaultValue: "{{count}} pending" })}</span>
                          </Link>
                        ) : null}
                        {approvalNotifications.tenantApplicationsHref ? (
                          <Link href={approvalNotifications.tenantApplicationsHref} onClick={closeMenu} className="flex items-center justify-between rounded-xl px-3 py-2 text-sm text-[#1f6a58] transition hover:bg-[#eef7f2]">
                            <span>{t("approvalNotifications.enterpriseRequests", { defaultValue: "Enterprise requests" })}</span>
                            <span className="font-semibold">{approvalNotifications.enterpriseRequestCount === null || approvalNotifications.enterpriseRequestCount === undefined
                              ? t("approvalNotifications.countUnavailable", { defaultValue: "Unavailable" })
                              : t("approvalNotifications.pendingCount", { count: approvalNotifications.enterpriseRequestCount, defaultValue: "{{count}} pending" })}</span>
                          </Link>
                        ) : null}
                      </div>
                      {pendingNotificationCount === 0 && (!workflowNotifications || workflowNotifications.items.length === 0) ? (
                        <p className="px-3 py-2 text-xs text-[#52736a]">{t("approvalNotifications.noPending", { defaultValue: "No pending approvals or Enterprise requests." })}</p>
                      ) : null}
                    </>
                  ) : null}
                      {workflowNotifications ? (
                    <div className={approvalNotifications ? "mt-2 border-t border-[#edf3f0] pt-2" : ""}>
                      {!approvalNotifications || workflowNotifications.items.length > 0 ? (
                        <div className="flex items-center justify-between px-2 pb-2">
                          <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#52736a]">Notifications</p>
                          <span className="text-xs font-semibold text-[#1f6a58]">{workflowNotifications.unreadCountError ? "Unread count unavailable" : `${workflowNotifications.unreadCount} unread`}</span>
                        </div>
                      ) : null}
                      {workflowNotifications.error ? <p role="alert" className="rounded-lg bg-[#fff8f7] px-2 py-2 text-xs text-[#8f3b2f]">{workflowNotifications.error}</p> : null}
                      {workflowNotifications.items.length > 0 ? (
                        <div className="mt-1 space-y-1">{workflowNotifications.items.slice(0, 5).map((item) => {
                          const review = formatReviewNotificationDetails({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata ?? {} });
                          const moderation = formatReviewModerationNotificationDetails({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata ?? {}, title: item.title, body: item.message });
                          const reviewSubmission = formatReviewSubmissionNotification({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata ?? {}, title: item.title, body: item.message });
                          const feedback = formatEventFeedbackNotificationDetails({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata ?? {}, title: item.title, body: item.message });
                          const groupMessage = formatGroupChatNotificationDetails({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata ?? {}, title: item.title, body: item.message });
                          const reason = notificationReason({ data: item.metadata ?? {}, body: item.message });
                          const title = formatReviewModerationNotificationTitle({ notification_type: item.notification_type, category: item.category, metadata: item.metadata, data: item.metadata ?? {}, title: item.title, body: item.message }) ?? item.title;
                          return <Link key={item.id} href={item.target ?? notificationsHref} onClick={() => { workflowNotifications.onRead(item.id); closeMenu(); }} className={`block rounded-xl px-3 py-2 text-sm hover:bg-[#eef7f2] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58] ${item.is_read ? "" : "bg-[#f7fbf9]"}`}><span className="block font-semibold">{groupMessage?.title ?? reviewSubmission?.title ?? title}</span><span className={reviewSubmission ? "block whitespace-normal break-words text-xs leading-5 text-[#52736a]" : "block truncate text-xs text-[#52736a]"}>{groupMessage?.message ?? reviewSubmission?.message ?? item.message}</span>{groupMessage ? <span className="mt-1 block truncate text-xs font-semibold text-[#1f6a58]">{groupMessage.contextLabel}{groupMessage.groupName ? ` \u00b7 ${groupMessage.groupName}` : ""}</span> : null}{feedback?.attendeeName ? <span className="mt-1 block text-xs font-semibold text-[#52736a]">Attendee: {feedback.attendeeName}</span> : null}{feedback?.eventTitle ? <span className="block text-xs font-semibold text-[#1f6a58]">Event: {feedback.eventTitle}</span> : null}{feedback?.comment ? <span className="mt-1 block whitespace-pre-wrap rounded-lg bg-[#f4faf7] p-2 text-xs text-[#31594d]">{feedback.comment}</span> : null}{moderation.actorName ? <span className="mt-1 block text-xs font-semibold text-[#52736a]">By: {moderation.actorName}{moderation.actorRole ? ` (${moderation.actorRole})` : ""}</span> : null}{moderation.action ? <span className="block text-xs font-semibold capitalize text-[#52736a]">Action: {moderation.action.replace(/[_-]+/g, " ")}</span> : null}{moderation.itemName ? <span className="block truncate text-xs font-semibold text-[#1f6a58]">{moderation.itemType ?? "Item"}: {moderation.itemName}</span> : null}{reason ? <span className="block text-xs text-[#8a5a00]">Reason: {reason}</span> : null}{review.learnerName ? <span className="mt-1 block text-xs font-semibold text-[#52736a]">Reviewer: {review.learnerName}</span> : null}{review.rating !== null ? <span className="mt-1 block text-xs font-semibold text-[#52736a]">Rating: {review.rating} {"\u2605"}</span> : null}{review.itemName ? <span className="mt-1 block truncate text-xs font-semibold text-[#1f6a58]">{review.itemType ?? "Item"}: {review.itemName}</span> : null}{item.created_at ? <time className="mt-1 block text-xs text-[#52736a]">{formatNotificationTimestamp(item.created_at)}</time> : null}</Link>;
                        })}</div>
                      ) : null}
                      <div className="mt-1 flex items-center justify-between pt-1"><button type="button" onClick={workflowNotifications.onMarkAllRead} className="min-h-11 px-3 text-xs font-semibold text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">Mark all read</button><Link href={notificationsHref} onClick={closeMenu} className="flex min-h-11 items-center px-3 text-xs font-semibold text-[#1f6a58] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">View all</Link></div>
                    </div>
                  ) : null}
                </>
              ) : (
                <>
                  <div className="border-b border-[#edf3f0] px-2 pb-3">
                    <p className="text-sm font-bold text-[#06201c]">{t("header.notifications", { defaultValue: "Notifications" })}</p>
                  </div>
                  <Link href={notificationsHref} onClick={closeMenu} className="mt-1 flex items-center justify-between rounded-xl bg-[#f7fbf9] px-3 py-2 text-sm font-semibold text-[#1f6a58] transition hover:bg-[#eef7f2]">
                    <span>{t("header.viewAllNotifications", { defaultValue: "View all notifications" })}</span>
                    <ChevronRightIcon />
                  </Link>
                </>
              )}
            </div>
          </div>

          {messagesHref ? (
            <Link href={messagesHref} className="relative flex h-10 w-10 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f1f7f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]" aria-label="Messages" title="Messages">
              <MessageIcon />
            </Link>
          ) : null}

          <div className="relative">
            <button type="button" onClick={() => toggleMenu("settings")} className="flex h-10 w-10 items-center justify-center rounded-full text-[#52736a] hover:bg-[#f1f7f4] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]" aria-label="Settings" aria-expanded={openMenu === "settings"} aria-haspopup="menu">
              <SettingsIcon />
            </button>
            <div role="menu" aria-label="Settings" className={`absolute right-0 top-12 z-50 w-64 origin-top-right rounded-2xl border border-[#e1ebe6] bg-white p-2 shadow-[0_18px_30px_rgba(7,53,45,0.12)] transition duration-150 ${openMenu === "settings" ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}>
              {settingsItems.map((item) => (
                item.href && !item.disabled ? (
                  <Link key={item.key} href={item.href} onClick={closeMenu} role="menuitem" className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#06201c] hover:bg-[#f7fbf9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">
                    <span>{t(item.key)}</span>
                    <ChevronRightIcon />
                  </Link>
                ) : (
                  <button key={item.key} type="button" disabled={item.disabled} role="menuitem" aria-disabled={item.disabled || undefined} onClick={closeMenu} className={`flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium ${item.disabled ? "cursor-not-allowed text-[#9eb0a9] opacity-80" : "text-[#06201c] hover:bg-[#f7fbf9]"}`}>
                    <span>{t(item.key)}</span>
                    <ChevronRightIcon />
                  </button>
                )
              ))}
            </div>
          </div>

          <div className="relative">
            <button type="button" onClick={() => toggleMenu("profile")} className="flex h-10 w-10 items-center justify-center rounded-full bg-[#e8f6ee] font-bold text-[#1f6a58] hover:bg-[#def0e7] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]" aria-label="Profile" aria-expanded={openMenu === "profile"} aria-haspopup="menu">
              {profileInitials}
            </button>
            <div role="menu" aria-label="Profile" className={`absolute right-0 top-12 z-50 w-60 origin-top-right rounded-2xl border border-[#e1ebe6] bg-white p-2 shadow-[0_18px_30px_rgba(7,53,45,0.12)] transition duration-150 ${openMenu === "profile" ? "pointer-events-auto scale-100 opacity-100" : "pointer-events-none scale-95 opacity-0"}`}>
              {profileName || profileEmail ? <div className="border-b border-[#edf3f0] px-3 pb-2 pt-1"><p className="truncate text-sm font-bold text-[#06201c]">{profileName || "Profile"}</p>{profileEmail ? <p className="truncate text-xs text-[#52736a]">{profileEmail}</p> : null}</div> : null}
              {profileHref ? (
                <Link href={profileHref} onClick={closeMenu} role="menuitem" className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#06201c] hover:bg-[#f7fbf9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">
                  <span>View Profile</span>
                  <ChevronRightIcon />
                </Link>
              ) : null}
              <button type="button" role="menuitem" onClick={() => { closeMenu(); void onLogout?.(); }} className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-[#06201c] hover:bg-[#f7fbf9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1f6a58]">
                <span>Logout</span>
                <ChevronRightIcon />
              </button>
            </div>
          </div>
        </>
      )}
    />
  );
}
