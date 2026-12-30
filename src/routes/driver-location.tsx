import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { ArrowLeft, LocateFixed, MapPin, ShieldCheck, Square } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { NotificationBell } from "@/components/NotificationBell";
export const Route = createFileRoute("/driver-location")({
  head: () => ({ meta: [{ title: "Driver location sharing | BOOKA" }] }),
  component: DriverLocationPage,
});
type Booking = Tables<"bookings">;
type Listing = Tables<"listings">;
type RouteRow = Tables<"routes">;
type ActiveTrip = { booking: Booking; listing: Listing; route: RouteRow | null };
function DriverLocationPage() {
  const [trips, setTrips] = useState<ActiveTrip[]>([]);
  const [selected, setSelected] = useState("");
  const [loading, setLoading] = useState(true);
  const [signedIn, setSignedIn] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const watchId = useRef<string | number | null>(null);
  const nativeWatch = useRef(false);
  const stop = useCallback(() => {
    if (watchId.current !== null) {
      if (nativeWatch.current) {
        void Geolocation.clearWatch({ id: String(watchId.current) });
      } else if (navigator.geolocation) {
        navigator.geolocation.clearWatch(Number(watchId.current));
      }
      watchId.current = null;
    }
    nativeWatch.current = false;
    setTracking(false);
  }, []);
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: auth, error: ae } = await supabase.auth.getSession();
      if (ae) throw ae;
      const user = auth.session?.user;
      setSignedIn(Boolean(user));
      if (!user) { setTrips([]); setSelected(""); return; }
      const { data: vehicles, error: ve } = await supabase
        .from("vehicles")
        .select("id")
        .eq("driver_profile_id", user.id);
      if (ve) throw ve;
      const vehicleIds = (vehicles ?? []).map((x) => x.id);
      if (!vehicleIds.length) {
        setTrips([]);
        return;
      }
      const { data: listings, error: le } = await supabase
        .from("listings")
        .select("*")
        .in("vehicle_id", vehicleIds)
        .order("depart_at", { ascending: false })
        .limit(50);
      if (le) throw le;
      const listingRows = listings ?? [];
      const listingIds = listingRows.map((x) => x.id);
      if (!listingIds.length) {
        setTrips([]);
        return;
      }
      const { data: bookings, error: be } = await supabase
        .from("bookings")
        .select("*")
        .in("listing_id", listingIds)
        .eq("status", "accepted");
      if (be) throw be;
      const routeIds = [...new Set(listingRows.map((x) => x.route_id))];
      const { data: routes, error: re } = routeIds.length
        ? await supabase.from("routes").select("*").in("id", routeIds)
        : { data: [], error: null };
      if (re) throw re;
      const lm = new Map(listingRows.map((x) => [x.id, x]));
      const rm = new Map((routes ?? []).map((x) => [x.id, x]));
      const rows = (bookings ?? []).flatMap((booking) => {
        const listing = lm.get(booking.listing_id);
        return listing ? [{ booking, listing, route: rm.get(listing.route_id) ?? null }] : [];
      });
      setTrips(rows);
      const requestedBooking = new URLSearchParams(window.location.search).get("booking");
      setSelected((current) =>
        (requestedBooking && rows.some((x) => x.booking.id === requestedBooking) ? requestedBooking : "") ||
        (rows.some((x) => x.booking.id === current) ? current : (rows[0]?.booking.id ?? "")),
      );
    } catch (e) {
      setError("Could not load accepted trips. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const { data } = supabase.auth.onAuthStateChange(() => { stop(); void refresh(); });
    return () => { data.subscription.unsubscribe(); stop(); };
  }, [refresh, stop]);
  async function recordLocation(latitude: number, longitude: number, bookingId: string) {
    const { error: locationError } = await supabase.rpc("update_trip_location", {
      p_booking_id: bookingId,
      p_latitude: latitude,
      p_longitude: longitude,
    });
    if (locationError) {
      setError("Could not update trip location. Please try again.");
      stop();
      return;
    }
    setMessage("Your live trip location is being shared with people who have your private trip link.");
    setTracking(true);
  }

  async function start() {
    const trip = trips.find((x) => x.booking.id === selected);
    if (!trip) return;
    stop();
    setError("");
    setMessage("Requesting location permission…");

    if (Capacitor.isNativePlatform()) {
      try {
        const permission = await Geolocation.requestPermissions();
        if (permission.location !== "granted") {
          setError("Allow BOOKA to access your location while using the app to share this trip.");
          return;
        }
        nativeWatch.current = true;
        watchId.current = await Geolocation.watchPosition(
          { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
          async (position, watchError) => {
            if (watchError) {
              setError("Location permission was not granted. Check your device settings and try again.");
              stop();
              return;
            }
            if (!position) return;
            await recordLocation(position.coords.latitude, position.coords.longitude, trip.booking.id);
          },
        );
        setTracking(true);
        setMessage("Live trip sharing is on. Stop sharing when the ride ends.");
      } catch (e) {
        setError("Could not start location sharing. Please check your location permission and try again.");
        stop();
      }
      return;
    }

    if (!navigator.geolocation) {
      setError("Location services are not available in this browser.");
      return;
    }
    nativeWatch.current = false;
    watchId.current = navigator.geolocation.watchPosition(
      async (position) => {
        await recordLocation(position.coords.latitude, position.coords.longitude, trip.booking.id);
      },
      (e) => {
        setError("Location permission was not granted. Check your device settings and try again.");
        stop();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
  }
  const trip = trips.find((x) => x.booking.id === selected);
  return (
    <main className="min-h-screen bg-[#f8f8f4] pb-24 text-[#17231f]">
      <header className="flex h-16 items-center justify-between border-b border-[#e6eae4] bg-white px-5">
        <Link to="/driver" className="flex items-center gap-2 text-sm font-bold">
          <ArrowLeft size={17} />
          Driver portal
        </Link>
        <span className="text-xs font-extrabold tracking-[.16em] text-[#728078]">
          LOCATION SHARING
        </span>
        <NotificationBell />
      </header>
      <section className="mx-auto max-w-2xl space-y-5 px-4 py-7">
        <div>
          <span className="text-xs font-extrabold tracking-[.18em] text-[#e15b3f]">
            DRIVER SAFETY
          </span>
          <h1 className="mt-2 text-3xl font-extrabold">Share trip location.</h1>
          <p className="mt-2 text-sm leading-6 text-[#68756c]">
            Choose an accepted passenger booking. Location sharing runs only while this screen is
            open and you have enabled it.
          </p>
        </div>
        {!signedIn && !loading ? (
          <section className="rounded-2xl border border-[#e5e9e3] bg-white p-6"><h2 className="text-lg font-bold">Sign in to continue</h2><p className="mt-2 text-sm leading-5 text-[#68756c]">Sign in to your BOOKA driver account to view accepted bookings and share your trip location.</p><a href="/?signin=1" className="mt-5 flex min-h-12 items-center justify-center rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white">Sign in to driver account</a></section>
        ) : loading ? (
          <section className="rounded-2xl border border-[#e5e9e3] bg-white p-5"><p className="text-sm text-[#68756c]">Checking your driver session…</p></section>
        ) : (
        <section className="rounded-2xl border border-[#e5e9e3] bg-white p-5">
          <label className="block text-xs font-bold text-[#68756c]">
            ACCEPTED BOOKING
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              disabled={tracking}
              className="mt-2 min-h-12 w-full rounded-xl border border-[#dfe5de] bg-white px-3 text-sm"
            >
              <option value="">Choose a trip</option>
              {trips.map((x) => (
                <option key={x.booking.id} value={x.booking.id}>
                  {x.route?.pickup ?? "Pick-up"} → {x.route?.destination ?? "Destination"} ·{" "}
                  {x.booking.reference}
                </option>
              ))}
            </select>
          </label>
          {loading ? (
            <p className="mt-4 text-sm text-[#68756c]">Loading accepted bookings…</p>
          ) : !trips.length ? (
            <p className="mt-4 rounded-xl bg-[#f6f7f4] p-4 text-sm text-[#68756c]">
              No accepted passenger bookings are available for location sharing.
            </p>
          ) : (
            trip && (
              <div className="mt-4 rounded-xl bg-[#f6f7f4] p-4">
                <p className="flex items-center gap-2 text-sm font-bold">
                  <MapPin size={16} />
                  {trip.route?.pickup} → {trip.route?.destination}
                </p>
                <p className="mt-2 text-xs text-[#68756c]">Booking {trip.booking.reference}</p>
              </div>
            )
          )}
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            <button
              onClick={start}
              disabled={!trip || tracking || loading}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white disabled:opacity-40"
            >
              <LocateFixed size={17} />
              Start sharing location
            </button>
            <button
              onClick={stop}
              disabled={!tracking}
              className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-red-200 bg-white px-4 text-sm font-bold text-red-700 disabled:opacity-40"
            >
              <Square size={16} />
              Stop sharing
            </button>
          </div>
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
        )}
        <p className="flex items-start gap-2 text-xs leading-5 text-[#879188]">
          <ShieldCheck size={16} className="mt-0.5 shrink-0" />
          Location is shared only through an active, unexpired passenger link. Stop sharing when the
          trip ends. This screen does not track your location in the background.
        </p>
      </section>
    </main>
  );
}
