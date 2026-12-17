import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownUp, ArrowRight, CalendarDays, CarFront, Check, ChevronDown,
  Clock3, MapPin, Menu, Minus, Plus, Search, ShieldCheck, SlidersHorizontal,
  Star, Users, WalletCards, X,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "BOOKA — Book a seat. Ride your route." },
      { name: "description", content: "Find your next taxi ride with BOOKA. Starting in Fort Beaufort, Eastern Cape." },
      { property: "og:title", content: "BOOKA — Book a seat. Ride your route." },
      { property: "og:description", content: "A simpler way to find and book taxi seats in your community." },
    ],
  }),
  component: Index,
});

const sampleTrips = [
  { id: "1", from: "Fort Beaufort", to: "Makhanda", time: "07:30", date: "Today", price: 70, seats: 8, total: 15, driver: "Lwazi M.", vehicle: "Toyota Quantum", rating: "4.9", tag: "Popular departure" },
  { id: "2", from: "Fort Beaufort", to: "Makhanda", time: "09:00", date: "Today", price: 75, seats: 11, total: 15, driver: "Akhona P.", vehicle: "Toyota Quantum", rating: "4.8", tag: "More seats available" },
  { id: "3", from: "Fort Beaufort", to: "Makhanda", time: "11:15", date: "Today", price: 70, seats: 5, total: 15, driver: "Thando N.", vehicle: "Toyota Quantum", rating: "5.0", tag: "Few seats left" },
];

function Index() {
  const [from, setFrom] = useState("Fort Beaufort");
  const [to, setTo] = useState("Makhanda");
  const [seats, setSeats] = useState(1);
  const [rideType, setRideType] = useState<"seat" | "group">("seat");
  const [searched, setSearched] = useState(false);
  const [selectedDate, setSelectedDate] = useState("Today");
  const [notice, setNotice] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const trips = useMemo(() => sampleTrips.filter((trip) =>
    trip.from.toLowerCase().includes(from.toLowerCase()) &&
    trip.to.toLowerCase().includes(to.toLowerCase()) &&
    trip.seats >= seats
  ), [from, to, seats]);

  function swapLocations() {
    setFrom(to);
    setTo(from);
  }

  function searchTrips() {
    if (!from.trim() || !to.trim()) {
      setNotice("Add both your pickup and destination to search.");
      return;
    }
    if (from.trim().toLowerCase() === to.trim().toLowerCase()) {
      setNotice("Choose two different places for your journey.");
      return;
    }
    setSearched(true);
    setNotice("");
  }

  return (
    <main className="booka-shell">
      <header className="booka-header">
        <a className="brand" href="/" aria-label="BOOKA home">
          <span className="brand-mark">B</span>
          <span>BOOKA<span className="brand-dot">.</span></span>
        </a>
        <nav className={menuOpen ? "main-nav nav-open" : "main-nav"}>
          <a className="nav-active" href="#book">Find a ride</a>
          <a href="#how-it-works">How it works</a>
          <a href="#safety">Safety</a>
        </nav>
        <div className="header-actions">
          <button className="text-button" onClick={() => setNotice("Driver sign-in will be available when accounts are connected.")}>I'm a driver</button>
          <button className="sign-in-button" onClick={() => setNotice("Passenger sign-in will be available when OTP authentication is connected.")}>Sign in <ArrowRight size={15} /></button>
        </div>
        <button className="mobile-menu" aria-label="Toggle menu" onClick={() => setMenuOpen(!menuOpen)}>{menuOpen ? <X /> : <Menu />}</button>
      </header>

      <section className="hero">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-line" /> YOUR JOURNEY, YOUR WAY</div>
          <h1>Good journeys<br />start with <em>BOOKA.</em></h1>
          <p className="hero-subtitle">Find a seat. Plan your trip. Get there together.</p>
          <div className="hero-proof">
            <span><ShieldCheck size={16} /> Community-first travel</span>
            <span><MapPin size={16} /> Starting in Fort Beaufort</span>
          </div>
        </div>
        <div className="hero-art" aria-label="Illustration of a taxi travelling along a road">
          <div className="sun-disc" />
          <div className="route-path route-path-one" />
          <div className="route-path route-path-two" />
          <div className="hero-pin pin-one"><MapPin size={17} /></div>
          <div className="hero-pin pin-two"><MapPin size={17} /></div>
          <div className="road" />
          <div className="taxi-illustration">
            <div className="taxi-sign">TAXI</div>
            <div className="taxi-window" />
            <div className="taxi-body" />
            <div className="taxi-wheel wheel-left" />
            <div className="taxi-wheel wheel-right" />
          </div>
          <span className="art-label">EASTERN CAPE, SA</span>
        </div>
      </section>

      <section className="booking-wrap" id="book">
        <div className="booking-card">
          <div className="booking-heading">
            <div>
              <span className="section-kicker">LET'S GET YOU THERE</span>
              <h2>Where are you headed?</h2>
            </div>
            <span className="booking-step">01 <span>/ 02</span></span>
          </div>
          <div className="ride-tabs" role="tablist" aria-label="Ride type">
            <button className={rideType === "seat" ? "ride-tab selected" : "ride-tab"} onClick={() => setRideType("seat")} role="tab" aria-selected={rideType === "seat"}>
              <Users size={17} /> Book a seat
            </button>
            <button className={rideType === "group" ? "ride-tab selected" : "ride-tab"} onClick={() => { setRideType("group"); setNotice("Whole-taxi group bookings are planned for a later BOOKA release. Individual seat bookings are available in this pilot."); }} role="tab" aria-selected={rideType === "group"}>
              <CarFront size={18} /> Book a whole taxi <span className="coming-soon">SOON</span>
            </button>
          </div>
          <div className="booking-fields">
            <label className="location-field">
              <span className="field-label">PICK-UP</span>
              <span className="field-input"><span className="location-dot pickup-dot" /><input value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Pick-up location" placeholder="Where from?" /></span>
            </label>
            <button className="swap-button" onClick={swapLocations} aria-label="Swap pickup and destination"><ArrowDownUp size={17} /></button>
            <label className="location-field">
              <span className="field-label">DESTINATION</span>
              <span className="field-input"><MapPin size={17} className="destination-icon" /><input value={to} onChange={(e) => setTo(e.target.value)} aria-label="Destination" placeholder="Where to?" /></span>
            </label>
            <label className="date-field">
              <span className="field-label">TRAVEL DATE</span>
              <span className="field-input"><CalendarDays size={17} /><select value={selectedDate} onChange={(e) => setSelectedDate(e.target.value)} aria-label="Travel date"><option>Today</option><option>Tomorrow</option><option>Choose date</option></select><ChevronDown size={15} className="select-chevron" /></span>
            </label>
            <div className="seats-field">
              <span className="field-label">SEATS</span>
              <div className="seat-counter">
                <button onClick={() => setSeats(Math.max(1, seats - 1))} aria-label="Remove one seat" disabled={seats <= 1}><Minus size={15} /></button>
                <strong>{seats}</strong>
                <button onClick={() => setSeats(Math.min(6, seats + 1))} aria-label="Add one seat" disabled={seats >= 6}><Plus size={15} /></button>
              </div>
            </div>
          </div>
          {notice && <div className="notice" role="status">{notice}<button onClick={() => setNotice("")} aria-label="Dismiss"><X size={14} /></button></div>}
          <button className="search-button" onClick={searchTrips}><Search size={18} /> Search available rides <ArrowRight size={17} /></button>
          <p className="booking-note"><ShieldCheck size={14} /> Only association-approved drivers will appear in your results.</p>
        </div>
      </section>

      <section className="results-section" aria-live="polite">
        <div className="results-topline">
          <div><span className="section-kicker">{searched ? "YOUR SEARCH" : "A ROUTE TO GET YOU STARTED"}</span><h2>{searched ? `${trips.length} rides found` : "Popular in your area"}</h2></div>
          <button className="filter-button" onClick={() => setNotice("More ride filters will be available as the booking flow is connected.")}><SlidersHorizontal size={16} /> Filters</button>
        </div>
        <div className="trip-list">
          {(searched ? trips : sampleTrips).length ? (searched ? trips : sampleTrips).map((trip) => (
            <article className="trip-card" key={trip.id}>
              <div className="trip-time"><strong>{trip.time}</strong><span>{trip.date}</span></div>
              <div className="trip-route"><div className="trip-route-line"><span className="mini-dot" /><span className="route-dash" /><MapPin size={14} /></div><div><strong>{trip.from}</strong><span>{trip.to}</span></div></div>
              <div className="trip-driver"><div className="driver-avatar">{trip.driver.split(" ").map((part) => part[0]).join("")}</div><div><strong>{trip.driver} <ShieldCheck size={13} /></strong><span>{trip.vehicle} · <Star size={12} fill="currentColor" /> {trip.rating}</span></div></div>
              <div className="trip-seats"><strong>{trip.seats} seats</strong><span>of {trip.total} available</span></div>
              <div className="trip-price"><strong>R{trip.price}</strong><span>per seat</span></div>
              <button className="trip-book" onClick={() => setNotice(`You've selected the ${trip.time} departure. Passenger sign-in and booking confirmation will be enabled in the next build step.`)}>Select ride <ArrowRight size={15} /></button>
            </article>
          )) : <div className="empty-state"><Search size={24} /><strong>No rides match that search yet.</strong><span>Try another date, route or number of seats.</span></div>}
        </div>
        <p className="demo-disclaimer">Preview trips shown for demonstration. Live availability, driver profiles and fares will appear once the BOOKA backend is connected.</p>
      </section>

      <section className="how-section" id="how-it-works">
        <div className="how-heading"><span className="section-kicker">SIMPLE BY DESIGN</span><h2>Your ride, in three steps.</h2><p>Less uncertainty. More confidence in every journey.</p></div>
        <div className="how-grid">
          <div className="how-card"><span className="how-number">01</span><div className="how-icon"><Search /></div><h3>Find your route</h3><p>Choose where you're leaving from, where you're going and when you want to travel.</p></div>
          <div className="how-card"><span className="how-number">02</span><div className="how-icon"><Check /></div><h3>Choose your seat</h3><p>Compare available departures, fares and association-approved driver details.</p></div>
          <div className="how-card"><span className="how-number">03</span><div className="how-icon"><CarFront /></div><h3>Ride with confidence</h3><p>Confirm your booking and meet your taxi at the agreed pick-up point.</p></div>
        </div>
      </section>

      <section className="safety-strip" id="safety"><div className="safety-icon"><ShieldCheck size={24} /></div><div><span className="section-kicker">TRUST IS THE STARTING POINT</span><h2>Community-led. Safety-minded.</h2><p>BOOKA is being built around verified drivers and local taxi association partnerships.</p></div><span className="safety-badge"><Check size={14} /> Built for local routes</span></section>

      <footer className="booka-footer"><a className="brand footer-brand" href="/"><span className="brand-mark">B</span><span>BOOKA<span className="brand-dot">.</span></span></a><span>Book a seat. Ride your route.</span><span>Fort Beaufort · Eastern Cape, South Africa</span><span className="footer-copy">© 2026 BOOKA</span></footer>
    </main>
  );
}
