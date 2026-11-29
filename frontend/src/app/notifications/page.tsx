
"use client";

import { useCallback, useEffect, useState } from "react";
import DashboardLayout from "@/components/layout/DashboardLayout";
import { apiRequest } from "@/lib/api";
import { getSocket, connectSocket } from "@/lib/socket";

interface NotificationRecord {
  id: string;
  type: string;
  title: string;
  message: string;
  entity_type: string | null;
  entity_id: string | null;
  is_read: boolean;
  read_at: string | null;
  created_at: string;
}

interface NotificationsResponse {
  success: boolean;
  count: number;
  notifications: NotificationRecord[];
}

interface UnreadCountResponse {
  success: boolean;
  unreadCount: number;
}

interface NotificationUpdateResponse {
  success: boolean;
  message: string;
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<"ALL" | "UNREAD" | "READ">("ALL");

  const loadNotifications = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError("");

    try {
      const [notificationResponse, countResponse] = await Promise.all([
        apiRequest<NotificationsResponse>("/notifications"),
        apiRequest<UnreadCountResponse>("/notifications/unread-count"),
      ]);

      setNotifications(notificationResponse.notifications || []);
      setUnreadCount(countResponse.unreadCount || 0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load notifications."
      );
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  // Initial notification loading
  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  // Real-time notification events
  useEffect(() => {
    const token = sessionStorage.getItem("worksphere_token");

    if (!token) return;

    const socket = getSocket() ?? connectSocket(token);

    const handleNewNotification = () => {
      void loadNotifications(false);
    };

    const handleNotificationRead = () => {
      void loadNotifications(false);
    };

    socket.on("notification:new", handleNewNotification);
    socket.on("notification:read", handleNotificationRead);

    return () => {
      socket.off("notification:new", handleNewNotification);
      socket.off("notification:read", handleNotificationRead);
    };
  }, [loadNotifications]);

  async function markAsRead(notificationId: string) {
    const selectedNotification = notifications.find(
      (item) => item.id === notificationId
    );

    if (!selectedNotification || selectedNotification.is_read) return;

    setUpdating(true);
    setError("");

    try {
      await apiRequest<NotificationUpdateResponse>(
        `/notifications/${notificationId}/read`,
        { method: "PATCH" }
      );

      setNotifications((current) =>
        current.map((notification) =>
          notification.id === notificationId
            ? {
                ...notification,
                is_read: true,
                read_at: new Date().toISOString(),
              }
            : notification
        )
      );

      setUnreadCount((current) => Math.max(0, current - 1));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark notification as read."
      );
    } finally {
      setUpdating(false);
    }
  }

  async function markAllAsRead() {
    if (unreadCount === 0) return;

    setUpdating(true);
    setError("");

    try {
      await apiRequest<NotificationUpdateResponse>(
        "/notifications/read-all",
        { method: "PATCH" }
      );

      setNotifications((current) =>
        current.map((notification) => ({
          ...notification,
          is_read: true,
          read_at: notification.read_at || new Date().toISOString(),
        }))
      );

      setUnreadCount(0);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark all notifications as read."
      );
    } finally {
      setUpdating(false);
    }
  }

  const filteredNotifications = notifications.filter((notification) => {
    if (filter === "UNREAD") return !notification.is_read;
    if (filter === "READ") return notification.is_read;
    return true;
  });

  function formatDate(date: string) {
    const parsedDate = new Date(date);

    if (Number.isNaN(parsedDate.getTime())) {
      return "Date unavailable";
    }

    return parsedDate.toLocaleString();
  }

  function getTypeLabel(type: string) {
    return type.replaceAll("_", " ");
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Notifications
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Stay updated with your organization activities.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => void loadNotifications()}
              disabled={loading}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              Refresh
            </button>

            <button
              onClick={markAllAsRead}
              disabled={updating || unreadCount === 0}
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Mark all as read
            </button>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Total Notifications</p>
            <p className="mt-2 text-3xl font-bold text-gray-900">
              {notifications.length}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Unread Notifications</p>
            <p className="mt-2 text-3xl font-bold text-blue-600">
              {unreadCount}
            </p>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
            <p className="text-sm text-gray-500">Read Notifications</p>
            <p className="mt-2 text-3xl font-bold text-green-600">
              {notifications.filter((item) => item.is_read).length}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <div className="flex flex-col justify-between gap-4 border-b border-gray-200 p-5 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-semibold text-gray-900">
                Recent Notifications
              </h2>

              <p className="mt-1 text-xs text-gray-500">
                Live updates from your organization.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {(["ALL", "UNREAD", "READ"] as const).map((option) => (
                <button
                  key={option}
                  onClick={() => setFilter(option)}
                  className={`rounded-lg px-4 py-2 text-xs font-semibold ${
                    filter === option
                      ? "bg-blue-600 text-white"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {option === "ALL"
                    ? "All"
                    : option === "UNREAD"
                      ? "Unread"
                      : "Read"}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="p-10 text-center text-sm text-gray-500">
              Loading notifications...
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="p-10 text-center">
              <div className="text-4xl">🔔</div>

              <p className="mt-3 font-medium text-gray-800">
                No notifications found
              </p>

              <p className="mt-1 text-sm text-gray-500">
                {filter === "UNREAD"
                  ? "You have no unread notifications."
                  : filter === "READ"
                    ? "You have no read notifications."
                    : "Your notifications will appear here."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {filteredNotifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`flex flex-col gap-4 p-5 sm:flex-row sm:items-start ${
                    !notification.is_read ? "bg-blue-50/40" : "bg-white"
                  }`}
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xl">
                    🔔
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-gray-900">
                        {notification.title}
                      </h3>

                      {!notification.is_read && (
                        <span className="rounded-full bg-blue-100 px-2 py-1 text-xs font-medium text-blue-700">
                          Unread
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-sm leading-6 text-gray-600">
                      {notification.message}
                    </p>

                    <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-gray-400">
                      <span>{formatDate(notification.created_at)}</span>

                      <span className="rounded bg-gray-100 px-2 py-1 text-gray-600">
                        {getTypeLabel(notification.type)}
                      </span>

                      {notification.entity_type && (
                        <span>
                          {getTypeLabel(notification.entity_type)}
                        </span>
                      )}
                    </div>
                  </div>

                  {!notification.is_read && (
                    <button
                      onClick={() => markAsRead(notification.id)}
                      disabled={updating}
                      className="shrink-0 self-start text-sm font-semibold text-blue-600 hover:text-blue-800 disabled:opacity-50"
                    >
                      Mark as read
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
