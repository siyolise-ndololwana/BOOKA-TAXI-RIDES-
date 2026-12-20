import { useCallback, useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  LoaderCircle,
  MapPin,
  Save,
  Star,
  UserRound,
  X,
  Ban,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { isReviewableBooking } from "@/lib/booka-validation";

export const Route = createFileRoute("/my-bookings")({
  head: () => ({
    meta: [
      { title: "My BOOKA account" },
      {
        name: "description",
        content: "Manage your BOOKA passenger profile, bookings and saved pick-up places.",
      },
    ],
  }),
  component: PassengerAccount,
});

type Booking = Tables<"bookings">;
type SavedPickup = Tables<"saved_pickups">;
type Profile = Pick<
  Tables<"profiles">,
  "id" | "display_name" | "avatar_url" | "is_demo" | "created_at" | "updated_at"
>;
type Review = Tables<"reviews">;
type Listing = Tables<"listings">;
type Vehicle = Tables<"vehicles">;
type Driver = Tables<"drivers">;
type RouteRow = Tables<"routes">;
type BookingView = Booking & {
  listing: Listing | null;
  route: RouteRow | null;
  vehicle: Vehicle | null;
  driver: Driver | null;
};

export function PassengerAccount() {
  const [userId, setUserId] = useState("");
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bookings, setBookings] = useState<BookingView[]>([]);
  const [saved, setSaved] = useState<SavedPickup[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [name, setName] = useState("");
  const [pickup, setPickup] = useState({ label: "", address: "" });
  const [reviewDraft, setReviewDraft] = useState({ bookingId: "", rating: 5, comment: "" });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!auth.user) {
        setUserId("");
        setProfile(null);
        setBookings([]);
        setSaved([]);
        setReviews([]);
        return;
      }
      const uid = auth.user.id;
      setUserId(uid);
      const [
        { data: p, error: pe },
        { data: b, error: be },
        { data: s, error: se },
        { data: r, error: re },
      ] = await Promise.all([
        supabase
          .from("profiles")
          .select("id,display_name,avatar_url,is_demo,created_at,updated_at")
          .eq("id", uid)
          .maybeSingle(),
        supabase
          .from("bookings")
          .select("*")
          .eq("passenger_profile_id", uid)
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("saved_pickups")
          .select("*")
          .eq("profile_id", uid)
          .order("created_at", { ascending: false }),
        supabase
          .from("reviews")
          .select("*")
          .eq("passenger_profile_id", uid)
          .order("created_at", { ascending: false }),
      ]);
      if (pe) throw pe;
      if (be) throw be;
      if (se) throw se;
      if (re) throw re;
      setProfile(p);
      setName(p?.display_name ?? "");
      setSaved(s ?? []);
      setReviews(r ?? []);
      const bookingRows = b ?? [];
      const listingIds = [...new Set(bookingRows.map((x) => x.listing_id))];
      if (!listingIds.length) {
        setBookings([]);
        return;
      }
      const { data: ls, error: le } = await supabase
        .from("listings")
        .select("*")
        .in("id", listingIds);
      if (le) throw le;
      const listingRows = ls ?? [];
      const routeIds = [...new Set(listingRows.map((x) => x.route_id))];
      const vehicleIds = [...new Set(listingRows.map((x) => x.vehicle_id))];
      let routeRows: RouteRow[] = [];
      if (routeIds.length) {
        const result = await supabase.from("routes").select("*").in("id", routeIds);
        if (result.error) throw result.error;
        routeRows = result.data ?? [];
      }
      let vehicleRows: Vehicle[] = [];
      if (vehicleIds.length) {
        const result = await supabase.from("vehicles").select("*").in("id", vehicleIds);
        if (result.error) throw result.error;
        vehicleRows = result.data ?? [];
      }
      const driverIds = [...new Set(vehicleRows.map((x) => x.driver_profile_id))];
      let driverRows: Driver[] = [];
      if (driverIds.length) {
        const result = await supabase.from("drivers").select("*").in("profile_id", driverIds);
        if (result.error) throw result.error;
        driverRows = result.data ?? [];
      }
      const listingMap = new Map(listingRows.map((x) => [x.id, x]));
      const routeMap = new Map(routeRows.map((x) => [x.id, x]));
      const vehicleMap = new Map(vehicleRows.map((x) => [x.id, x]));
      const driverMap = new Map(driverRows.map((x) => [x.profile_id, x]));
      setBookings(
        bookingRows.map((x) => {
          const listing = listingMap.get(x.listing_id) ?? null;
          const vehicle = listing ? (vehicleMap.get(listing.vehicle_id) ?? null) : null;
          return {
            ...x,
            listing,
            route: listing ? (routeMap.get(listing.route_id) ?? null) : null,
            vehicle,
            driver: vehicle ? (driverMap.get(vehicle.driver_profile_id) ?? null) : null,
          };
        }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "We couldn't load your passenger account.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function saveProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: e1 } = await supabase
        .from("profiles")
        .update({ display_name: name.trim() })
        .eq("id", profile.id);
      if (e1) throw e1;
      setMessage("Your passenger profile has been updated.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Profile update failed.");
    } finally {
      setSaving(false);
    }
  }
  async function addPickup(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: e1 } = await supabase
        .from("saved_pickups")
        .insert({ profile_id: userId, label: pickup.label.trim(), address: pickup.address.trim() });
      if (e1) throw e1;
      setPickup({ label: "", address: "" });
      setMessage("Saved pick-up location added.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save this pick-up.");
    } finally {
      setSaving(false);
    }
  }
  async function removePickup(id: string) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: e1 } = await supabase.from("saved_pickups").delete().eq("id", id);
      if (e1) throw e1;
      setSaved((v) => v.filter((x) => x.id !== id));
      setMessage("Saved location removed.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove this location.");
    } finally {
      setSaving(false);
    }
  }
  async function cancelBooking(bookingId: string) {
    if (
      !window.confirm(
        "Cancel this booking? If a payment was taken, any refund will be processed separately.",
      )
    )
      return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { data, error: e1 } = await supabase.rpc("cancel_booking", { p_booking_id: bookingId });
      if (e1) throw e1;
      const result = data as { refund_status?: string } | null;
      if (result?.refund_status === "pending") {
        const { data: payment, error: paymentError } = await supabase
          .from("payments")
          .select("provider")
          .eq("booking_id", bookingId)
          .maybeSingle();
        if (paymentError) throw paymentError;
        if (payment?.provider === "paystack") {
          const { data: refundData, error: refundError } = await supabase.functions.invoke(
            "paystack-refund",
            { body: { booking_id: bookingId } },
          );
          if (refundError)
            setMessage(
              "Booking cancelled. The refund remains pending because Paystack could not be reached. Please contact BOOKA support before retrying.",
            );
          else
            setMessage(
              refundData?.status === "completed"
                ? "Booking cancelled and refund processed."
                : "Booking cancelled. Your Paystack refund has been submitted and is awaiting processing.",
            );
        } else setMessage("Booking cancelled. A refund is pending manual review.");
      } else setMessage("Your booking has been cancelled.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not cancel this booking.");
    } finally {
      setSaving(false);
    }
  }
  async function submitReview(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const booking = bookings.find((x) => x.id === reviewDraft.bookingId);
    if (!booking || !booking.driver) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const { error: e1 } = await supabase.from("reviews").insert({
        booking_id: booking.id,
        passenger_profile_id: userId,
        driver_profile_id: booking.driver.profile_id,
        rating: reviewDraft.rating,
        comment: reviewDraft.comment.trim() || null,
      });
      if (e1) throw e1;
      setReviewDraft({ bookingId: "", rating: 5, comment: "" });
      setMessage("Thank you. Your trip review has been submitted.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not submit your review.");
    } finally {
      setSaving(false);
    }
  }

  const reviewedIds = new Set(reviews.map((x) => x.booking_id));
  const reviewable = bookings.filter((x) =>
    isReviewableBooking(x.status, x.listing?.status, Boolean(x.driver), reviewedIds.has(x.id)),
  );
  const statusLabel = (status: string) => status.replaceAll("_", " ");
  const dateLabel = (value: string) =>
    new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeStyle: "short" }).format(
      new Date(value),
    );

  return (
    <main className="passenger-shell">
      <header className="driver-header">
        <Link to="/" className="driver-back">
          <ArrowLeft size={17} /> BOOKA
        </Link>
        <span>PASSENGER ACCOUNT</span>
      </header>
      <section className="driver-hero">
        <span className="driver-kicker">YOUR BOOKA ACCOUNT</span>
        <h1>Your journeys.</h1>
        <p>Keep track of requests, manage your details and save the places you travel from most.</p>
      </section>
      {error && (
        <div className="driver-alert driver-error" role="alert">
          {error}
        </div>
      )}
      {message && (
        <div className="driver-alert" role="status">
          {message}
        </div>
      )}
      {loading ? (
        <div className="driver-loading">
          <LoaderCircle className="spin" size={22} /> Loading your account…
        </div>
      ) : !userId ? (
        <section className="driver-panel">
          <h2>Sign in to see your bookings</h2>
          <p>Your bookings and saved locations are private to your passenger account.</p>
          <Link to="/" className="driver-primary">
            Go to BOOKA sign in
          </Link>
        </section>
      ) : (
        <>
          <section className="driver-panel">
            <div className="driver-panel-heading">
              <UserRound />
              <div>
                <h2>Passenger profile</h2>
                <p>Your display name is shown to the service where permitted.</p>
              </div>
            </div>
            <form className="driver-form passenger-profile-form" onSubmit={saveProfile}>
              <label>
                Display name
                <input
                  required
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </label>
              <button className="driver-primary" disabled={saving || !name.trim()}>
                <Save size={16} /> Save profile
              </button>
            </form>
          </section>
          <section className="driver-panel">
            <div className="driver-panel-heading">
              <CalendarDays />
              <div>
                <h2>My bookings</h2>
                <p>Requests, confirmations and completed journeys.</p>
              </div>
            </div>
            <div className="driver-list">
              {bookings.map((b) => (
                <article className="driver-list-item passenger-booking" key={b.id}>
                  <div>
                    <strong>
                      {b.route ? b.route.pickup + " → " + b.route.destination : "BOOKA journey"} ·{" "}
                      {b.seats} seat(s)
                    </strong>
                    <span>
                      {b.reference} ·{" "}
                      {b.listing ? dateLabel(b.listing.depart_at) : dateLabel(b.created_at)}
                    </span>
                    <small>
                      {b.vehicle ? b.vehicle.make + " " + b.vehicle.model : "Taxi"}
                      {b.driver
                        ? " · Driver verification: " + statusLabel(b.driver.verification_status)
                        : ""}
                    </small>
                    <small>
                      {b.payment_method === "cash"
                        ? b.cash_paid
                          ? "Cash fare received"
                          : "Cash fare due to driver"
                        : "Online payment"}
                    </small>
                  </div>
                  <div className="passenger-booking-actions">
                    <span className={"passenger-status status-" + b.status}>
                      {statusLabel(b.status)}
                    </span>
                    {(b.status === "requested" || b.status === "accepted") &&
                      b.listing &&
                      new Date(b.listing.depart_at) > new Date() && (
                        <button
                          className="driver-secondary danger"
                          disabled={saving}
                          onClick={() => void cancelBooking(b.id)}
                        >
                          <Ban size={14} /> Cancel booking
                        </button>
                      )}
                  </div>
                </article>
              ))}
              {!bookings.length && (
                <p className="driver-empty">No bookings yet. Search for a ride to get started.</p>
              )}
            </div>
          </section>
          <section className="driver-panel">
            <div className="driver-panel-heading">
              <Bookmark />
              <div>
                <h2>Saved pick-up places</h2>
                <p>Store common addresses for quicker trip planning.</p>
              </div>
            </div>
            <form className="driver-form passenger-pickup-form" onSubmit={addPickup}>
              <label>
                Label
                <input
                  required
                  maxLength={40}
                  value={pickup.label}
                  onChange={(e) => setPickup({ ...pickup, label: e.target.value })}
                  placeholder="Home, work, campus…"
                />
              </label>
              <label>
                Address
                <input
                  required
                  maxLength={240}
                  value={pickup.address}
                  onChange={(e) => setPickup({ ...pickup, address: e.target.value })}
                  placeholder="Street, suburb or landmark"
                />
              </label>
              <button className="driver-primary" disabled={saving}>
                <PlusIcon /> Save location
              </button>
            </form>
            <div className="driver-list">
              {saved.map((x) => (
                <article className="driver-list-item" key={x.id}>
                  <div>
                    <strong>
                      <MapPin size={13} /> {x.label}
                    </strong>
                    <span>{x.address}</span>
                  </div>
                  <button
                    className="driver-secondary danger"
                    disabled={saving}
                    onClick={() => removePickup(x.id)}
                  >
                    <X size={14} /> Remove
                  </button>
                </article>
              ))}
              {!saved.length && <p className="driver-empty">No saved locations yet.</p>}
            </div>
          </section>
          <section className="driver-panel">
            <div className="driver-panel-heading">
              <Star />
              <div>
                <h2>Rate a completed trip</h2>
                <p>Reviews help passengers make informed choices.</p>
              </div>
            </div>
            {reviewable.length ? (
              <form className="driver-form passenger-review-form" onSubmit={submitReview}>
                <label>
                  Completed journey
                  <select
                    required
                    value={reviewDraft.bookingId}
                    onChange={(e) => setReviewDraft({ ...reviewDraft, bookingId: e.target.value })}
                  >
                    <option value="">Choose a trip</option>
                    {reviewable.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.reference} · {b.route?.pickup ?? "Pickup"} →{" "}
                        {b.route?.destination ?? "Destination"}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Rating
                  <select
                    value={reviewDraft.rating}
                    onChange={(e) =>
                      setReviewDraft({ ...reviewDraft, rating: Number(e.target.value) })
                    }
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} star{n === 1 ? "" : "s"}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Comment (optional)
                  <textarea
                    maxLength={500}
                    rows={3}
                    value={reviewDraft.comment}
                    onChange={(e) => setReviewDraft({ ...reviewDraft, comment: e.target.value })}
                    placeholder="Share a helpful note about your trip."
                  />
                </label>
                <button className="driver-primary" disabled={saving || !reviewDraft.bookingId}>
                  <Star size={16} /> Submit review
                </button>
              </form>
            ) : (
              <p className="driver-empty">
                Reviews become available after a driver marks your accepted booking as completed.
              </p>
            )}
            {reviews.length > 0 && (
              <div className="driver-list">
                {reviews.map((r) => (
                  <article className="driver-list-item" key={r.id}>
                    <div>
                      <strong>{r.rating} / 5 stars</strong>
                      <span>{r.comment || "No written comment"}</span>
                    </div>
                    <small>{dateLabel(r.created_at)}</small>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
      <footer className="driver-footer">BOOKA · Passenger account · Fort Beaufort pilot</footer>
    </main>
  );
}

function PlusIcon() {
  return <span aria-hidden="true">＋</span>;
}
