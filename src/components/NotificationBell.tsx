import { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck, LoaderCircle } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type Notice = Tables<"notifications">;

export function NotificationBell() {
  const [items, setItems] = useState<Notice[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const refresh = useCallback(async () => {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setItems([]);
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("notifications")
        .select("*")
        .eq("recipient_profile_id", auth.user.id)
        .order("created_at", { ascending: false })
        .limit(30);
      if (error) throw error;
      setItems(data ?? []);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let active = true;
    const connect = (userId?: string) => {
      if (channel && typeof supabase.removeChannel === "function") {
        void supabase.removeChannel(channel);
        channel = undefined;
      }
      if (!userId) {
        setItems([]);
        return;
      }
      void refresh();
      if (typeof supabase.channel === "function")
        channel = supabase
          .channel("booka-notifications-" + userId)
          .on(
            "postgres_changes",
            {
              event: "INSERT",
              schema: "public",
              table: "notifications",
              filter: "recipient_profile_id=eq." + userId,
            },
            () => {
              void refresh();
            },
          )
          .subscribe();
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      window.setTimeout(() => {
        if (active) connect(session?.user.id);
      }, 0);
    });
    void supabase.auth.getSession().then(({ data }) => {
      if (active) connect(data.session?.user.id);
    });
    return () => {
      active = false;
      subscription.unsubscribe();
      if (channel) void supabase.removeChannel(channel);
    };
  }, [refresh]);
  async function markRead(id?: string) {
    const ids = id ? [id] : items.filter((x) => !x.read_at).map((x) => x.id);
    if (!ids.length) return;
    const { error } = await supabase
      .from("notifications")
      .update({ read_at: new Date().toISOString() })
      .in("id", ids);
    if (error) return;
    setItems((current) =>
      current.map((x) => (ids.includes(x.id) ? { ...x, read_at: new Date().toISOString() } : x)),
    );
  }
  const unread = items.filter((x) => !x.read_at).length;
  return (
    <div className="booka-notification-wrap">
      <button
        className="booka-notification-trigger"
        type="button"
        aria-label={unread ? unread + " unread notifications" : "Notifications"}
        aria-expanded={open}
        onClick={() => {
          setOpen(!open);
          if (!open) void refresh();
        }}
      >
        <Bell size={17} />
        {unread > 0 && <span>{unread > 9 ? "9+" : unread}</span>}
      </button>
      {open && (
        <section className="booka-notification-popover" aria-label="Notifications">
          <header>
            <strong>Notifications</strong>
            <button type="button" onClick={() => void markRead()} disabled={!unread}>
              <CheckCheck size={14} /> Mark all read
            </button>
          </header>
          {loading ? (
            <p className="booka-notification-empty">
              <LoaderCircle size={16} /> Loading…
            </p>
          ) : items.length ? (
            items.map((item) => (
              <article
                className={
                  item.read_at ? "booka-notification-item" : "booka-notification-item unread"
                }
                key={item.id}
              >
                <strong>{item.title}</strong>
                <p>{item.body}</p>
                <time>{new Date(item.created_at).toLocaleString("en-ZA")}</time>
                {!item.read_at && (
                  <button type="button" onClick={() => void markRead(item.id)}>
                    Mark read
                  </button>
                )}
              </article>
            ))
          ) : (
            <p className="booka-notification-empty">You're all caught up.</p>
          )}
          <footer className="booka-notification-footer border-t border-[#edf0eb] px-4 py-3 text-center text-xs font-bold text-[#284e3d]">
            <Link to="/notifications" onClick={() => setOpen(false)}>
              View all notifications
            </Link>
          </footer>
        </section>
      )}
    </div>
  );
}
