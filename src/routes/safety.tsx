import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { AlertTriangle, ArrowLeft, LoaderCircle, MapPin, PhoneCall, Share2, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { NotificationBell } from "@/components/NotificationBell";

export const Route = createFileRoute("/safety")({
  head: () => ({
    meta: [
      { title: "BOOKA Safety Centre" },
      {
        name: "description",
        content: "Emergency assistance and safe-trip guidance for BOOKA passengers and drivers.",
      },
    ],
  }),
  component: SafetyCentre,
});
type Booking = Tables<"bookings">;
type Listing = Tables<"listings">;
type RouteRow = Tables<"routes">;
type Trip = Booking & { listing: Listing | null; route: RouteRow | null };

export function SafetyCentre() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [shareLink, setShareLink] = useState("");
  const [shareId, setShareId] = useState("");
  const [creatingShare, setCreatingShare] = useState(false);
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: auth, error: ae } = await supabase.auth.getSession();
      if (ae) throw ae;
      const user = auth.session?.user;
      setSignedIn(Boolean(user));
      if (!user) { setTrips([]); setSelected(""); return; }
      const { data: bookings, error: be } = await supabase
        .from("bookings")
        .select("*")
        .eq("passenger_profile_id", user.id)
        .in("status", ["requested", "accepted"])
        .order("created_at", { ascending: false });
      if (be) throw be;
      const rows = bookings ?? [];
      const ids = [...new Set(rows.map((x) => x.listing_id))];
      if (!ids.length) {
        setTrips([]);
        return;
      }
      const { data: listings, error: le } = await supabase
        .from("listings")
        .select("*")
        .in("id", ids);
      if (le) throw le;
      const listingRows = listings ?? [];
      const routeIds = [...new Set(listingRows.map((x) => x.route_id))];
      const { data: routes, error: re } = routeIds.length
        ? await supabase.from("routes").select("*").in("id", routeIds)
        : { data: [], error: null };
      if (re) throw re;
      const lm = new Map(listingRows.map((x) => [x.id, x]));
      const rm = new Map((routes ?? []).map((x) => [x.id, x]));
      const combined = rows.map((x) => {
        const listing = lm.get(x.listing_id) ?? null;
        return { ...x, listing, route: listing ? (rm.get(listing.route_id) ?? null) : null };
      });
      setTrips(combined);
      setSelected((current) =>
        combined.some((x) => x.id === current) ? current : (combined[0]?.id ?? ""),
      );
    } catch (e) {
      setError("We could not load your active trip details. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const { data } = supabase.auth.onAuthStateChange(() => { void refresh(); });
    return () => data.subscription.unsubscribe();
  }, [refresh]);
  const trip = trips.find((x) => x.id === selected);
  async function shareTrip() {
    if (!trip) return;
    const details = [
      "I'm travelling with BOOKA.",
      `Route: ${trip.route?.pickup ?? "Pick-up pending"} → ${trip.route?.destination ?? "Destination pending"}`,
      `Departure: ${trip.listing?.depart_at ? new Date(trip.listing.depart_at).toLocaleString("en-ZA") : "To be confirmed"}`,
      `Booking reference: ${trip.reference}`,
      `Status: ${trip.status}`,
      "If you are concerned about my safety, contact me directly or call emergency services.",
    ].join("\n");
    try {
      if (Capacitor.isNativePlatform()) await Share.share({ title: "My BOOKA trip", text: details, dialogTitle: "Share your BOOKA trip" });
      else if (navigator.share) await navigator.share({ title: "My BOOKA trip", text: details });
      else {
        await navigator.clipboard.writeText(details);
        setMessage("Trip details copied. Paste them into a message to someone you trust.");
      }
    } catch (e) {
      if (e instanceof Error && e.name !== "AbortError")
        setError("Trip details could not be shared on this device.");
    }
  }
  async function createLiveShare() {
    if (!trip || creatingShare) return;
    setCreatingShare(true);
    setError("");
    setMessage("");
    try {
      const { data, error: e } = await supabase.rpc("create_trip_share", {
        p_booking_id: trip.id,
        p_hours: 24,
      });
      if (e) throw e;
      const result = data as unknown as { share_id?: string; token?: string; expires_at?: string };
      if (!result.share_id || !result.token)
        throw new Error("The share link could not be created.");
      const url = window.location.origin + "/share/" + result.token;
      setShareId(result.share_id);
      setShareLink(url);
      if (Capacitor.isNativePlatform())
        await Share.share({ title: "Track my BOOKA trip", text: "Follow my BOOKA trip using this private link.", url, dialogTitle: "Share your BOOKA trip" });
      else if (navigator.share)
        await navigator.share({ title: "Track my BOOKA trip", text: "Follow my BOOKA trip using this private link.", url });
      else {
        await navigator.clipboard.writeText(url);
        setMessage("Private trip link copied. Share it with someone you trust.");
      }
    } catch (e) {
      if (!(e instanceof Error && e.name === "AbortError"))
        setError("Could not create a trip link. Please try again.");
    } finally {
      setCreatingShare(false);
    }
  }
  async function revokeShare() {
    if (!shareId) return;
    setError("");
    setMessage("");
    try {
      const { error: e } = await supabase.rpc("revoke_trip_share", { p_share_id: shareId });
      if (e) throw e;
      setShareId("");
      setShareLink("");
      setMessage("Trip sharing link revoked.");
    } catch (e) {
      setError("Could not revoke the trip link. Please try again.");
    }
  }
  return (
    <main className="min-h-screen bg-[#f8f8f4] pb-24 text-[#17231f]">
      <header className="flex h-16 items-center justify-between border-b border-[#e6eae4] bg-white px-5">
        <Link to="/" className="flex items-center gap-2 text-sm font-bold">
          <ArrowLeft size={17} /> BOOKA
        </Link>
        <span className="text-xs font-extrabold tracking-[.16em] text-[#728078]">
          SAFETY CENTRE
        </span>
        <NotificationBell />
      </header>
      <section className="mx-auto max-w-2xl space-y-5 px-4 py-7">
        <div>
          <span className="text-xs font-extrabold tracking-[.18em] text-[#e15b3f]">
            YOUR SAFETY MATTERS
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight">Travel with confidence.</h1>
          <p className="mt-2 text-sm leading-6 text-[#68756c]">
            Quick access to emergency services and tools for keeping someone you trust informed.
          </p>
        </div>
        <section className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <div className="flex items-center gap-2 text-red-800">
            <AlertTriangle size={20} />
            <h2 className="font-bold">Emergency assistance</h2>
          </div>
          <p className="mt-2 text-sm leading-5 text-red-900">
            If you are in immediate danger, move to a safe place if possible and contact emergency
            services. BOOKA is not an emergency dispatch service.
          </p>
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <a
              href="tel:112"
              className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-red-700 px-3 text-sm font-bold text-white"
            >
              <PhoneCall size={16} />
              112 · Emergency
            </a>
            <a
              href="tel:10111"
              className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 text-sm font-bold text-red-900"
            >
              <PhoneCall size={16} />
              10111 · Police
            </a>
            <a
              href="tel:10177"
              className="flex min-h-14 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-3 text-sm font-bold text-red-900"
            >
              <PhoneCall size={16} />
              10177 · Ambulance
            </a>
          </div>
        </section>
        <section className="rounded-2xl border border-[#e6eae4] bg-white p-5">
          <div className="flex items-center gap-2">
            <Share2 size={19} className="text-[#284e3d]" />
            <h2 className="font-bold">Share your trip details</h2>
          </div>
          <p className="mt-2 text-sm text-[#68756c]">
            Send your route, departure, booking reference and status to someone you trust.
          </p>
          {!signedIn && !loading ? (
            <div className="mt-4 rounded-xl bg-[#f6f7f4] p-4"><p className="text-sm text-[#59675e]">Sign in to view and share your active trip details</p><a href="/?signin=1" className="mt-3 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white">Sign in to share trip</a></div>
          ) : loading ? (
            <p className="mt-4 text-sm text-[#68756c]">Loading active bookings…</p>
          ) : !trips.length ? (
            <div className="mt-4 rounded-xl bg-[#f6f7f4] p-4 text-sm text-[#68756c]">
              No active booking to share yet.{" "}
              <Link to="/" className="font-bold text-[#284e3d] underline">
                Find a ride
              </Link>
              .
            </div>
          ) : (
            <>
              <label className="mt-4 block text-xs font-bold text-[#68756c]">
                ACTIVE BOOKING
                <select
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                  className="mt-2 min-h-12 w-full rounded-xl border border-[#dfe5de] bg-white px-3 text-sm"
                >
                  {trips.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.route?.pickup ?? "Pick-up"} → {x.route?.destination ?? "Destination"} ·{" "}
                      {x.reference}
                    </option>
                  ))}
                </select>
              </label>
              {trip && (
                <div className="mt-3 rounded-xl bg-[#f6f7f4] p-4">
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    <MapPin size={16} />
                    {trip.route?.pickup ?? "Pick-up"} → {trip.route?.destination ?? "Destination"}
                  </p>
                  <p className="mt-2 text-xs text-[#68756c]">
                    Reference {trip.reference} · {trip.status}
                  </p>
                </div>
              )}
              <div className="mt-4 grid gap-2 sm:grid-cols-2">
                <button
                  onClick={() => void shareTrip()}
                  disabled={!trip}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#dfe5de] bg-white px-4 text-sm font-bold text-[#284e3d] disabled:opacity-50"
                >
                  <Share2 size={17} />
                  Share trip details
                </button>
                <button
                  onClick={() => void createLiveShare()}
                  disabled={!trip || creatingShare}
                  aria-busy={creatingShare}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white disabled:opacity-50"
                >
                  {creatingShare ? <LoaderCircle className="spin" size={17} /> : <Share2 size={17} />}
                  {creatingShare ? "Creating link…" : "Create live link"}
                </button>
              </div>
              {shareLink && (
                <div className="mt-3 rounded-xl border border-[#dfe5de] bg-[#f6f7f4] p-3">
                  <p className="break-all text-xs font-semibold text-[#284e3d]">{shareLink}</p>
                  <button
                    onClick={() => void navigator.clipboard.writeText(shareLink)}
                    className="mt-2 text-xs font-bold underline"
                  >
                    Copy link
                  </button>
                  <button
                    onClick={() => void revokeShare()}
                    className="ml-4 mt-2 text-xs font-bold text-red-700 underline"
                  >
                    Revoke link
                  </button>
                </div>
              )}
            </>
          )}
          {message && (
            <p role="status" className="mt-3 text-sm text-green-700">
              {message}
            </p>
          )}
          {signedIn && error && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {error}
            </p>
          )}
        </section>
        <section className="rounded-2xl border border-[#e6eae4] bg-white p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck size={19} className="text-[#284e3d]" />
            <h2 className="font-bold">Before and during your trip</h2>
          </div>
          <ul className="mt-3 space-y-3 text-sm leading-5 text-[#59675e]">
            <li>• Confirm the vehicle registration and driver before boarding.</li>
            <li>• Share your trip details with someone you trust.</li>
            <li>• Keep your phone charged and accessible.</li>
            <li>• Never share your one-time password with anyone.</li>
            <li>• If the vehicle or driver does not match your booking, do not board.</li>
          </ul>
        </section>
        <p className="text-xs leading-5 text-[#879188]">
          Live sharing links expire after 24 hours and can be revoked. A driver must explicitly
          enable location sharing from the driver workspace. BOOKA is not an emergency dispatch
          service.
        </p>
      </section>
    </main>
  );
}
