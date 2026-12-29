import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '@clerk/clerk-react';
import { Bell, X } from 'lucide-react';
import { useApi } from '../../hooks/useApi';

// Renders nothing for a signed-out viewer — this button sits in AppShell,
// which also renders for anonymous public-schedule viewers, so the
// auth check has to live here rather than assuming AppShell's caller
// always has a session.
export default function NotificationBell({ label }) {
  const { isLoaded, isSignedIn } = useAuth();
  const apiFetch = useApi();
  const [notifications, setNotifications] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isSignedIn) return;
    apiFetch('/api/notifications').then((list) => Array.isArray(list) && setNotifications(list)).catch(() => {});
  }, [isSignedIn]);

  if (!isLoaded || !isSignedIn) return null;

  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleOpen() {
    setOpen(true);
    if (unreadCount === 0) return;
    try {
      await apiFetch('/api/notifications/read-all', { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      // Still unread next time; nothing to tell the viewer.
    }
  }

  return (
    <>
      <button
        aria-label="Notifications"
        onClick={handleOpen}
        className={`relative flex flex-col items-center justify-center gap-0.5 rounded-sm text-mist transition hover:bg-panel hover:text-chalk ${label ? 'min-h-11 min-w-14' : 'h-11 w-11'}`}
      >
        <Bell size={20} />
        {label && <span className="text-[11px]">{label}</span>}
        {unreadCount > 0 && <span className="absolute right-2 top-1 h-2.5 w-2.5 animate-pulse rounded-full bg-amber" />}
      </button>

      {open && createPortal(
        // Centered overlay rather than an anchored dropdown — this
        // button renders in both the desktop side rail and the mobile
        // bottom bar, two very different positions.
        <div className="fixed inset-0 z-[65] flex items-start justify-center bg-black/60 px-4 pt-20 text-chalk" onClick={() => setOpen(false)}>
          <div className="rise w-full max-w-sm rounded-lg border border-border bg-panel shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <h2 className="text-sm font-semibold">Notifications</h2>
              <button onClick={() => setOpen(false)} aria-label="Close" className="p-2 text-mist hover:text-chalk">
                <X size={18} />
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="p-6 text-center text-sm text-mist">You&apos;re all caught up.</p>
              ) : (
                notifications.map((n) => (
                  <div key={n._id} className="border-b border-border px-4 py-3 text-sm last:border-0">{n.message}</div>
                ))
              )}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
