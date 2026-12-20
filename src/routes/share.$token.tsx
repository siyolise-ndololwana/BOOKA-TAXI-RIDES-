import { useCallback, useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { AlertTriangle, MapPin, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
export const Route = createFileRoute("/share/$token")({
  head: () => ({ meta: [{ title: "Shared BOOKA trip" }] }),
  component: SharedTripPage,
});
type SharedTrip = {
  booking_reference: string;
  booking_status: string;
  pickup: string;
  destination: string;
  departure_at: string;
  vehicle_registration: string;
  driver_name: string;
  expires_at: string;
  last_location: { latitude: number; longitude: number; recorded_at: string } | null;
};
function SharedTripPage() {
  const { token } = Route.useParams();
  const [trip, setTrip] = useState<SharedTrip | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      const { data, error: e } = await supabase.rpc("get_shared_trip", { p_token: token });
      if (e) throw e;
      setTrip(data as unknown as SharedTrip | null);
      setError(data ? "" : "This trip link has expired, been revoked or is no longer active.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "This trip link is unavailable.");
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), 15000);
    return () => window.clearInterval(interval);
  }, [refresh]);
  return (
    <main className="min-h-screen bg-[#f8f8f4] px-4 py-8 text-[#17231f]">
      <section className="mx-auto max-w-lg">
        <Link to="/" className="text-sm font-extrabold text-[#284e3d]">
          BOOKA.
        </Link>
        <div className="mt-6 rounded-3xl border border-[#e5e9e3] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-[#284e3d]">
            <ShieldCheck size={20} />
            <span className="text-xs font-extrabold tracking-[.16em]">PRIVATE TRIP SHARE</span>
          </div>
          <h1 className="mt-3 text-2xl font-extrabold">Trip details</h1>
          {loading ? (
            <p className="mt-5 text-sm text-[#748077]">Loading secure trip details…</p>
          ) : error ? (
            <div className="mt-5 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
              <AlertTriangle size={18} className="mb-2" />
              {error}
            </div>
          ) : (
            trip && (
              <>
                <div className="mt-5 rounded-2xl bg-[#f5f7f3] p-4">
                  <p className="text-xs font-bold text-[#78847b]">ROUTE</p>
                  <p className="mt-2 text-lg font-extrabold">
                    {trip.pickup} → {trip.destination}
                  </p>
                  <p className="mt-3 text-sm text-[#68756c]">
                    Departure: {new Date(trip.departure_at).toLocaleString("en-ZA")}
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#e5e9e3] p-3">
                    <p className="text-[10px] font-bold text-[#879188]">BOOKING</p>
                    <p className="mt-1 text-sm font-bold">{trip.booking_reference}</p>
                    <p className="mt-1 text-xs capitalize text-[#68756c]">{trip.booking_status}</p>
                  </div>
                  <div className="rounded-xl border border-[#e5e9e3] p-3">
                    <p className="text-[10px] font-bold text-[#879188]">DRIVER / VEHICLE</p>
                    <p className="mt-1 text-sm font-bold">{trip.driver_name}</p>
                    <p className="mt-1 text-xs text-[#68756c]">{trip.vehicle_registration}</p>
                  </div>
                </div>
                <div className="mt-4 rounded-xl border border-[#e5e9e3] p-4">
                  <div className="flex items-center gap-2 font-bold">
                    <MapPin size={17} />
                    Driver location
                  </div>
                  {trip.last_location ? (
                    <>
                      <p className="mt-2 text-sm text-[#68756c]">
                        Last update:{" "}
                        {new Date(trip.last_location.recorded_at).toLocaleTimeString("en-ZA")}
                      </p>
                      <a
                        className="mt-3 inline-flex rounded-xl bg-[#284e3d] px-4 py-3 text-sm font-bold text-white"
                        target="_blank"
                        rel="noreferrer"
                        href={`https://www.openstreetmap.org/?mlat=${trip.last_location.latitude}&mlon=${trip.last_location.longitude}#map=16/${trip.last_location.latitude}/${trip.last_location.longitude}`}
                      >
                        View last known location
                      </a>
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-[#748077]">
                      The driver has not started location sharing, or the last update is older than
                      ten minutes.
                    </p>
                  )}
                </div>
                <p className="mt-4 text-xs leading-5 text-[#879188]">
                  This private link refreshes trip status every 15 seconds. Location is shown only
                  when the assigned driver has actively enabled sharing. The link expires{" "}
                  {new Date(trip.expires_at).toLocaleString("en-ZA")}.
                </p>
              </>
            )
          )}
        </div>
        <p className="mt-5 text-center text-xs text-[#879188]">
          If there is an emergency, call your local emergency services. BOOKA is not an emergency
          dispatch service.
        </p>
      </section>
    </main>
  );
}
