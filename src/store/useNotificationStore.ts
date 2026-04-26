import { create } from 'zustand';

// Using a loose type here because notifications are enriched at runtime
// with sender/title/etc. fields that go beyond the DB schema type.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyNotification = any;

interface NotificationState {
  notifications: AnyNotification[];
  unreadCount: number;
  isOpen: boolean;

  setNotifications: (notifications: AnyNotification[]) => void;
  addNotification: (notification: AnyNotification) => void;
  markRead: (id: string) => void;
  markAllRead: () => void;
  clearNotifications: () => void;
  setOpen: (isOpen: boolean) => void;

  unreadCollabRequests: () => number;
  unreadTeamMessages: () => number;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isOpen: false,

  setNotifications: (notifications) => {
    const safeNotifs = Array.isArray(notifications) ? notifications : [];
    const unreadCount = safeNotifs.filter((n: any) => !n.is_read).length;
    set({ notifications: safeNotifs, unreadCount });
  },

  addNotification: (notification) => {
    set((state) => {
      const safeStoreNotifs = Array.isArray(state.notifications) ? state.notifications : [];
      // Deduplicate: skip if we already have this ID
      if (safeStoreNotifs.some((n: any) => n.id === notification.id)) {
        return state;
      }
      const newNotifications = [notification, ...safeStoreNotifs];
      return {
        notifications: newNotifications,
        unreadCount: !notification.is_read ? state.unreadCount + 1 : state.unreadCount
      };
    });
  },

  markRead: (id) => {
    set((state) => {
      const safeStoreNotifs = Array.isArray(state.notifications) ? state.notifications : [];
      let isChanged = false;
      const newNotifications = safeStoreNotifs.map((n: any) => {
        if (n.id === id && !n.is_read) {
          isChanged = true;
          return { ...n, is_read: true, read_at: new Date().toISOString() };
        }
        return n;
      });

      if (!isChanged) return state;

      return {
        notifications: newNotifications,
        unreadCount: Math.max(0, state.unreadCount - 1)
      };
    });
  },

  markAllRead: () => {
    set((state) => {
      const safeStoreNotifs = Array.isArray(state.notifications) ? state.notifications : [];
      return {
        notifications: safeStoreNotifs.map((n: any) => ({
          ...n,
          is_read: true,
          read_at: n.read_at || new Date().toISOString()
        })),
        unreadCount: 0
      };
    });
  },

  clearNotifications: () => {
    set({ notifications: [], unreadCount: 0 });
  },

  setOpen: (isOpen) => set({ isOpen }),

  unreadCollabRequests: () => {
    const notifs = get().notifications;
    if (!Array.isArray(notifs)) return 0;
    return notifs.filter((n: any) => !n.is_read && n.type === 'collab_request').length;
  },

  unreadTeamMessages: () => {
    const notifs = get().notifications;
    if (!Array.isArray(notifs)) return 0;
    return notifs.filter((n: any) => !n.is_read && n.type === 'workspace_message').length;
  }
}));

