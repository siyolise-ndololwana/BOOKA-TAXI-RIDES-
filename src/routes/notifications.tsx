import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Bell, CheckCheck, LoaderCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { NotificationBell } from "@/components/NotificationBell";
export const Route = createFileRoute("/notifications")({
  head: () => ({ meta: [{ title: "Notifications | BOOKA" }] }),
  component: NotificationsPage,
});
type Notice = Tables<"notifications">;
function NotificationsPage() {
  const [items, setItems] = useState<Notice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: auth, error: ae } = await supabase.auth.getUser();
      if (ae) throw ae;
      if (!auth.user) {
        setItems([]);
        return;
      }
      const { data, error: e } = await supabase
        .from("notifications")
        .select("*")
        .eq("recipient_profile_id", auth.user.id)
        .order("created_at", { ascending: false })
        .limit(100);
      if (e) throw e;
      setItems(data ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load notifications.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      void refresh();
    });
    return () => subscription.unsubscribe();
  }, [refresh]);
  async function markAllRead() {
    const ids = items.filter((x) => !x.read_at).map((x) => x.id);
    if (!ids.length) return;
    const now = new Date().toISOString();
    const { error: e } = await supabase
      .from("notifications")
      .update({ read_at: now })
      .in("id", ids);
    if (e) {
      setError(e.message);
      return;
    }
    setItems((rows) => rows.map((x) => (ids.includes(x.id) ? { ...x, read_at: now } : x)));
  }
  return (
    <main className="min-h-screen bg-[#f8f8f4] pb-24 text-[#17231f]">
      <header className="flex h-16 items-center justify-between border-b border-[#e6eae4] bg-white px-5">
        <Link to="/more" className="flex items-center gap-2 text-sm font-bold">
          <ArrowLeft size={17} />
          More
        </Link>
        <span className="text-xs font-extrabold tracking-[.16em] text-[#728078]">
          NOTIFICATIONS
        </span>
        <NotificationBell />
      </header>
      <section className="mx-auto max-w-2xl px-4 py-7">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-extrabold tracking-[.18em] text-[#e15b3f]">UPDATES</span>
            <h1 className="mt-2 text-3xl font-extrabold">Your notifications.</h1>
          </div>
          <button
            onClick={() => void markAllRead()}
            disabled={!items.some((x) => !x.read_at)}
            className="flex items-center gap-2 rounded-xl border border-[#dfe5de] bg-white px-3 py-2 text-xs font-bold disabled:opacity-40"
          >
            <CheckCheck size={15} />
            Mark all read
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {loading ? (
          <p className="mt-8 flex items-center gap-2 text-sm text-[#68756c]">
            <LoaderCircle className="animate-spin" size={17} />
            Loading…
          </p>
        ) : !items.length ? (
          <div className="mt-6 rounded-2xl border border-[#e5e9e3] bg-white p-6 text-center">
            <Bell size={24} className="mx-auto text-[#819087]" />
            <h2 className="mt-3 font-bold">You're all caught up</h2>
            <p className="mt-1 text-sm text-[#748077]">
              Booking and account updates will appear here.
            </p>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {items.map((item) => (
              <article
                key={item.id}
                className={`rounded-2xl border bg-white p-4 ${item.read_at ? "border-[#e5e9e3]" : "border-[#b9cbbb"}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <strong className="text-sm">{item.title}</strong>
                  {!item.read_at && (
                    <span className="mt-1 size-2 shrink-0 rounded-full bg-[#e15b3f]" />
                  )}
                </div>
                <p className="mt-2 text-sm text-[#68756c]">{item.body}</p>
                <time className="mt-3 block text-xs text-[#929b93]">
                  {new Date(item.created_at).toLocaleString("en-ZA")}
                </time>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
