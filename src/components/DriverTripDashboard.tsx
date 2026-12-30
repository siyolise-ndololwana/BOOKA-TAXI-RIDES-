import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { CheckCircle2, Clock3, Copy, LoaderCircle, Phone, Plus, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type Driver = Tables<"drivers">;
type Listing = Tables<"listings">;
type Booking = Tables<"bookings">;
type RouteRow = Tables<"routes">;
type Vehicle = Tables<"vehicles">;

type DriverManifestEntry = {
  booking_id: string;
  passenger_profile_id: string;
  passenger_name: string;
  passenger_phone: string | null;
  seats: number;
  payment_method: string;
  cash_paid: boolean;
  booking_status: string;
  booking_reference: string;
  payment_status: string | null;
  active_share_token: string | null;
  share_expires_at: string | null;
  location_recorded_at: string | null;
};

type Props = {
  driver: Driver;
  associationName: string;
  listings: Listing[];
  bookings: Booking[];
  routes: RouteRow[];
  vehicles: Vehicle[];
  manifest: DriverManifestEntry[];
  busy: boolean;
  onRespond: (id: string, decision: "accepted" | "rejected") => void;
  onCashReceived: (id: string) => void;
  onStart: (id: string) => void;
  onComplete: (id: string) => void;
  onEdit: (id: string, routeId: string, departure: string, fare: number) => void;
  onCancel: (id: string) => void;
  onPublish: () => void;
};

type Tab = "requests" | "passengers" | "trips";

const dateLabel = (value: string) =>
  new Date(value).toLocaleString("en-ZA", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

const toLocalInput = (value: string) => {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

export function DriverTripDashboard({
  driver,
  associationName,
  listings,
  bookings,
  routes,
  vehicles,
  manifest,
  busy,
  onRespond,
  onCashReceived,
  onStart,
  onComplete,
  onEdit,
  onCancel,
  onPublish,
}: Props) {
  const [tab, setTab] = useState<Tab>("requests");
  const [responding, setResponding] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [shareError, setShareError] = useState("");
  const [copiedBooking, setCopiedBooking] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editRoute, setEditRoute] = useState("");
  const [editDeparture, setEditDeparture] = useState("");
  const [editFare, setEditFare] = useState("");
  const watchId = useRef<string | number | null>(null);
  const nativeWatch = useRef(false);

  const routeById = useMemo(() => new Map(routes.map((route) => [route.id, route])), [routes]);
  const vehicleById = useMemo(() => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])), [vehicles]);
  const manifestById = useMemo(() => new Map(manifest.map((row) => [row.booking_id, row])), [manifest]);
  const now = Date.now();
  const active = listings
    .filter((listing) =>
      listing.status === "in_progress" ||
      (listing.status === "scheduled" && new Date(listing.depart_at).getTime() >= now - 2 * 60 * 60 * 1000),
    )
    .sort((a, b) => {
      if (a.status === "in_progress" && b.status !== "in_progress") return -1;
      if (b.status === "in_progress" && a.status !== "in_progress") return 1;
      return a.depart_at.localeCompare(b.depart_at);
    })[0];
  const pending = bookings.filter((booking) => booking.status === "requested");
  const confirmed = manifest.filter((row) =>
    row.booking_status === "accepted" &&
    (!active || bookings.some((booking) => booking.id === row.booking_id && booking.listing_id === active.id)),
  );
  const activeConfirmed = active ? confirmed : [];
  const activeVehicle = active ? vehicleById.get(active.vehicle_id) : undefined;
  const activeRoute = active ? routeById.get(active.route_id) : undefined;
  const filled = activeConfirmed.reduce((sum, booking) => sum + booking.seats, 0);
  const capacity = activeVehicle?.seat_capacity ?? 0;
  const fullTaxi = capacity > 0 && filled >= capacity;
  const fillPercent = capacity > 0 ? Math.min(100, (filled / capacity) * 100) : 0;
  const verified = driver.verification_status === "verified";
  const activeShare = activeConfirmed.find((row) => row.active_share_token);
  const hasRecentLocation = activeConfirmed.some(
    (row) => row.location_recorded_at && Date.now() - new Date(row.location_recorded_at).getTime() < 120000,
  );
  const isSharingLive = sharing || hasRecentLocation;

  const stopSharing = useCallback(() => {
    if (watchId.current !== null) {
      if (nativeWatch.current) void Geolocation.clearWatch({ id: String(watchId.current) });
      else if (typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.clearWatch(Number(watchId.current));
      }
      watchId.current = null;
    }
    nativeWatch.current = false;
    setSharing(false);
  }, []);

  const recordLocation = useCallback(async (latitude: number, longitude: number, bookingIds: string[]) => {
    const results = await Promise.all(
      bookingIds.map((bookingId) =>
        supabase.rpc("update_trip_location", {
          p_booking_id: bookingId,
          p_latitude: latitude,
          p_longitude: longitude,
        }),
      ),
    );
    const failed = results.find((result) => result.error);
    if (failed?.error) {
      setShareError("Location update failed. Check your connection and try again.");
      stopSharing();
      return;
    }
    setSharing(true);
  }, [stopSharing]);

  const startSharing = useCallback(async () => {
    const bookingIds = activeConfirmed.map((row) => row.booking_id);
    if (!bookingIds.length) {
      setShareError("Live location becomes available once a passenger booking is accepted.");
      return;
    }
    stopSharing();
    setShareError("");
    if (Capacitor.isNativePlatform()) {
      try {
        const permission = await Geolocation.requestPermissions();
        if (permission.location !== "granted") {
          setShareError("Allow location access in your device settings to share this trip.");
          return;
        }
        nativeWatch.current = true;
        watchId.current = await Geolocation.watchPosition(
          { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
          async (position, error) => {
            if (error) {
              setShareError("Location access stopped. Check your device permissions.");
              stopSharing();
              return;
            }
            if (position) await recordLocation(position.coords.latitude, position.coords.longitude, bookingIds);
          },
        );
        setSharing(true);
      } catch {
        setShareError("Could not start location sharing. Please check location permissions.");
        stopSharing();
      }
      return;
    }
    if (!navigator.geolocation) {
      setShareError("Location services are not available in this browser.");
      return;
    }
    nativeWatch.current = false;
    watchId.current = navigator.geolocation.watchPosition(
      async (position) => recordLocation(position.coords.latitude, position.coords.longitude, bookingIds),
      () => {
        setShareError("Location permission was not granted. Check your browser settings.");
        stopSharing();
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 },
    );
    setSharing(true);
  }, [activeConfirmed, recordLocation, stopSharing]);

  useEffect(() => () => stopSharing(), [stopSharing]);

  function respond(id: string, decision: "accepted" | "rejected") {
    setResponding(id);
    onRespond(id, decision);
    window.setTimeout(() => setResponding((current) => current === id ? null : current), 1200);
  }

  async function copyTrackingLink(row: DriverManifestEntry) {
    if (!row.active_share_token) return;
    const url = window.location.origin + "/share/" + row.active_share_token;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedBooking(row.booking_id);
      window.setTimeout(() => setCopiedBooking((current) => current === row.booking_id ? null : current), 1800);
    } catch {
      setShareError("Could not copy the passenger tracking link. Open the passenger share link directly.");
    }
  }

  function beginEdit(listing: Listing) {
    setEditingId(listing.id);
    setEditRoute(listing.route_id);
    setEditDeparture(toLocalInput(listing.depart_at));
    setEditFare(String(listing.fare));
  }

  return (
    <section className="mx-auto mb-5 w-full max-w-5xl space-y-4 px-4 pb-24 sm:px-6">
      <div className="rounded-2xl border border-[#e4eae3] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={verified ? "inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700" : "inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-800"}>
                {verified ? <CheckCircle2 size={14} /> : <Clock3 size={14} />}
                {verified ? "Verified Driver" : driver.verification_status === "rejected" || driver.verification_status === "needs_correction" ? "Action Required" : "Pending Review"}
              </span>
              <span className="rounded-full bg-[#f3f5f1] px-3 py-1 text-xs font-bold text-[#526158]">{associationName || "Association not assigned"}</span>
            </div>
            <p className="mt-2 text-xs text-[#718076]">Driver operations · Association membership</p>
          </div>
          <button type="button" onClick={onPublish} disabled={!verified} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#284e3d] px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1f3f31] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto">
            <Plus size={17} /> Publish New Trip
          </button>
        </div>
      </div>

      {active ? (
        <div className="overflow-hidden rounded-2xl border border-[#244b38] bg-[#173b2b] text-white shadow-lg">
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
            <span className="text-xs font-black tracking-[.14em] text-[#c7e8ce]">ACTIVE DEPARTURE</span>
            <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-[#d8eee0]">{active.status === "in_progress" ? "In progress" : "Scheduled"}</span>
          </div>
          <div className="space-y-4 p-4 sm:p-5">
            <div>
              <h2 className="text-xl font-extrabold leading-tight sm:text-2xl">{activeRoute ? activeRoute.pickup + " → " + activeRoute.destination : "BOOKA departure"}</h2>
              <p className="mt-2 text-sm text-[#d2e1d7]">{dateLabel(active.depart_at)} · R{active.fare.toFixed(2)} per seat</p>
            </div>
            <div className="rounded-xl bg-white/10 p-3">
              <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                <span className="font-bold">{capacity > 0 ? filled + " / " + capacity + " Seats Filled" : filled + " Seats Confirmed"}</span>
                {fullTaxi && <span className="rounded-full bg-[#d7f2dc] px-2.5 py-1 text-[10px] font-black text-[#1d5636]">Whole Taxi Booked</span>}
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-[#8de2a2] transition-all" style={{ width: fillPercent + "%" }} /></div>
              <p className="mt-2 text-xs text-[#d2e1d7]">{capacity > 0 ? Math.max(0, capacity - filled) + " seats remaining" : "Capacity unavailable"}</p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/[0.06] p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className={isSharingLive ? "h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-300" : "h-2.5 w-2.5 rounded-full bg-white/40"} />
                  <div>
                    <p className="text-sm font-extrabold">Live location sharing</p>
                    <p className="text-xs text-[#d2e1d7]">{isSharingLive ? "Sharing Live" : "Not sharing right now"}</p>
                  </div>
                </div>
                <button type="button" role="switch" aria-checked={sharing} aria-label="Toggle live location sharing" disabled={!activeConfirmed.length} onClick={() => sharing ? stopSharing() : void startSharing()} className={sharing ? "relative min-h-11 w-[68px] rounded-full bg-emerald-400 p-1" : "relative min-h-11 w-[68px] rounded-full bg-white/25 p-1 disabled:opacity-40"}>
                  <span className={sharing ? "block h-9 w-9 translate-x-6 rounded-full bg-white shadow transition-transform" : "block h-9 w-9 translate-x-0 rounded-full bg-white shadow transition-transform"} />
                </button>
              </div>
              {shareError && <p className="mt-2 text-xs text-amber-200" role="alert">{shareError}</p>}
              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                {activeShare ? (
                  <button type="button" onClick={() => void copyTrackingLink(activeShare)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-white px-3 text-xs font-extrabold text-[#214a35] hover:bg-[#edf6ef]">
                    <Copy size={15} /> {copiedBooking === activeShare.booking_id ? "Tracking Link Copied" : "Copy Passenger Tracking Link"}
                  </button>
                ) : (
                  <span className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-white/15 px-3 text-center text-xs text-[#d2e1d7]">No passenger tracking link has been created yet</span>
                )}
                <span className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 px-3 text-xs text-[#d2e1d7]">{activeConfirmed.length} confirmed passenger(s)</span>
              </div>
            </div>
            <div className="flex flex-col gap-2 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#d2e1d7]">{active.status === "in_progress" ? "Trip is in progress. Complete it when all passengers have arrived." : "You can start within 30 minutes of the scheduled departure."}</p>
              {active.status === "in_progress" ? (
                <button type="button" disabled={busy} onClick={() => { if (window.confirm("Mark this trip as completed? This will close the departure for passengers.")) onComplete(active.id); }} className="min-h-11 rounded-xl bg-[#f0b45b] px-5 text-sm font-extrabold text-[#38240c] hover:bg-[#f6c579] disabled:opacity-50">Complete Trip</button>
              ) : (
                <button type="button" disabled={busy || new Date(active.depart_at).getTime() > Date.now() + 30 * 60 * 1000} onClick={() => onStart(active.id)} className="min-h-11 rounded-xl bg-[#f0b45b] px-5 text-sm font-extrabold text-[#38240c] hover:bg-[#f6c579] disabled:opacity-50">Start Trip</button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[#d7e0d6] bg-white p-5 text-center">
          <p className="font-bold text-[#294b39]">No upcoming departure is scheduled</p>
          <p className="mt-1 text-sm text-[#748077]">Publish a trip to start receiving passenger requests.</p>
          <button type="button" onClick={onPublish} disabled={!verified} className="mt-3 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white disabled:opacity-50"><Plus size={16} /> Publish a trip</button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#e3e9e1] bg-white shadow-sm">
        <div role="tablist" aria-label="Driver trip management" className="grid grid-cols-3 border-b border-[#edf0eb] p-1.5">
          {([
            ["requests", "Requests", pending.length],
            ["passengers", "Passengers", confirmed.length],
            ["trips", "My Trips", listings.length],
          ] as const).map(([value, label, count]) => (
            <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)} className={tab === value ? "flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#edf5ec] px-2 text-xs font-extrabold text-[#28543a] sm:text-sm" : "flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-xs font-bold text-[#77847a] hover:bg-[#f7f8f5] sm:text-sm"}>
              {label}<span className={tab === value ? "rounded-full bg-[#28543a] px-2 py-0.5 text-[10px] text-white" : "rounded-full bg-[#edf0eb] px-2 py-0.5 text-[10px] text-[#536157]"}>{count}</span>
            </button>
          ))}
        </div>
        <div className="space-y-3 p-3 sm:p-5">
          {tab === "requests" && (pending.length ? pending.map((booking) => {
            const person = manifestById.get(booking.id);
            const vehicle = vehicleById.get(listings.find((x) => x.id === booking.listing_id)?.vehicle_id ?? "");
            const wholeTaxi = Boolean(vehicle && booking.seats >= vehicle.seat_capacity);
            return (
              <article key={booking.id} className="rounded-xl border border-[#e8ece6] p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><h3 className="font-extrabold text-[#233b2e]">{person?.passenger_name || "BOOKA passenger"}</h3><p className="mt-1 text-xs text-[#77847a]">{wholeTaxi ? "Whole Taxi" : booking.seats + " seat(s)"} · {booking.reference}</p></div>
                  <span className={booking.payment_method === "cash" ? "rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800" : "rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800"}>{booking.payment_method === "cash" ? "Cash" : "Paystack"}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button type="button" disabled={busy} onClick={() => respond(booking.id, "accepted")} aria-busy={responding === booking.id && busy} className="min-h-11 rounded-xl bg-emerald-600 px-3 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50">{responding === booking.id && busy ? <span className="inline-flex items-center gap-2"><LoaderCircle size={15} className="animate-spin" /> Accepting…</span> : "Accept"}</button>
                  <button type="button" disabled={busy} onClick={() => respond(booking.id, "rejected")} aria-busy={responding === booking.id && busy} className="min-h-11 rounded-xl border border-red-200 bg-white px-3 text-sm font-extrabold text-red-700 hover:bg-red-50 disabled:opacity-50">{responding === booking.id && busy ? <span className="inline-flex items-center gap-2"><LoaderCircle size={15} className="animate-spin" /> Declining…</span> : "Decline"}</button>
                </div>
              </article>
            );
          }) : <div className="rounded-xl bg-[#f7f8f5] p-5 text-center"><Users className="mx-auto text-[#8a978d]" size={24} /><p className="mt-2 font-bold text-[#304b39]">No pending booking requests right now</p><p className="mt-1 text-sm text-[#748077]">When passengers request seats, they’ll appear here.</p><button type="button" onClick={onPublish} className="mt-3 min-h-11 rounded-xl border border-[#cddbcf] bg-white px-4 text-sm font-bold text-[#28543a]">Publish a trip to share</button></div>)}

          {tab === "passengers" && (confirmed.length ? confirmed.map((booking) => (
            <article key={booking.booking_id} className="flex flex-col gap-2 rounded-xl border border-[#e8ece6] p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
              <div className="min-w-0"><h3 className="font-extrabold text-[#233b2e]">{booking.passenger_name}</h3><p className="mt-1 text-xs text-[#77847a]">{booking.seats} seat(s) · {booking.booking_reference}</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <span className={booking.payment_method === "cash" && !booking.cash_paid ? "rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800" : "rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700"}>
                  {booking.payment_method === "cash" ? booking.cash_paid ? "Cash received" : "Pay Cash on Boarding" : booking.payment_status === "confirmed" ? "Paid via Paystack" : "Awaiting Payment"}
                </span>
                {booking.passenger_phone && <a href={"tel:" + booking.passenger_phone} aria-label={"Call " + booking.passenger_name} className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-[#dce5dc] text-[#28543a] hover:bg-[#f4f8f3]"><Phone size={17} /></a>}
                {booking.payment_method === "cash" && !booking.cash_paid && <button type="button" disabled={busy} onClick={() => onCashReceived(booking.booking_id)} className="min-h-11 rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white disabled:opacity-50">Mark cash received</button>}
                {booking.active_share_token && <button type="button" onClick={() => void copyTrackingLink(booking)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#dce5dc] px-3 text-xs font-bold text-[#28543a]"><Copy size={14} /> {copiedBooking === booking.booking_id ? "Copied" : "Copy tracking link"}</button>}
              </div>
            </article>
          )) : <div className="rounded-xl bg-[#f7f8f5] p-5 text-center"><Users className="mx-auto text-[#8a978d]" size={24} /><p className="mt-2 font-bold text-[#304b39]">No confirmed passengers yet</p><p className="mt-1 text-sm text-[#748077]">Accepted passenger bookings will appear here.</p></div>)}

          {tab === "trips" && (listings.length ? listings.map((listing) => {
            const route = routeById.get(listing.route_id);
            const vehicle = vehicleById.get(listing.vehicle_id);
            const count = manifest.filter((row) => row.booking_status === "accepted" && bookings.some((booking) => booking.id === row.booking_id && booking.listing_id === listing.id)).reduce((sum, row) => sum + row.seats, 0);
            const max = vehicle?.seat_capacity ?? 0;
            const hasActiveRequests = bookings.some((booking) => booking.listing_id === listing.id && (booking.status === "requested" || booking.status === "accepted"));
            const canEdit = listing.status === "scheduled" && new Date(listing.depart_at).getTime() > Date.now();
            return (
              <article key={listing.id} className="rounded-xl border border-[#e8ece6] p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-extrabold text-[#233b2e]">{route ? route.pickup + " → " + route.destination : "BOOKA route"}</h3><p className="mt-1 text-xs text-[#77847a]">{dateLabel(listing.depart_at)} · R{listing.fare.toFixed(2)} per seat</p><p className="mt-1 text-xs font-bold text-[#52715a]">{associationName}</p></div><span className="rounded-full bg-[#f0f3ef] px-3 py-1 text-xs font-bold capitalize text-[#536157]">{listing.status.replace("_", " ")}</span></div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#edf0eb]"><div className="h-full rounded-full bg-[#4b9460]" style={{ width: (max > 0 ? Math.min(100, count / max * 100) : 0) + "%" }} /></div>
                <p className="mt-2 text-xs text-[#77847a]">{max > 0 ? count + " / " + max + " seats filled" : count + " seats confirmed"}</p>
                {canEdit && <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busy || hasActiveRequests} onClick={() => editingId === listing.id ? setEditingId(null) : beginEdit(listing)} className="min-h-11 rounded-xl border border-[#cddbcf] px-4 text-xs font-bold text-[#28543a] disabled:opacity-40"> {editingId === listing.id ? "Close editor" : "Edit trip"}</button>
                  <button type="button" disabled={busy} onClick={() => { if (window.confirm("Cancel this departure? Trips with confirmed passengers or active payments must be handled by support first.")) onCancel(listing.id); }} className="min-h-11 rounded-xl border border-red-200 px-4 text-xs font-bold text-red-700 hover:bg-red-50 disabled:opacity-50">Cancel trip</button>
                </div>}
                {editingId === listing.id && <form className="mt-3 grid gap-3 rounded-xl bg-[#f7f8f5] p-3" onSubmit={(event) => { event.preventDefault(); if (!editRoute || !editDeparture || !Number.isFinite(Number(editFare))) return; onEdit(listing.id, editRoute, editDeparture, Number(editFare)); setEditingId(null); }}>
                  <label className="grid gap-1 text-xs font-bold text-[#526158]">Association route<select value={editRoute} onChange={(event) => setEditRoute(event.target.value)} className="min-h-11 rounded-lg border border-[#dce5dc] bg-white px-3 text-sm">{routes.map((row) => <option key={row.id} value={row.id}>{row.pickup} → {row.destination}</option>)}</select></label>
                  <label className="grid gap-1 text-xs font-bold text-[#526158]">Departure date and time<input type="datetime-local" min={new Date(Date.now()+60000).toISOString().slice(0,16)} value={editDeparture} onChange={(event) => setEditDeparture(event.target.value)} required className="min-h-11 rounded-lg border border-[#dce5dc] bg-white px-3 text-sm" /></label>
                  <label className="grid gap-1 text-xs font-bold text-[#526158]">Fare per seat (R)<input type="number" min="0" step="0.50" value={editFare} onChange={(event) => setEditFare(event.target.value)} required className="min-h-11 rounded-lg border border-[#dce5dc] bg-white px-3 text-sm" /></label>
                  {hasActiveRequests && <p className="text-xs text-amber-800">This trip has active passenger requests and cannot be edited.</p>}
                  <button type="submit" disabled={busy || hasActiveRequests} className="min-h-11 rounded-xl bg-[#284e3d] px-4 text-sm font-extrabold text-white disabled:opacity-50">Save trip changes</button>
                </form>}
              </article>
            );
          }) : <div className="rounded-xl bg-[#f7f8f5] p-5 text-center"><p className="font-bold text-[#304b39]">You haven’t published any trips yet</p><button type="button" onClick={onPublish} disabled={!verified} className="mt-3 min-h-11 rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white disabled:opacity-50">Publish your first trip</button></div>)}
        </div>
      </div>
    </section>
  );
}
