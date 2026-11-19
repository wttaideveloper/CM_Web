"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { usePathname } from "next/navigation";

import { realtimeDebug, type ChatSocket } from "@ihp/chat-runtime";

import {
  getCachedNotificationState,
  getInitialNotificationsPromise,
  getNotificationsHydrated,
  setCachedNotificationState,
  setInitialNotificationsPromise,
  setNotificationsHydrated,
} from "./notification-state";
import type {
  NotificationHistoryResponse,
  NotificationItem,
  NotificationStateSnapshot,
  NotificationUnreadCounts,
  RealtimeContextValue,
  RealtimeNotification,
  RealtimeRuntimeAdapter,
  RealtimeStatus,
} from "./types";
import { RealtimeContext } from "./useRealtime";

function toNotificationRecord(candidate: NotificationItem | RealtimeNotification): RealtimeNotification {
  return {
    id: candidate.id,
    notification_type: candidate.notification_type,
    category: candidate.category,
    metadata: candidate.metadata,
    title: candidate.title,
    body: candidate.body,
    data: candidate.data,
    is_read: candidate.is_read,
    created_at: candidate.created_at ?? null,
    received_at: "received_at" in candidate ? candidate.received_at : null,
    raw: "raw" in candidate ? candidate.raw : candidate,
    source: "source" in candidate ? candidate.source : "history",
  };
}

function readString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : null;
}

function readRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function readBoolean(value: unknown): boolean {
  return typeof value === "boolean" ? value : false;
}

function readNotificationId(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null;
  }

  const notificationRecord =
    isRecord(payload.notification) && !Array.isArray(payload.notification)
      ? payload.notification
      : null;

  return (
    readString(payload.id) ??
    readString(payload.notification_id) ??
    (notificationRecord ? readString(notificationRecord.id) ?? readString(notificationRecord.notification_id) : null)
  );
}

function readConversationId(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null;
  }

  return readString(payload.conversation_id) ?? readString(payload.conversationId) ?? null;
}

function readNotificationData(payload: unknown): Record<string, unknown> {
  if (!isRecord(payload)) {
    return {};
  }

  const notificationRecord = isRecord(payload.notification) ? payload.notification : {};
  return {
    ...(isRecord(notificationRecord.metadata) ? notificationRecord.metadata : {}),
    ...(isRecord(payload.metadata) ? payload.metadata : {}),
    ...(isRecord(notificationRecord.data) ? notificationRecord.data : {}),
    ...(isRecord(payload.data) ? payload.data : {}),
  };
}

function readNotificationConversationId(payload: unknown): string | null {
  if (!isRecord(payload)) {
    return null;
  }

  const data = readNotificationData(payload);
  const notificationRecord =
    isRecord(payload.notification) && !Array.isArray(payload.notification)
      ? payload.notification
      : null;
  const notificationData =
    notificationRecord && isRecord(notificationRecord.data)
      ? (notificationRecord.data as Record<string, unknown>)
      : {};

  return (
    readString(data.conversation_id) ??
    readString(data.conversationId) ??
    readString(notificationData.conversation_id) ??
    readString(notificationData.conversationId) ??
    readString(notificationRecord?.conversation_id) ??
    readString(notificationRecord?.conversationId) ??
    readString(payload.conversation_id) ??
    readString(payload.conversationId) ??
    null
  );
}

function notificationSortValue(notification: RealtimeNotification): number {
  const createdAtValue = notification.created_at ? Date.parse(notification.created_at) : Number.NaN;
  if (!Number.isNaN(createdAtValue)) {
    return createdAtValue;
  }

  const receivedAtValue = notification.received_at ? Date.parse(notification.received_at) : Number.NaN;
  if (!Number.isNaN(receivedAtValue)) {
    return receivedAtValue;
  }

  return 0;
}

function sortNotifications(notifications: RealtimeNotification[]): RealtimeNotification[] {
  return [...notifications].sort((left, right) => notificationSortValue(right) - notificationSortValue(left));
}

function notificationCompletenessScore(notification: RealtimeNotification): number {
  let score = 0;

  if (notification.title.trim().length > 0) score += 1;
  if (notification.body.trim().length > 0) score += 1;
  if (notification.notification_type.trim().length > 0) score += 1;
  if (Object.keys(notification.data).length > 0) score += 1;
  if (notification.created_at) score += 1;
  if (notification.received_at) score += 1;
  if (notification.raw && typeof notification.raw === "object") score += 1;

  return score;
}

function mergeNotificationRecords(
  current: RealtimeNotification[],
  incomingRecords: RealtimeNotification[],
): RealtimeNotification[] {
  const next = [...current];

  incomingRecords.forEach((incoming) => {
    const existingIndex = next.findIndex((item) => item.id === incoming.id);

    if (existingIndex === -1) {
      next.unshift(incoming);
      return;
    }

    const existing = next[existingIndex];
    const shouldReplace =
      notificationCompletenessScore(incoming) > notificationCompletenessScore(existing) ||
      notificationSortValue(incoming) > notificationSortValue(existing);

    if (!shouldReplace) {
      return;
    }

    next[existingIndex] = {
      ...existing,
      ...incoming,
      data: {
        ...existing.data,
        ...incoming.data,
      },
      raw: incoming.raw ?? existing.raw,
      source: incoming.source,
    };
  });

  return sortNotifications(next);
}

function mergeHistoryResponse(
  current: NotificationStateSnapshot,
  historyResponse: NotificationHistoryResponse,
  replaceExisting = false,
): NotificationStateSnapshot {
  const incoming = historyResponse.items.map((item) => toNotificationRecord(item));
  const nextNotifications = replaceExisting
    ? mergeNotificationRecords([], incoming)
    : mergeNotificationRecords(current.notifications, incoming);

  return {
    ...current,
    notifications: nextNotifications,
    notificationPagination: historyResponse.pagination,
    notificationError: null,
  };
}

function applyCountsSnapshot(
  current: NotificationStateSnapshot,
  counts: NotificationUnreadCounts,
): NotificationStateSnapshot {
  return {
    ...current,
    unreadNotificationCount: Math.max(0, counts.unread_notifications),
    unreadMessageCount: Math.max(0, counts.unread_messages),
    totalUnreadCount: Math.max(0, counts.total_unread),
    notificationError: null,
  };
}

function deriveTotalUnreadCount(unreadNotificationCount: number, unreadMessageCount: number) {
  return Math.max(0, unreadNotificationCount) + Math.max(0, unreadMessageCount);
}

function updateLoadedNotificationReadState(
  current: NotificationStateSnapshot,
  predicate: (notification: RealtimeNotification) => boolean,
): NotificationStateSnapshot {
  const nextNotifications = current.notifications.map((notification) =>
    predicate(notification) ? { ...notification, is_read: true } : notification,
  );
  const unreadNotificationCount = nextNotifications.filter((item) => !item.is_read).length;

  return {
    ...current,
    notifications: nextNotifications,
    unreadNotificationCount,
    totalUnreadCount: deriveTotalUnreadCount(unreadNotificationCount, current.unreadMessageCount),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function RealtimeProvider({
  adapter,
  children,
  enabled = true,
}: {
  adapter: RealtimeRuntimeAdapter;
  children: ReactNode;
  enabled?: boolean;
}) {
  const pathname = usePathname();
  const shouldConnect = enabled && adapter.shouldConnect(pathname);

  useEffect(() => {
    realtimeDebug("provider", "shouldConnect", { value: shouldConnect });
  }, [shouldConnect]);
  const socketRef = useRef<ChatSocket | null>(null);
  const socketTokenRef = useRef<string | null>(null);
  const [socket, setSocket] = useState<ChatSocket | null>(null);
  const [status, setStatus] = useState<RealtimeStatus>("disconnected");
  const [notificationState, setNotificationState] = useState<NotificationStateSnapshot>(
    getCachedNotificationState,
  );
  const [runtimeToken, setRuntimeToken] = useState<string | null>(null);
  const [latestNotification, setLatestNotification] = useState<RealtimeNotification | null>(null);
  const [latestConversationUpdate, setLatestConversationUpdate] = useState<unknown | null>(null);
  const notificationReconcileTimerRef = useRef<number | null>(null);
  const notificationReconcileInFlightRef = useRef(false);
  const notificationReconcileQueuedRef = useRef(false);
  const conversationNotificationReadGuardsRef = useRef<Set<string>>(new Set());
  const activeConversationIdRef = useRef<string | null>(null);
  const presenceOnlinePublishedRef = useRef(false);
  const setActiveConversationId = useCallback((conversationId: string | null) => {
    activeConversationIdRef.current = conversationId;
  }, []);
  useEffect(() => {
    if (adapter.notificationsOnly || !shouldConnect || !runtimeToken) {
      presenceOnlinePublishedRef.current = false;
      return;
    }

    if (presenceOnlinePublishedRef.current) {
      return;
    }

    presenceOnlinePublishedRef.current = true;
    if (process.env.NODE_ENV !== "production") {
      console.log("[Web presence] publish", {
        status: "online",
        reason: "session-established",
      });
    }
    void adapter.updatePresenceStatus("online").catch(() => {
      presenceOnlinePublishedRef.current = false;
    });
  }, [adapter, runtimeToken, shouldConnect]);

  useEffect(() => {
    if (!shouldConnect) {
      setRuntimeToken(null);
      return;
    }

    let active = true;

    const syncRuntimeToken = async () => {
      try {
        const token = await adapter.getToken();

        if (!active) {
          return;
        }

        setRuntimeToken((current) => (current === token ? current : token));
      } catch {
        if (!active) {
          return;
        }

        adapter.clearToken();
        setRuntimeToken(null);
      }
    };

    const initialSyncTimeoutId = window.setTimeout(() => {
      void syncRuntimeToken();
    }, 0);

    const intervalId = window.setInterval(() => {
      void syncRuntimeToken();
    }, 60000);

    return () => {
      active = false;
      window.clearTimeout(initialSyncTimeoutId);
      window.clearInterval(intervalId);
    };
  }, [adapter, shouldConnect]);

  useEffect(() => {
    setCachedNotificationState(notificationState);
  }, [notificationState]);

  const commitNotificationState = useCallback(
    (
      updater: NotificationStateSnapshot | ((current: NotificationStateSnapshot) => NotificationStateSnapshot),
    ) => {
      setNotificationState((current) => {
        const next = typeof updater === "function" ? updater(current) : updater;
        setCachedNotificationState(next);
        return next;
      });
    },
    [],
  );

  const clearNotificationReconcileTimer = useCallback(() => {
    if (notificationReconcileTimerRef.current !== null) {
      window.clearTimeout(notificationReconcileTimerRef.current);
      notificationReconcileTimerRef.current = null;
    }
  }, []);

  const refreshUnreadCounts = useCallback(async () => {
    try {
      const counts = await adapter.notificationClient.getUnreadCounts();
      commitNotificationState((current) => applyCountsSnapshot(current, counts));
    } catch (error) {
      commitNotificationState((current) => ({
        ...current,
        notificationError: error instanceof Error ? error.message : "Failed to refresh unread counts.",
      }));
      throw error;
    }
  }, [adapter.notificationClient, commitNotificationState]);

  const refreshNotifications = useCallback(async () => {
    try {
      const history = await adapter.notificationClient.getNotificationHistory(1, 20);
      commitNotificationState((current) => mergeHistoryResponse(current, history, true));
    } catch (error) {
      commitNotificationState((current) => ({
        ...current,
        notificationError: error instanceof Error ? error.message : "Failed to refresh notifications.",
      }));
      throw error;
    }
  }, [adapter.notificationClient, commitNotificationState]);

  const markConversationNotificationsAsRead = useCallback(
    async (conversationId: string) => {
      if (conversationNotificationReadGuardsRef.current.has(conversationId)) {
        return;
      }

      try {
        await adapter.notificationClient.markConversationNotificationsRead(conversationId);
        conversationNotificationReadGuardsRef.current.add(conversationId);
        commitNotificationState((current) => {
          const nextNotifications = current.notifications.map((notification) =>
            readConversationId(notification.data) === conversationId
              ? { ...notification, is_read: true }
              : notification,
          );
          const unreadNotificationCount = nextNotifications.filter((item) => !item.is_read).length;

          return {
            ...current,
            notifications: nextNotifications,
            unreadNotificationCount,
            totalUnreadCount: deriveTotalUnreadCount(unreadNotificationCount, current.unreadMessageCount),
            notificationError: null,
          };
        });
        await refreshUnreadCounts();
      } catch (error) {
        commitNotificationState((current) => ({
          ...current,
          notificationError:
            error instanceof Error ? error.message : "Failed to clear conversation notifications.",
        }));
        throw error;
      }
    },
    [adapter.notificationClient, commitNotificationState, refreshUnreadCounts],
  );

  const queueNotificationReconciliation = useCallback(
    (reason: string) => {
      if (!shouldConnect) {
        return;
      }

      clearNotificationReconcileTimer();
      notificationReconcileTimerRef.current = window.setTimeout(() => {
        notificationReconcileTimerRef.current = null;

        if (notificationReconcileInFlightRef.current) {
          notificationReconcileQueuedRef.current = true;
          return;
        }

        notificationReconcileInFlightRef.current = true;

        void (async () => {
          try {
            const [counts, history] = await Promise.all([
              adapter.notificationClient.getUnreadCounts(),
              adapter.notificationClient.getNotificationHistory(1, 20),
            ]);
            commitNotificationState((current) => mergeHistoryResponse(applyCountsSnapshot(current, counts), history, false));
          } catch (error) {
            commitNotificationState((current) => ({
              ...current,
              notificationError:
                error instanceof Error ? error.message : "Failed to reconcile notifications.",
            }));
          } finally {
            notificationReconcileInFlightRef.current = false;

            if (notificationReconcileQueuedRef.current) {
              notificationReconcileQueuedRef.current = false;
              queueNotificationReconciliation("queued");
            }
          }
        })();
      }, 250);
    },
    [adapter.notificationClient, clearNotificationReconcileTimer, commitNotificationState, shouldConnect],
  );

  const handleNotification = useCallback(
    (payload: unknown) => {
      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] receive notification");
      }

      const notificationId = readNotificationId(payload);
      if (!notificationId) {
        queueNotificationReconciliation("notification without id");
        return;
      }

      const notificationRecord =
        isRecord(payload) && isRecord(payload.notification) && !Array.isArray(payload.notification)
          ? payload.notification
          : null;
      const title =
        isRecord(payload) && typeof payload.title === "string"
          ? payload.title
          : notificationRecord && typeof notificationRecord.title === "string"
            ? notificationRecord.title
            : "";
      const category =
        isRecord(payload) && typeof payload.category === "string"
          ? payload.category
          : notificationRecord && typeof notificationRecord.category === "string"
            ? notificationRecord.category
            : undefined;
      const metadata =
        isRecord(payload) && isRecord(payload.metadata)
          ? payload.metadata
          : notificationRecord && isRecord(notificationRecord.metadata)
            ? notificationRecord.metadata
            : undefined;
      const eventName =
        (typeof category === "string" && category.trim()) ||
        (metadata && typeof metadata.category === "string" && metadata.category.trim()) ||
        "training";
      const body =
        isRecord(payload) && typeof payload.message === "string"
          ? payload.message
          : isRecord(payload) && typeof payload.body === "string"
            ? payload.body
            : notificationRecord && typeof notificationRecord.message === "string"
              ? notificationRecord.message
              : notificationRecord && typeof notificationRecord.body === "string"
                ? notificationRecord.body
                : "";
      const createdAt =
        isRecord(payload) && typeof payload.created_at === "string"
          ? payload.created_at
          : notificationRecord && typeof notificationRecord.created_at === "string"
            ? notificationRecord.created_at
            : null;
      const receivedAt = new Date().toISOString();
      const data = readNotificationData(payload);
      const conversationId = readNotificationConversationId(payload);
      const activeConversationId = activeConversationIdRef.current;
      const isActiveConversation = activeConversationId !== null && conversationId === activeConversationId;
      const incoming: RealtimeNotification = {
        id: notificationId,
        notification_type: eventName,
        category: category ?? (metadata && typeof metadata.category === "string" ? metadata.category : undefined),
        metadata,
        title,
        body,
        data,
        is_read:
          isActiveConversation ||
          (isRecord(payload) && typeof payload.is_read === "boolean" ? payload.is_read : false),
        created_at: createdAt,
        received_at: receivedAt,
        raw: payload,
        source: "socket",
      };
      setLatestNotification(incoming);

      if (conversationId) {
        conversationNotificationReadGuardsRef.current.delete(conversationId);
      }

      commitNotificationState((current) => ({
        ...current,
        notifications: mergeNotificationRecords(current.notifications, [incoming]),
      }));

      if (isActiveConversation) {
        void markConversationNotificationsAsRead(conversationId).catch(() => undefined);
        return;
      }

      queueNotificationReconciliation("socket notification");
    },
    [commitNotificationState, markConversationNotificationsAsRead, queueNotificationReconciliation],
  );

  const handleConversationUpdated = useCallback(
    (payload: unknown) => {
      setLatestConversationUpdate(payload);
      queueNotificationReconciliation("conversation_updated");
    },
    [queueNotificationReconciliation],
  );

  const loadMoreNotifications = useCallback(async () => {
    const currentPagination = notificationState.notificationPagination;

    if (
      notificationState.isLoadingNotifications ||
      !currentPagination ||
      currentPagination.page >= currentPagination.total_pages
    ) {
      return;
    }

    const nextPage = currentPagination.page + 1;

    try {
      commitNotificationState((current) => ({
        ...current,
        isLoadingNotifications: true,
        notificationError: null,
      }));

      const history = await adapter.notificationClient.getNotificationHistory(nextPage, currentPagination.page_size);
      commitNotificationState((current) => ({
        ...mergeHistoryResponse(current, history, false),
        isLoadingNotifications: false,
      }));
    } catch (error) {
      commitNotificationState((current) => ({
        ...current,
        isLoadingNotifications: false,
        notificationError: error instanceof Error ? error.message : "Failed to load more notifications.",
      }));
    }
  }, [
    adapter.notificationClient,
    commitNotificationState,
    notificationState.isLoadingNotifications,
    notificationState.notificationPagination,
  ]);

  const markNotificationAsRead = useCallback(
    async (notificationId: string) => {
      try {
        const response = await adapter.notificationClient.markNotificationRead(notificationId);
        const responseRecord = isRecord(response) ? response : null;
        const nextItem: RealtimeNotification = {
          id: notificationId,
          notification_type:
            responseRecord && typeof responseRecord.notification_type === "string"
              ? responseRecord.notification_type
              : "unknown",
          title: responseRecord && typeof responseRecord.title === "string" ? responseRecord.title : "",
          body: responseRecord && typeof responseRecord.body === "string" ? responseRecord.body : "",
          data: responseRecord && isRecord(responseRecord.data) ? readRecord(responseRecord.data) : {},
          is_read: true,
          created_at:
            responseRecord && typeof responseRecord.created_at === "string"
              ? responseRecord.created_at
              : null,
          received_at: new Date().toISOString(),
          raw: response ?? null,
          source: "socket",
        };

        commitNotificationState((current) => {
          const nextNotifications = current.notifications.map((notification) =>
            notification.id === notificationId ? { ...notification, is_read: true } : notification,
          );
          const unreadNotificationCount = nextNotifications.filter((item) => !item.is_read).length;
          return {
            ...current,
            notifications: mergeNotificationRecords(nextNotifications, [nextItem]),
            unreadNotificationCount,
            totalUnreadCount: deriveTotalUnreadCount(unreadNotificationCount, current.unreadMessageCount),
            notificationError: null,
          };
        });
      } catch (error) {
        commitNotificationState((current) => ({
          ...current,
          notificationError: error instanceof Error ? error.message : "Failed to mark notification read.",
        }));
        throw error;
      }
    },
    [adapter.notificationClient, commitNotificationState],
  );

  const markAllNotificationsAsRead = useCallback(async () => {
    try {
      await adapter.notificationClient.markAllNotificationsRead();
      commitNotificationState((current) => {
        const nextNotifications = current.notifications.map((notification) => ({
          ...notification,
          is_read: true,
        }));

        return {
          ...current,
          notifications: nextNotifications,
          unreadNotificationCount: 0,
          totalUnreadCount: current.unreadMessageCount,
          notificationError: null,
        };
      });
    } catch (error) {
      commitNotificationState((current) => ({
        ...current,
        notificationError: error instanceof Error ? error.message : "Failed to mark all notifications read.",
      }));
      throw error;
    }
  }, [adapter.notificationClient, commitNotificationState]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    let active = true;

    if (getNotificationsHydrated()) {
      setNotificationState(getCachedNotificationState());
      return () => {
        active = false;
      };
    }

    const existingInitialNotificationsPromise = getInitialNotificationsPromise();

    if (existingInitialNotificationsPromise) {
      void existingInitialNotificationsPromise.then(() => {
        if (active) {
          setNotificationState(getCachedNotificationState());
        }
      });

      return () => {
        active = false;
      };
    }

    setCachedNotificationState({
      ...getCachedNotificationState(),
      isLoadingNotifications: true,
      notificationError: null,
    });
    setNotificationState(getCachedNotificationState());

    const nextInitialNotificationsPromise = (async () => {
      try {
        const [counts, history] = await Promise.all([
          adapter.notificationClient.getUnreadCounts(),
          adapter.notificationClient.getNotificationHistory(1, 20),
        ]);
        setCachedNotificationState(mergeHistoryResponse(
          applyCountsSnapshot(
            {
              ...getCachedNotificationState(),
              isLoadingNotifications: true,
              notificationError: null,
            },
            counts,
          ),
          history,
          true,
        ));
        setCachedNotificationState({
          ...getCachedNotificationState(),
          isLoadingNotifications: false,
        });
      } catch (error) {
        setCachedNotificationState({
          ...getCachedNotificationState(),
          isLoadingNotifications: false,
          notificationError:
            error instanceof Error ? error.message : "Failed to load notifications.",
        });
      } finally {
        setNotificationsHydrated(true);
        setInitialNotificationsPromise(null);
      }
    })();
    setInitialNotificationsPromise(nextInitialNotificationsPromise);

    void nextInitialNotificationsPromise.then(() => {
      if (active) {
        setNotificationState(getCachedNotificationState());
      }
    });

    return () => {
      active = false;
    };
  }, [adapter.notificationClient, shouldConnect, enabled]);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void Promise.all([refreshUnreadCounts(), refreshNotifications()]).catch(() => undefined);
      }
    }, 30_000);
    const refresh = () => {
      if (document.visibilityState === "visible") {
        void Promise.all([refreshUnreadCounts(), refreshNotifications()]).catch(() => undefined);
      }
    };

    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refreshNotifications, refreshUnreadCounts, enabled]);

  useEffect(() => {
    if (!shouldConnect || !runtimeToken) {
      const existingSocket = socketRef.current;

      if (existingSocket) {
        existingSocket.removeAllListeners();
        existingSocket.disconnect();
        socketRef.current = null;
        setSocket(null);
      }

      socketTokenRef.current = null;
      setStatus("disconnected");
      return;
    }

    let active = true;
    const existingSocket = socketRef.current;
    const shouldRecreateSocket = !existingSocket || socketTokenRef.current !== runtimeToken;
    let nextSocket = existingSocket;

    if (shouldRecreateSocket) {
      if (existingSocket) {
        existingSocket.removeAllListeners();
        existingSocket.disconnect();
      }

      try {
        nextSocket = adapter.createSocket(runtimeToken ?? undefined);
      } catch (error) {
        // createSocket throws only when realtime is not configured for this deployment
        // (no NEXT_PUBLIC_CHAT_SOCKET_URL). Stay disconnected instead of crashing the page.
        realtimeDebug("provider", "socket unavailable", error instanceof Error ? error.message : "unknown error");
        socketRef.current = null;
        socketTokenRef.current = null;
        setSocket(null);
        setStatus("disconnected");
        return;
      }
      socketRef.current = nextSocket;
      socketTokenRef.current = runtimeToken;
      setSocket(nextSocket);
      realtimeDebug("provider", "socket initialized");
      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] instance created", {
          connected: nextSocket.connected,
          socketId: nextSocket.id,
        });
      }
    }

    if (!nextSocket) {
      return () => {
        active = false;
      };
    }

    const handleConnect = () => {
      if (!active) {
        return;
      }

      setStatus("connected");
      realtimeDebug("socket", "connected", { socketId: nextSocket?.id, transport: nextSocket?.io.engine?.transport?.name });
      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] connected", {
          socketId: nextSocket?.id,
          connected: nextSocket?.connected,
          transport: nextSocket?.io.engine?.transport?.name,
        });
      }
    };

    const handleDisconnect = (reason: string) => {
      if (!active) {
        return;
      }

      setStatus("disconnected");
      realtimeDebug("socket", "disconnected", { reason });
      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] disconnected", {
          reason,
          socketId: nextSocket?.id,
          connected: nextSocket?.connected,
        });
      }
    };

    const handleConnectError = (error: Error) => {
      if (!active) {
        return;
      }

      setStatus("reconnecting");
      realtimeDebug("socket", "connect_error", {
        name: error.name,
        message: error.message,
      });
      if (process.env.NODE_ENV === "development") {
        console.warn("[Admin socket] connect_error", {
          message: error.message,
          connected: nextSocket?.connected,
        });
      }
    };

    const handleReconnectAttempt = (attempt: number) => {
      if (!active) {
        return;
      }

      setStatus("reconnecting");
      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] reconnect_attempt", {
          attempt,
          socketId: nextSocket?.id,
          connected: nextSocket?.connected,
        });
      }

      void adapter.getToken().then((token) => {
        if (active && nextSocket) nextSocket.auth = { token };
      }).catch(() => {
        if (active) adapter.clearToken();
      });
    };

    const handleReconnect = (attempt: number) => {
      if (!active) {
        return;
      }

      setStatus("connected");
      realtimeDebug("socket", "reconnected", { attempt, socketId: nextSocket?.id });
      queueNotificationReconciliation("reconnect");
      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] reconnect", {
          attempt,
          socketId: nextSocket?.id,
          connected: nextSocket?.connected,
        });
      }
    };

    const handleReconnectError = (error: Error) => {
      if (!active) {
        return;
      }

      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] reconnect_error", {
          message: error.message,
          socketId: nextSocket?.id,
          connected: nextSocket?.connected,
        });
      }
    };

    nextSocket.on("connect", handleConnect);
    nextSocket.on("disconnect", handleDisconnect);
    nextSocket.on("connect_error", handleConnectError);
    nextSocket.io.on("reconnect_attempt", handleReconnectAttempt);
    nextSocket.io.on("reconnect", handleReconnect);
    nextSocket.io.on("reconnect_error", handleReconnectError);
    nextSocket.on("notification", handleNotification);
    if (!adapter.notificationsOnly) {
      nextSocket.on("conversation_updated", handleConversationUpdated);
    }
    nextSocket.connect();
    return () => {
      active = false;

      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] provider cleanup", {
          connected: nextSocket.connected,
          socketId: nextSocket.id,
        });
      }

      nextSocket.disconnect();
      if (process.env.NODE_ENV === "development") {
        console.log("[Admin socket] disconnect completed", {
          connected: nextSocket.connected,
          socketId: nextSocket.id,
        });
      }
      nextSocket.off("connect", handleConnect);
      nextSocket.off("disconnect", handleDisconnect);
      nextSocket.off("connect_error", handleConnectError);
      nextSocket.io.off("reconnect_attempt", handleReconnectAttempt);
      nextSocket.io.off("reconnect", handleReconnect);
      nextSocket.io.off("reconnect_error", handleReconnectError);
      nextSocket.off("notification", handleNotification);
      if (!adapter.notificationsOnly) {
        nextSocket.off("conversation_updated", handleConversationUpdated);
      }
      socketRef.current = null;
      socketTokenRef.current = null;
    };
  }, [
    adapter,
    handleConversationUpdated,
    handleNotification,
    queueNotificationReconciliation,
    runtimeToken,
    shouldConnect,
  ]);

  const value = useMemo<RealtimeContextValue>(
    () => ({
      socket,
      status,
      setActiveConversationId,
      notifications: notificationState.notifications,
      unreadNotificationCount: notificationState.unreadNotificationCount,
      unreadMessageCount: notificationState.unreadMessageCount,
      totalUnreadCount: notificationState.totalUnreadCount,
      notificationPagination: notificationState.notificationPagination,
      isLoadingNotifications: notificationState.isLoadingNotifications,
      notificationError: notificationState.notificationError,
      latestNotification,
      refreshNotifications,
      refreshUnreadCounts,
      loadMoreNotifications,
      markNotificationAsRead,
      markAllNotificationsAsRead,
      markConversationNotificationsAsRead,
      latestConversationUpdate,
    }),
    [
      latestConversationUpdate,
      latestNotification,
      loadMoreNotifications,
      markAllNotificationsAsRead,
      markConversationNotificationsAsRead,
      markNotificationAsRead,
      notificationState,
      refreshNotifications,
      refreshUnreadCounts,
      setActiveConversationId,
      socket,
      status,
    ],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}
