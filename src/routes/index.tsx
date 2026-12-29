import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownUp,
  ArrowRight,
  CalendarDays,
  CarFront,
  Check,
  ChevronDown,
  MapPin,
  Menu,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  BadgeCheck,
  WalletCards,
  Share2,
  SlidersHorizontal,
  Star,
  Users,
  X,
  LoaderCircle,
  Phone,
  LockKeyhole,
  LogOut,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import type { Session } from "@supabase/supabase-js";
import { isValidOtp, isValidPhoneNumber, validateRideSearch } from "@/lib/booka-validation";
import { LocationPicker } from "@/components/LocationPicker";
import { NotificationBell } from "@/components/NotificationBell";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BOOKA — Book a seat. Ride your route." },
      {
        name: "description",
        content: "Find and request verified taxi rides across the Eastern Cape.",
      },
    ],
  }),
  component: Index,
});

type Ride = Tables<"listing_availability">;
type BookingResult = {
  booking_id: string;
  reference: string;
  response_deadline: string;
  payment_id: string | null;
  seats: number;
  status: string;
};

function localDateString(date: Date) {
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export function Index() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [fromCoordinates, setFromCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [toCoordinates, setToCoordinates] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const [seats, setSeats] = useState(1);
  const [rideType, setRideType] = useState<"seat" | "group">("seat");
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "online">("cash");
  const [travelDate, setTravelDate] = useState(localDateString(new Date()));
  const [rides, setRides] = useState<Ride[]>([]);
  const [searched, setSearched] = useState(false);
  const [loadingRides, setLoadingRides] = useState(false);
  const [bookingLoading, setBookingLoading] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [authStep, setAuthStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [otp, setOtp] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [bookingResult, setBookingResult] = useState<BookingResult | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("signin") === "1") {
      setAuthOpen(true);
      window.history.replaceState({}, "", window.location.pathname + window.location.hash);
    }
  }, []);

  useEffect(() => {
    let active = true;
    let subscription: { unsubscribe: () => void } | undefined;
    try {
      const auth = supabase.auth.onAuthStateChange((_event, nextSession) => {
        if (active) setSession(nextSession);
      });
      subscription = auth.data.subscription;
      void supabase.auth
        .getSession()
        .then(({ data }) => {
          if (active) setSession(data.session);
        })
        .catch(() => {
          if (active)
            setError("BOOKA's backend is temporarily unavailable. Please try again shortly.");
        });
    } catch {
      setError("BOOKA's backend is temporarily unavailable. Please try again shortly.");
    }
    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, []);

  const visibleRides = useMemo(
    () =>
      rides.filter(
        (ride) =>
          ride.available_seats !== null &&
          ride.available_seats >= (rideType === "group" ? (ride.seat_capacity ?? 1) : seats),
      ),
    [rides, seats, rideType],
  );

  async function searchRides(preserveConfirmation = false) {
    setError("");
    if (!preserveConfirmation) setBookingResult(null);
    setNotice("");
    const validationError = validateRideSearch(from, to, travelDate);
    if (validationError) {
      setError(validationError);
      return;
    }
    setLoadingRides(true);
    setSearched(true);
    try {
      const start = new Date(`${travelDate}T00:00:00`);
      const end = new Date(start);
      end.setDate(end.getDate() + 1);
      const { data, error: queryError } = await supabase.rpc("search_booka_rides", {
        p_pickup_text: from.trim(),
        p_destination_text: to.trim(),
        ...(fromCoordinates
          ? {
              p_pickup_latitude: fromCoordinates.latitude,
              p_pickup_longitude: fromCoordinates.longitude,
            }
          : {}),
        ...(toCoordinates
          ? {
              p_destination_latitude: toCoordinates.latitude,
              p_destination_longitude: toCoordinates.longitude,
            }
          : {}),
        p_departure_start: start.toISOString(),
        p_departure_end: end.toISOString(),
        p_seats: rideType === "group" ? 1 : seats,
        p_radius_km: 20,
      });
      if (queryError) throw queryError;
      setRides(data ?? []);
      if (!data?.length)
        setNotice("No available rides match that route and date yet. Try another date or route.");
    } catch (err) {
      setRides([]);
      setError(err instanceof Error ? err.message : "We couldn't load rides. Please try again.");
    } finally {
      setLoadingRides(false);
    }
  }

  function swapLocations() {
    setFrom(to);
    setTo(from);
    setFromCoordinates(toCoordinates);
    setToCoordinates(fromCoordinates);
  }

  async function sendOtp() {
    setError("");
    if (!isValidPhoneNumber(phone)) {
      setError("Enter your phone number with country code, for example +27 82 123 4567.");
      return;
    }
    setAuthLoading(true);
    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({ phone: phone.trim() });
      if (otpError) throw otpError;
      setAuthStep("otp");
      setNotice("We've sent a verification code by SMS.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "We couldn't send your verification code.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function verifyOtp() {
    setError("");
    if (!isValidOtp(otp)) {
      setError("Enter the six-digit verification code.");
      return;
    }
    setAuthLoading(true);
    try {
      const { data, error: verifyError } = await supabase.auth.verifyOtp({
        phone: phone.trim(),
        token: otp.trim(),
        type: "sms",
      });
      if (verifyError) throw verifyError;
      setSession(data.session);
      if (displayName.trim() && data.user) {
        await supabase
          .from("profiles")
          .update({ display_name: displayName.trim() })
          .eq("id", data.user.id)
          .is("display_name", null);
      }
      setAuthOpen(false);
      setAuthStep("phone");
      setOtp("");
      setNotice("Your passenger account is verified. You can now request your ride.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That code could not be verified. Try again.");
    } finally {
      setAuthLoading(false);
    }
  }

  async function requestRide(ride: Ride) {
    setError("");
    setBookingResult(null);
    if (!session?.user) {
      setAuthOpen(true);
      return;
    }
    if (!ride.listing_id) {
      setError("This ride is missing its listing reference. Please refresh and try again.");
      return;
    }
    setBookingLoading(true);
    try {
      const { data, error: rpcError } = await supabase.rpc("request_booking", {
        p_listing_id: ride.listing_id,
        p_seats: rideType === "group" ? (ride.seat_capacity ?? seats) : seats,
        p_payment_method: paymentMethod,
      });
      if (rpcError) throw rpcError;
      const result = data as BookingResult;
      setBookingResult(result);
      setNotice(
        paymentMethod === "online"
          ? "The driver must accept your request before online checkout becomes available in Payments."
          : "The driver must accept your request. Pay cash directly to the driver.",
      );
      await searchRides(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Your booking request could not be sent.");
    } finally {
      setBookingLoading(false);
    }
  }

  async function signOut() {
    try {
      await supabase.auth.signOut();
      setSession(null);
      setNotice("You've signed out.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't sign out.");
    }
  }

  function formatTime(value: string | null) {
    if (!value) return "Time TBC";
    return new Intl.DateTimeFormat("en-ZA", { hour: "2-digit", minute: "2-digit" }).format(
      new Date(value),
    );
  }

  function formatDate(value: string | null) {
    if (!value) return "";
    return new Intl.DateTimeFormat("en-ZA", { day: "numeric", month: "short" }).format(
      new Date(value),
    );
  }

  return (
    <main className="booka-shell">
      <header className="booka-header">
        <a className="brand" href="/" aria-label="BOOKA home">
          <span className="brand-mark">B</span>
          <span>
            BOOKA<span className="brand-dot">.</span>
          </span>
        </a>
        <nav className={menuOpen ? "main-nav nav-open" : "main-nav"}>
          <a className="nav-active" href="#book">
            Find a ride
          </a>
          <a href="/how-it-works">How it works</a>
          <a href="/safety">Safety</a>
          <a href="/driver">Drive with BOOKA</a>
        </nav>
        <div className="header-actions">
          <NotificationBell />
          {session?.user ? (
            <>
              <a className="sign-in-button" href="/my-bookings">
                My bookings
              </a>
              <button className="sign-in-button" onClick={signOut}>
                <LogOut size={15} /> Sign out
              </button>
            </>
          ) : (
            <button
              className="sign-in-button"
              onClick={() => {
                setAuthOpen(true);
                setError("");
              }}
            >
              <Phone size={15} /> Sign in / Join BOOKA
            </button>
          )}
        </div>
        <button
          className="mobile-menu"
          aria-label="Toggle menu"
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow">
            <span className="eyebrow-line" /> YOUR JOURNEY, YOUR WAY
          </div>
          <h1>
            Good journeys
            <br />
            start with <em>BOOKA.</em>
          </h1>
          <p className="hero-subtitle">Find a seat. Plan your trip. Get there together.</p>
          <div className="hero-proof">
            <span>
              <ShieldCheck size={16} /> Community-first travel
            </span>
            <span>
              <MapPin size={16} /> Choose your pick-up and destination
            </span>
          </div>
        </div>
        <div className="hero-art" aria-label="Illustration of a taxi travelling along a road">
          <div className="sun-disc" />
          <div className="route-path route-path-one" />
          <div className="route-path route-path-two" />
          <div className="hero-pin pin-one">
            <MapPin size={17} />
          </div>
          <div className="hero-pin pin-two">
            <MapPin size={17} />
          </div>
          <div className="road" />
          <div className="taxi-illustration">
            <div className="taxi-sign">TAXI</div>
            <div className="taxi-window" />
            <div className="taxi-body" />
            <div className="taxi-wheel wheel-left" />
            <div className="taxi-wheel wheel-right" />
          </div>
          <span className="art-label">YOUR ROUTE, YOUR CHOICE</span>
        </div>
      </section>

      <section className="booking-wrap" id="book">
        <div className="booking-card">
          <div className="booking-heading">
            <div>
              <span className="section-kicker">LET'S GET YOU THERE</span>
              <h2>Where are you headed?</h2>
            </div>
            <span className="booking-step">
              01 <span>/ 02</span>
            </span>
          </div>
          <div className="ride-tabs" role="tablist" aria-label="Ride type">
            <button
              className={rideType === "seat" ? "ride-tab selected" : "ride-tab"}
              onClick={() => setRideType("seat")}
              role="tab"
              aria-selected={rideType === "seat"}
            >
              <Users size={17} /> Book a seat
            </button>
            <button
              className={rideType === "group" ? "ride-tab selected" : "ride-tab"}
              onClick={() => {
                setRideType("group");
                setNotice("Whole-taxi requests reserve every seat in the selected vehicle.");
              }}
              role="tab"
              aria-selected={rideType === "group"}
            >
              <CarFront size={18} /> Book a whole taxi
            </button>
          </div>
          <div className="booking-fields">
            <label className="location-field">
              <span className="field-label">PICK-UP</span>
              <span className="field-input">
                <span className="location-dot pickup-dot" />
                <input
                  value={from}
                  onChange={(e) => {
                    setFrom(e.target.value);
                    setFromCoordinates(null);
                  }}
                  aria-label="Pick-up location"
                  placeholder="Type a town, suburb or address"
                />
                <LocationPicker
                  label="pick-up"
                  value={from}
                  onChange={setFrom}
                  coordinates={fromCoordinates}
                  onCoordinatesChange={setFromCoordinates}
                  placeholder="Map"
                />
              </span>
            </label>
            <button
              className="swap-button"
              onClick={swapLocations}
              aria-label="Swap pickup and destination"
            >
              <ArrowDownUp size={17} />
            </button>
            <label className="location-field">
              <span className="field-label">DESTINATION</span>
              <span className="field-input">
                <MapPin size={17} className="destination-icon" />
                <input
                  value={to}
                  onChange={(e) => {
                    setTo(e.target.value);
                    setToCoordinates(null);
                  }}
                  aria-label="Destination"
                  placeholder="Type a town, suburb or address"
                />
                <LocationPicker
                  label="destination"
                  value={to}
                  onChange={setTo}
                  coordinates={toCoordinates}
                  onCoordinatesChange={setToCoordinates}
                  placeholder="Map"
                />
              </span>
            </label>
            <label className="date-field">
              <span className="field-label">TRAVEL DATE</span>
              <span className="field-input">
                <CalendarDays size={17} />
                <input
                  type="date"
                  value={travelDate}
                  min={localDateString(new Date())}
                  onChange={(e) => setTravelDate(e.target.value)}
                  aria-label="Travel date"
                />
                <ChevronDown size={15} className="select-chevron" />
              </span>
            </label>
            <div className="seats-field">
              {rideType === "group" ? (
                <>
                  <span className="field-label">BOOKING SIZE</span>
                  <div className="full-vehicle-badge" role="status">
                    <CarFront size={16} />
                    <span>Full Vehicle (All Seats)</span>
                  </div>
                </>
              ) : (
                <>
                  <span className="field-label">SEATS</span>
                  <div className="seat-counter">
                    <button onClick={() => setSeats(Math.max(1, seats - 1))} aria-label="Remove one seat" disabled={seats <= 1}>
                      <Minus size={15} />
                    </button>
                    <strong>{seats}</strong>
                    <button onClick={() => setSeats(Math.min(6, seats + 1))} aria-label="Add one seat" disabled={seats >= 6}>
                      <Plus size={15} />
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl bg-[#f6f7f4] p-3">
            <label className="min-w-[220px] flex-1">
              <span className="mb-2 block text-[10px] font-extrabold tracking-[.14em] text-[#78847b]">
                PAYMENT METHOD
              </span>
              <select
                value={paymentMethod}
                onChange={(event) => setPaymentMethod(event.target.value as "cash" | "online")}
                className="min-h-11 w-full rounded-lg border border-[#dfe5de] bg-white px-3 text-sm font-semibold text-[#284e3d]"
              >
                <option value="cash">Cash to the driver</option>
                <option value="online">Pay online with Paystack after acceptance</option>
              </select>
            </label>
            <span className="max-w-xs text-xs leading-5 text-[#78847b]">
              Online checkout is only opened after the driver accepts your booking.
            </span>
          </div>
          {error && (
            <div className="notice error-notice" role="alert">
              {error}
              <button onClick={() => setError("")} aria-label="Dismiss">
                <X size={14} />
              </button>
            </div>
          )}
          {notice && (
            <div className="notice" role="status">
              {notice}
              <button onClick={() => setNotice("")} aria-label="Dismiss">
                <X size={14} />
              </button>
            </div>
          )}
          <button
            className="search-button"
            onClick={() => void searchRides()}
            disabled={loadingRides}
            aria-busy={loadingRides}
          >
            <Search size={18} />
            {loadingRides ? "Finding available rides…" : "Search available rides"}
            {loadingRides ? <LoaderCircle className="spin" size={17} /> : <ArrowRight size={17} />}
          </button>
          <div className="booking-trust-strip" aria-label="BOOKA booking assurances">
            <span><BadgeCheck size={16} /> Verified Association Drivers</span>
            <span><WalletCards size={16} /> Pay After Driver Accepts</span>
            <span><Share2 size={16} /> 24/7 Trip Sharing</span>
          </div>
        </div>
        <div className="popular-routes" aria-label="Popular routes">
          <span className="popular-routes-label">POPULAR ROUTES</span>
          <div className="popular-routes-list">
            {[
              ["Fort Beaufort", "Alice"],
              ["Fort Beaufort", "King William's Town"],
              ["Fort Beaufort", "East London"],
            ].map(([pickup, destination]) => (
              <button
                key={destination}
                type="button"
                className="popular-route-chip"
                onClick={() => {
                  setFrom(pickup);
                  setTo(destination);
                  setFromCoordinates(null);
                  setToCoordinates(null);
                  setError("");
                  setNotice(`Route selected: ${pickup} to ${destination}. Choose a date and search for rides.`);
                  setSearched(false);
                  setRides([]);
                }}
              >
                {pickup} <ArrowRight size={13} /> {destination}
              </button>
            ))}
          </div>
        </div>
      </section>

      {bookingResult && (
        <section className="confirmation-panel">
          <div className="confirmation-icon">
            <Check size={22} />
          </div>
          <div>
            <span className="section-kicker">REQUEST SENT</span>
            <h2>Your booking request is on its way.</h2>
            <p>
              Reference <strong>{bookingResult.reference}</strong> · {bookingResult.seats} seat(s).
              The driver has a limited response window. Payment choice:{" "}
              {paymentMethod === "cash"
                ? "cash to the driver"
                : "Paystack online after driver acceptance"}
              .
            </p>
          </div>
        </section>
      )}

      <section className="results-section" aria-live="polite">
        <div className="results-topline">
          <div>
            <span className="section-kicker">
              {searched ? "LIVE SEARCH RESULTS" : "BOOKA PILOT ROUTES"}
            </span>
            <h2>{searched ? `${visibleRides.length} rides found` : "Search for a departure"}</h2>
          </div>
          <button
            className="filter-button"
            onClick={() => {
              setTravelDate(localDateString(new Date()));
              setSeats(1);
            }}
          >
            <SlidersHorizontal size={16} /> Reset filters
          </button>
        </div>
        <div className="trip-list">
          {visibleRides.length ? (
            visibleRides.map((ride) => (
              <article className="trip-card" key={ride.listing_id}>
                <div className="trip-time">
                  <strong>{formatTime(ride.depart_at)}</strong>
                  <span>{formatDate(ride.depart_at)}</span>
                </div>
                <div className="trip-route">
                  <div className="trip-route-line">
                    <span className="mini-dot" />
                    <span className="route-dash" />
                    <MapPin size={14} />
                  </div>
                  <div>
                    <strong>{ride.pickup}</strong>
                    <span>{ride.destination}</span>
                  </div>
                </div>
                <div className="trip-driver">
                  <div className="driver-avatar">
                    {(ride.driver_name ?? "D")
                      .split(" ")
                      .map((part) => part[0])
                      .join("")
                      .slice(0, 2)}
                  </div>
                  <div>
                    <strong>
                      {ride.driver_name ?? "Verified driver"} <ShieldCheck size={13} />
                    </strong>
                    <span>
                      {ride.make} {ride.model}
                    </span>
                  </div>
                </div>
                <div className="trip-seats">
                  <strong>{ride.available_seats} seats</strong>
                  <span>of {ride.seat_capacity} available</span>
                </div>
                <div className="trip-price">
                  <strong>
                    {ride.fare === null ? "Fare TBC" : `R${Number(ride.fare).toFixed(2)}`}
                  </strong>
                  <span>per seat</span>
                </div>
                <button
                  className="trip-book"
                  onClick={() => requestRide(ride)}
                  disabled={bookingLoading || ride.availability_status === "full"}
                >
                  {bookingLoading
                    ? "Sending…"
                    : rideType === "group"
                      ? "Request whole taxi"
                      : "Request seat"}{" "}
                  <ArrowRight size={15} />
                </button>
              </article>
            ))
          ) : (
            <div className="empty-state">
              <Search size={24} />
              <strong>
                {searched ? "No available rides found." : "Your next ride starts here."}
              </strong>
              <span>
                {searched
                  ? "Try another travel date, route or seat count."
                  : "Search the live BOOKA listings for your route."}
              </span>
            </div>
          )}
        </div>
        <p className="demo-disclaimer">
          Availability and fares are loaded from BOOKA's live database. Bookings are requests and
          must be accepted by the driver. Choose cash or secure online payment.
        </p>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="how-heading">
          <span className="section-kicker">SIMPLE BY DESIGN</span>
          <h2>Your ride, in three steps.</h2>
          <p>Less uncertainty. More confidence in every journey.</p>
        </div>
        <div className="how-grid">
          <div className="how-card">
            <span className="how-number">01</span>
            <div className="how-icon">
              <Search />
            </div>
            <h3>Find your route</h3>
            <p>Choose where you're leaving from, where you're going and when you want to travel.</p>
          </div>
          <div className="how-card">
            <span className="how-number">02</span>
            <div className="how-icon">
              <Check />
            </div>
            <h3>Request your seat</h3>
            <p>Choose a departure and send a booking request to its verified driver.</p>
          </div>
          <div className="how-card">
            <span className="how-number">03</span>
            <div className="how-icon">
              <CarFront />
            </div>
            <h3>Ride with confidence</h3>
            <p>Once the driver accepts, meet your taxi at the agreed pick-up point.</p>
          </div>
        </div>
      </section>

      <section className="safety-strip" id="safety">
        <div className="safety-icon">
          <ShieldCheck size={24} />
        </div>
        <div>
          <span className="section-kicker">TRUST IS THE STARTING POINT</span>
          <h2>Community-led. Safety-minded.</h2>
          <p>
            BOOKA listings are limited to verified drivers, active vehicles and approved association
            routes.
          </p>
        </div>
        <span className="safety-badge">
          <Check size={14} /> Built for local routes
        </span>
      </section>
      <footer className="booka-footer">
        <a className="brand footer-brand" href="/">
          <span className="brand-mark">B</span>
          <span>
            BOOKA<span className="brand-dot">.</span>
          </span>
        </a>
        <span>Book a seat. Ride your route.</span>
        <span>Eastern Cape · South Africa</span>
        <span className="footer-copy">© 2026 BOOKA</span>
      </footer>

      {authOpen && (
        <div
          className="auth-backdrop"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setAuthOpen(false);
          }}
        >
          <section
            className="auth-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-title"
          >
            <button
              className="auth-close"
              onClick={() => setAuthOpen(false)}
              aria-label="Close sign in"
            >
              <X size={18} />
            </button>
            <div className="auth-icon">
              <LockKeyhole size={23} />
            </div>
            <span className="section-kicker">PASSENGER ACCOUNT</span>
            <h2 id="auth-title">
              {authStep === "phone" ? "Sign in with your phone." : "Enter your verification code."}
            </h2>
            <p>
              {authStep === "phone"
                ? "New to BOOKA? Your passenger account is created after you verify your phone. Already registered? The same steps sign you in."
                : `Enter the six-digit code sent to ${phone}.`}
            </p>
            {authStep === "phone" ? (
              <>
                <label className="auth-label">
                  YOUR NAME (OPTIONAL)
                  <input
                    autoComplete="name"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your full name"
                  />
                </label>
                <label className="auth-label">
                  PHONE NUMBER
                  <input
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+27 82 123 4567"
                  />
                </label>
              </>
            ) : (
              <label className="auth-label">
                SMS CODE
                <input
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                />
              </label>
            )}
            {error && <div className="notice error-notice">{error}</div>}
            <button
              className="search-button"
              onClick={authStep === "phone" ? sendOtp : verifyOtp}
              disabled={authLoading}
            >
              {authLoading
                ? "Please wait…"
                : authStep === "phone"
                  ? "Send verification code"
                  : "Verify and continue"}{" "}
              <ArrowRight size={16} />
            </button>
            {authStep === "otp" && (
              <button
                className="auth-back"
                onClick={() => {
                  setAuthStep("phone");
                  setOtp("");
                  setError("");
                }}
              >
                Use a different number
              </button>
            )}
            <p className="auth-footnote">
              By continuing, you agree to use BOOKA in accordance with its passenger terms and
              privacy notice.
            </p>
          </section>
        </div>
      )}
    </main>
  );
}
