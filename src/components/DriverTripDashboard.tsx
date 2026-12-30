import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { CheckCircle2, Clock3, MapPin, Plus, Users } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Driver = Tables<"drivers">;
type Listing = Tables<"listings">;
type Booking = Tables<"bookings">;
type RouteRow = Tables<"routes">;
type Vehicle = Tables<"vehicles">;

type Props = {
  driver: Driver;
  associationName: string;
  listings: Listing[];
  bookings: Booking[];
  routes: RouteRow[];
  vehicles: Vehicle[];
  passengerNames: Record<string, string>;
  busy: boolean;
  onRespond: (id: string, decision: "accepted" | "rejected") => void;
  onCashReceived: (id: string) => void;
  onComplete: (id: string) => void;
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

export function DriverTripDashboard({
  driver,
  associationName,
  listings,
  bookings,
  routes,
  vehicles,
  passengerNames,
  busy,
  onRespond,
  onCashReceived,
  onComplete,
  onPublish,
}: Props) {
  const [tab, setTab] = useState<Tab>("requests");
  const [responding, setResponding] = useState<string | null>(null);
  const routeById = useMemo(() => new Map(routes.map((route) => [route.id, route])), [routes]);
  const vehicleById = useMemo(() => new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])), [vehicles]);
  const now = Date.now();
  const upcoming = listings
    .filter((listing) => listing.status === "scheduled" && new Date(listing.depart_at).getTime() >= now)
    .sort((a, b) => a.depart_at.localeCompare(b.depart_at));
  const active = upcoming[0];
  const pending = bookings.filter((booking) => booking.status === "requested");
  const confirmed = bookings.filter((booking) => booking.status === "accepted");
  const confirmedForActive = active ? confirmed.filter((booking) => booking.listing_id === active.id) : confirmed;
  const activeVehicle = active ? vehicleById.get(active.vehicle_id) : undefined;
  const activeRoute = active ? routeById.get(active.route_id) : undefined;
  const filled = active ? confirmed.filter((booking) => booking.listing_id === active.id).reduce((sum, booking) => sum + booking.seats, 0) : 0;
  const capacity = activeVehicle?.seat_capacity ?? 0;
  const fullTaxi = capacity > 0 && filled >= capacity;
  const fillPercent = capacity > 0 ? Math.min(100, (filled / capacity) * 100) : 0;
  const verified = driver.verification_status === "verified";

  function respond(id: string, decision: "accepted" | "rejected") {
    setResponding(id);
    onRespond(id, decision);
    window.setTimeout(() => setResponding((current) => current === id ? null : current), 1200);
  }

  return (
    <section className="mx-auto mb-5 w-full max-w-5xl space-y-4 px-4 sm:px-6">
      <div className="rounded-2xl border border-[#e4eae3] bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={verified ? "inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-extrabold text-emerald-700" : "inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-extrabold text-amber-800"}>
                {verified ? <CheckCircle2 size={14} /> : <Clock3 size={14} />}
                {verified ? "Verified Driver" : driver.verification_status === "rejected" ? "Action Required" : "Pending Review"}
              </span>
              <span className="rounded-full bg-[#f3f5f1] px-3 py-1 text-xs font-bold text-[#526158]">
                {associationName || "Association not assigned"}
              </span>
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
            <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold text-[#d8eee0]">Scheduled</span>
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
            <div className="flex flex-col gap-2 sm:flex-row">
              <Link to="/driver-location" className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-white px-4 text-sm font-extrabold text-[#214a35] hover:bg-[#edf6ef]">
                <MapPin size={17} /> Manage Live Location Sharing
              </Link>
              <span className="inline-flex min-h-11 items-center justify-center rounded-xl border border-white/20 px-4 text-xs font-semibold text-[#d2e1d7]">Passenger tracking links are created by passengers</span>
            </div>
            <div className="flex flex-col gap-2 border-t border-white/10 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-[#d2e1d7]">Trip completion is available after departure. Confirm before closing the trip.</p>
              <button type="button" disabled={busy} onClick={() => { if (window.confirm("Mark this trip as completed? This will close the departure for passengers.")) onComplete(active.id); }} className="min-h-11 rounded-xl bg-[#f0b45b] px-5 text-sm font-extrabold text-[#38240c] hover:bg-[#f6c579] disabled:opacity-50">Complete Trip</button>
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
          {tab === "requests" && (pending.length ? pending.map((booking) => (
            <article key={booking.id} className="rounded-xl border border-[#e8ece6] p-3 sm:p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div><h3 className="font-extrabold text-[#233b2e]">{passengerNames[booking.passenger_profile_id] || "BOOKA passenger"}</h3><p className="mt-1 text-xs text-[#77847a]">{booking.seats >= (vehicleById.get(listings.find((x) => x.id === booking.listing_id)?.vehicle_id ?? "")?.seat_capacity ?? Number.MAX_SAFE_INTEGER) ? "Whole Taxi" : booking.seats + " seat(s)"} · {booking.reference}</p></div>
                <span className={booking.payment_method === "cash" ? "rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800" : "rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800"}>{booking.payment_method === "cash" ? "Cash" : "Paystack"}</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button type="button" disabled={busy} onClick={() => respond(booking.id, "accepted")} aria-busy={responding === booking.id && busy} className="min-h-11 rounded-xl bg-emerald-600 px-3 text-sm font-extrabold text-white hover:bg-emerald-700 disabled:opacity-50">{responding === booking.id && busy ? "Accepting…" : "Accept"}</button>
                <button type="button" disabled={busy} onClick={() => respond(booking.id, "rejected")} aria-busy={responding === booking.id && busy} className="min-h-11 rounded-xl border border-red-200 bg-white px-3 text-sm font-extrabold text-red-700 hover:bg-red-50 disabled:opacity-50">{responding === booking.id && busy ? "Declining…" : "Decline"}</button>
              </div>
            </article>
          )) : <div className="rounded-xl bg-[#f7f8f5] p-5 text-center"><Users className="mx-auto text-[#8a978d]" size={24} /><p className="mt-2 font-bold text-[#304b39]">No pending booking requests right now</p><p className="mt-1 text-sm text-[#748077]">When passengers request seats, they’ll appear here.</p><button type="button" onClick={onPublish} className="mt-3 min-h-11 rounded-xl border border-[#cddbcf] bg-white px-4 text-sm font-bold text-[#28543a]">Publish a trip to share</button></div>)}
          {tab === "passengers" && (confirmedForActive.length ? confirmedForActive.map((booking) => (
            <article key={booking.id} className="flex flex-col gap-2 rounded-xl border border-[#e8ece6] p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
              <div><h3 className="font-extrabold text-[#233b2e]">{passengerNames[booking.passenger_profile_id] || "BOOKA passenger"}</h3><p className="mt-1 text-xs text-[#77847a]">{booking.seats} seat(s) · {booking.reference}</p></div>
              <span className={booking.payment_method === "cash" ? booking.cash_paid ? "w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700" : "w-fit rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800" : "w-fit rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800"}>{booking.payment_method === "cash" ? booking.cash_paid ? "Cash received" : "Pay Cash on Boarding" : "Paid via Paystack"}</span>
              {booking.payment_method === "cash" && !booking.cash_paid && <button type="button" disabled={busy} onClick={() => onCashReceived(booking.id)} className="min-h-11 w-fit rounded-xl bg-emerald-600 px-4 text-xs font-extrabold text-white disabled:opacity-50">Mark cash received</button>}
            </article>
          )) : <div className="rounded-xl bg-[#f7f8f5] p-5 text-center"><Users className="mx-auto text-[#8a978d]" size={24} /><p className="mt-2 font-bold text-[#304b39]">No confirmed passengers yet</p><p className="mt-1 text-sm text-[#748077]">Accepted passenger bookings will appear here.</p></div>)}
          {tab === "trips" && (listings.length ? listings.map((listing) => {
            const route = routeById.get(listing.route_id);
            const vehicle = vehicleById.get(listing.vehicle_id);
            const count = confirmed.filter((booking) => booking.listing_id === listing.id).reduce((sum, booking) => sum + booking.seats, 0);
            const max = vehicle?.seat_capacity ?? 0;
            return <article key={listing.id} className="rounded-xl border border-[#e8ece6] p-3 sm:p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-extrabold text-[#233b2e]">{route ? route.pickup + " → " + route.destination : "BOOKA route"}</h3><p className="mt-1 text-xs text-[#77847a]">{dateLabel(listing.depart_at)} · R{listing.fare.toFixed(2)} per seat</p><p className="mt-1 text-xs font-bold text-[#52715a]">{associationName}</p></div><span className="rounded-full bg-[#f0f3ef] px-3 py-1 text-xs font-bold capitalize text-[#536157]">{listing.status}</span></div><div className="mt-3 h-2 overflow-hidden rounded-full bg-[#edf0eb]"><div className="h-full rounded-full bg-[#4b9460]" style={{ width: (max > 0 ? Math.min(100, count / max * 100) : 0) + "%" }} /></div><p className="mt-2 text-xs text-[#77847a]">{max > 0 ? count + " / " + max + " seats filled" : count + " seats confirmed"}</p></article>;
          }) : <div className="rounded-xl bg-[#f7f8f5] p-5 text-center"><p className="font-bold text-[#304b39]">You haven’t published any trips yet</p><button type="button" onClick={onPublish} disabled={!verified} className="mt-3 min-h-11 rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white disabled:opacity-50">Publish your first trip</button></div>)}
        </div>
      </div>
    </section>
  );
}
