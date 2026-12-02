import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../lib/api';
import { Bell, CheckCheck, Check, Loader2, ExternalLink } from 'lucide-react';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  category: string;
  link_url?: string | null;
  is_read: boolean;
  created_at: string;
}

export const NotificationsPage: React.FC = () => {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ unread_count: number; items: NotificationItem[] }>('/notifications');
      setItems(res.data.items);
      setUnreadCount(res.data.unread_count);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    await loadNotifications();
  };

  const markAllRead = async () => {
    await api.post('/notifications/read-all');
    await loadNotifications();
  };

  return (
    <div className="space-y-6 font-mono">
      <div className="terrain-card rounded-2xl p-6 border border-[#2C3E34]/60 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full text-xs bg-[#BCE378]/20 text-[#BCE378] border border-[#BCE378]/40 mb-2">
            <Bell className="w-3.5 h-3.5" />
            <span>{unreadCount} Unread</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#F4F1EA]">
            Notifications & Operational Alerts
          </h1>
        </div>
        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="terrain-btn-secondary px-4 py-2 rounded-xl text-xs inline-flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4 text-[#BCE378]" /> Mark All Read
          </button>
        )}
      </div>

      {loading ? (
        <div className="terrain-card rounded-2xl p-12 text-center text-xs text-[#A7B5AB]">
          <Loader2 className="w-6 h-6 animate-spin text-[#BCE378] mx-auto mb-2" />
          Loading notifications...
        </div>
      ) : items.length === 0 ? (
        <div className="terrain-card rounded-2xl p-12 text-center text-xs text-[#A7B5AB]">
          No notifications yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              className={`terrain-card rounded-2xl p-4 border flex items-start justify-between gap-4 ${
                n.is_read ? 'border-[#2C3E34]/40 opacity-80' : 'border-[#BCE378]/50 bg-[#14201C]/80'
              }`}
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[#101916] border border-[#2C3E34] text-[10px] text-[#BCE378]">
                    {n.category}
                  </span>
                  <h3 className="text-xs font-bold text-[#F4F1EA]">{n.title}</h3>
                </div>
                <p className="text-xs text-[#A7B5AB]">{n.message}</p>
                <div className="text-[10px] text-[#6F8276]">{new Date(n.created_at).toLocaleString()}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {n.link_url && (
                  <Link to={n.link_url} className="terrain-btn-secondary p-2 rounded-lg text-[#5BA4A8]">
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                )}
                {!n.is_read && (
                  <button
                    type="button"
                    onClick={() => markRead(n.id)}
                    className="terrain-btn-secondary p-2 rounded-lg text-[#3EB870]"
                    title="Mark as read"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
