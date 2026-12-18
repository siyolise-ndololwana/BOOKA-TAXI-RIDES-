import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  onAuthStateChange: vi.fn(),
  getSession: vi.fn(),
  getUser: vi.fn(),
  signInWithOtp: vi.fn(),
  verifyOtp: vi.fn(),
  signOut: vi.fn(),
  from: vi.fn(),
  rpc: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  mfaGetAssurance: vi.fn(),
  mfaListFactors: vi.fn(),
  mfaEnroll: vi.fn(),
  mfaChallenge: vi.fn(),
  mfaVerify: vi.fn(),
  mfaUnenroll: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      onAuthStateChange: mocks.onAuthStateChange,
      getSession: mocks.getSession,
      getUser: mocks.getUser,
      signInWithOtp: mocks.signInWithOtp,
      verifyOtp: mocks.verifyOtp,
      signOut: mocks.signOut,
      mfa: { getAuthenticatorAssuranceLevel: mocks.mfaGetAssurance, listFactors: mocks.mfaListFactors, enroll: mocks.mfaEnroll, challenge: mocks.mfaChallenge, verify: mocks.mfaVerify, unenroll: mocks.mfaUnenroll },
    },
    from: mocks.from,
    rpc: mocks.rpc,
  },
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: unknown) => ({ options }),
  Link: ({ to, children, ...props }: { to: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={to} {...props}>{children}</a>
  ),
}));

import { Index } from "@/routes/index";
import { DriverPortal } from "@/routes/driver";
import { PassengerAccount } from "@/routes/my-bookings";
import { AssociationReview } from "@/routes/association-review";
import { AdminConsole } from "@/routes/admin";

function setupAnonymousUser() {
  const emptyResult = { data: [], error: null };
  const makeQuery = () => {
    const query: Record<string, unknown> = {};
    for (const method of ["select", "eq", "order", "in", "limit", "ilike", "gte", "lt", "insert", "update", "delete"]) {
      query[method] = vi.fn(() => query);
    }
    query["maybeSingle"] = vi.fn(() => Promise.resolve({ data: null, error: null }));
    query["then"] = (resolve: (value: typeof emptyResult) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(emptyResult).then(resolve, reject);
    return query;
  };
  mocks.onAuthStateChange.mockReturnValue({
    data: { subscription: { unsubscribe: vi.fn() } },
  });
  mocks.getSession.mockResolvedValue({ data: { session: null }, error: null });
  mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });
  mocks.signInWithOtp.mockResolvedValue({ error: null });
  mocks.verifyOtp.mockResolvedValue({ data: { session: null }, error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.mfaGetAssurance.mockResolvedValue({ data: { currentLevel: "aal1", nextLevel: "aal1" }, error: null });
  mocks.mfaListFactors.mockResolvedValue({ data: { all: [], totp: [], phone: [] }, error: null });
  mocks.mfaEnroll.mockResolvedValue({ data: { id: "factor-1", totp: { qr_code: "data:image/svg+xml,%3Csvg/%3E", secret: "BOOKA-SECRET", uri: "otpauth://totp/BOOKA" } }, error: null });
  mocks.mfaChallenge.mockResolvedValue({ data: { id: "challenge-1" }, error: null });
  mocks.mfaVerify.mockResolvedValue({ data: { access_token: "access", refresh_token: "refresh", user: { id: "admin-user" } }, error: null });
  mocks.mfaUnenroll.mockResolvedValue({ data: {}, error: null });
  mocks.from.mockReset().mockImplementation(() => makeQuery());
  mocks.rpc.mockReset();
}

function makeSignedInDriverQuery(table: string) {
  const association = {
    id: "association-1",
    name: "Fort Beaufort Taxi Association",
    town: "Fort Beaufort",
    is_approved: true,
  };
  const result = table === "associations" ? { data: [association], error: null } : { data: [], error: null };
  const query: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "in", "limit", "ilike", "gte", "lt", "insert", "update", "delete"]) {
    query[method] = vi.fn(() => query);
  }
  query["maybeSingle"] = vi.fn(() => Promise.resolve({ data: null, error: null }));
  query["then"] = (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return query;
}

function makeRideSearchQuery() {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const travelDate = new Date(tomorrow);
  travelDate.setHours(10, 0, 0, 0);
  const ride = {
    association_fare: 30,
    availability_status: "available",
    available_seats: 12,
    depart_at: travelDate.toISOString(),
    destination: "Makhanda",
    driver_name: "Test Driver",
    fare: 50,
    listing_id: "listing-1",
    listing_status: "scheduled",
    make: "Toyota",
    model: "Quantum",
    pickup: "Fort Beaufort",
    seat_capacity: 15,
  };
  const result = { data: [ride], error: null };
  const query: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "in", "limit", "ilike", "gte", "lt"]) {
    query[method] = vi.fn(() => query);
  }
  query["then"] = (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return { query, travelDate, ride };
}

function makeVerifiedDriverQuery(table: string, bookingStatus = "requested") {
  const driver = {
    profile_id: "driver-user", association_id: "association-1", verification_status: "verified",
    id_number_masked: "********1234", prdp_number: "PRDP-123", operating_licence_number: "OL-123",
    consent_accepted_at: "2026-01-01T00:00:00.000Z", created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const association = {
    id: "association-1", name: "Fort Beaufort Taxi Association", town: "Fort Beaufort",
    province: "Eastern Cape", is_approved: true, created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const vehicle = {
    id: "vehicle-1", driver_profile_id: "driver-user", registration: "ABC123EC",
    make: "Toyota", model: "Quantum", seat_capacity: 15, active: true, admin_approved: true,
    created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z",
  };
  const route = {
    id: "route-1", association_id: "association-1", pickup: "Fort Beaufort",
    destination: "Makhanda", association_fare: 30, min_fare: 30, max_fare: 150,
    approved: true, created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z",
  };
  const listing = {
    id: "listing-1", vehicle_id: "vehicle-1", route_id: "route-1",
    depart_at: "2027-01-01T10:00:00.000Z", fare: 80, status: "scheduled",
    created_at: "2026-01-01T00:00:00.000Z", updated_at: "2026-01-01T00:00:00.000Z",
  };
  const booking = {
    id: "booking-1", reference: "BK-0001", listing_id: "listing-1",
    seats: 2, payment_method: "cash", cash_paid: false, status: bookingStatus, response_deadline: "2027-01-01T09:00:00.000Z",
  };
  const rows: Record<string, unknown[]> = {
    associations: [association], vehicles: [vehicle], routes: [route],
    listings: [listing], bookings: [booking],
  };
  const result = { data: rows[table] ?? [], error: null };
  const query: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "in", "limit", "ilike", "gte", "lt", "insert", "update", "delete"]) {
    query[method] = vi.fn(() => query);
  }
  query["insert"] = vi.fn((value: unknown) => { mocks.insert(value); return query; });
  query["update"] = vi.fn((value: unknown) => { mocks.update(value); return query; });
  query["maybeSingle"] = vi.fn(() => Promise.resolve({ data: table === "drivers" ? driver : null, error: null }));
  query["then"] = (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return query;
}

function makeAssociationReviewerQuery(table: string) {
  const association = {
    id: "association-1", name: "Fort Beaufort Taxi Association", town: "Fort Beaufort",
    province: "Eastern Cape", is_approved: true, created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const reviewer = { association_id: "association-1", profile_id: "reviewer-user", created_at: "2026-01-01T00:00:00.000Z" };
  const driver = {
    profile_id: "driver-applicant", association_id: "association-1", verification_status: "submitted",
    id_number_masked: "********1234", prdp_number: "PRDP-REF", operating_licence_number: "OL-REF",
    consent_accepted_at: "2026-01-01T00:00:00.000Z", created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const profile = {
    id: "driver-applicant", auth_user_id: "applicant-auth", display_name: "Test Driver",
    avatar_url: null, is_demo: false, created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const rows: Record<string, unknown[]> = {
    association_reviewers: [reviewer], associations: [association], drivers: [driver], profiles: [profile],
  };
  const result = { data: rows[table] ?? [], error: null };
  const query: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "in", "limit"]) query[method] = vi.fn(() => query);
  query["then"] = (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return query;
}

function makePassengerAccountQuery(table: string) {
  const profile = {
    id: "passenger-user", auth_user_id: "passenger-user", display_name: "Passenger",
    avatar_url: null, is_demo: false, created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const result = { data: [], error: null };
  const query: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "in", "limit", "delete", "update"]) {
    query[method] = vi.fn(() => query);
  }
  query["insert"] = vi.fn((value: unknown) => { mocks.insert(value); return query; });
  query["update"] = vi.fn((value: unknown) => { mocks.update(value); return query; });
  query["maybeSingle"] = vi.fn(() => Promise.resolve({ data: table === "profiles" ? profile : null, error: null }));
  query["then"] = (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return query;
}

function makePassengerBookingQuery(table: string) {
  const now = new Date();
  const future = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
  const profile = { id: "passenger-user", auth_user_id: "passenger-user", display_name: "Passenger", avatar_url: null, is_demo: false, created_at: now.toISOString(), updated_at: now.toISOString() };
  const booking = { id: "booking-1", reference: "BK-0001", listing_id: "listing-1", passenger_profile_id: "passenger-user", seats: 1, payment_method: "cash", status: "requested", response_deadline: future, cash_paid: false, created_at: now.toISOString(), updated_at: now.toISOString() };
  const listing = { id: "listing-1", vehicle_id: "vehicle-1", route_id: "route-1", depart_at: future, fare: 50, status: "scheduled", created_at: now.toISOString(), updated_at: now.toISOString() };
  const route = { id: "route-1", association_id: "association-1", pickup: "Fort Beaufort", destination: "Makhanda", association_fare: 30, min_fare: 30, max_fare: 150, approved: true, created_at: now.toISOString(), updated_at: now.toISOString() };
  const vehicle = { id: "vehicle-1", driver_profile_id: "driver-user", registration: "ABC123EC", make: "Toyota", model: "Quantum", seat_capacity: 15, active: true, created_at: now.toISOString(), updated_at: now.toISOString() };
  const driver = { profile_id: "driver-user", association_id: "association-1", verification_status: "verified", id_number_masked: "********1234", prdp_number: null, operating_licence_number: null, consent_accepted_at: now.toISOString(), created_at: now.toISOString(), updated_at: now.toISOString() };
  const rows: Record<string, unknown[]> = { bookings: [booking], listings: [listing], routes: [route], vehicles: [vehicle], drivers: [driver], saved_pickups: [], reviews: [] };
  const result = { data: rows[table] ?? [], error: null };
  const query: Record<string, unknown> = {};
  for (const method of ["select", "eq", "order", "in", "limit", "delete", "update"]) query[method] = vi.fn(() => query);
  query["maybeSingle"] = vi.fn(() => Promise.resolve({ data: table === "profiles" ? profile : null, error: null }));
  query["then"] = (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  return query;
}

describe("BOOKA route interaction smoke tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupAnonymousUser();
  });

  afterEach(() => cleanup());

  it("renders the passenger ride search and pilot scope", async () => {
    render(<Index />);
    expect(screen.getByRole("heading", { name: "Where are you headed?" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Book a whole taxi/i })).toBeInTheDocument();
    await waitFor(() => expect(mocks.getSession).toHaveBeenCalled());
  });

  it("blocks ride search when a pick-up location is missing", async () => {
    render(<Index />);
    fireEvent.change(screen.getByRole("textbox", { name: "Pick-up location" }), { target: { value: " " } });
    fireEvent.click(screen.getByRole("button", { name: /Search available rides/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Enter both your pick-up and destination.");
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("searches live routes through the coordinate-aware ride search RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: [], error: null });
    render(<Index />);
    fireEvent.change(screen.getByRole("textbox", { name: "Pick-up location" }), { target: { value: "Fort Beaufort" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Destination" }), { target: { value: "Makhanda" } });
    fireEvent.click(screen.getByRole("button", { name: /Search available rides/i }));
    expect(await screen.findByText("No available rides found.")).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledWith("search_booka_rides", expect.objectContaining({
      p_pickup_text: "Fort Beaufort", p_destination_text: "Makhanda", p_seats: 1, p_radius_km: 20,
    }));
  });

  it("sends an OTP request only after a valid international phone number is entered", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: /Sign in \/ Join BOOKA/i }));
    fireEvent.change(screen.getByPlaceholderText("+27 82 123 4567"), { target: { value: "+27821234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    expect(await screen.findByRole("heading", { name: "Enter your verification code." })).toBeInTheDocument();
    expect(mocks.signInWithOtp).toHaveBeenCalledWith({ phone: "+27821234567" });
  });

  it("submits the six-digit SMS verification code to Supabase", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: /Sign in \/ Join BOOKA/i }));
    fireEvent.change(screen.getByPlaceholderText("+27 82 123 4567"), { target: { value: "+27821234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    await screen.findByRole("heading", { name: "Enter your verification code." });
    fireEvent.change(screen.getByPlaceholderText("123456"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify and continue" }));
    await waitFor(() => expect(mocks.verifyOtp).toHaveBeenCalledWith({
      phone: "+27821234567", token: "123456", type: "sms",
    }));
    expect(await screen.findByText(/Your passenger account is verified/i)).toBeInTheDocument();
  });

  it("completes a passenger seat request through the booking RPC", async () => {
    const { query, travelDate, ride } = makeRideSearchQuery();
    mocks.getSession.mockResolvedValue({
      data: { session: { user: { id: "passenger-user" } } }, error: null,
    });
    mocks.from.mockReturnValue(query);
    mocks.rpc.mockImplementation((fn: string) => Promise.resolve(fn === "search_booka_rides"
      ? { data: [ride], error: null }
      : { data: {
          booking_id: "booking-1", reference: "BK-0001",
          response_deadline: new Date(Date.now() + 600000).toISOString(),
          payment_id: null, seats: 1, status: "requested",
        }, error: null }));
    render(<Index />);
    fireEvent.change(screen.getByLabelText("Travel date"), {
      target: { value: new Date(travelDate.getTime() - travelDate.getTimezoneOffset() * 60000).toISOString().slice(0, 10) },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Pick-up location" }), { target: { value: "Fort Beaufort" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Destination" }), { target: { value: "Makhanda" } });
    fireEvent.click(screen.getByRole("button", { name: /Search available rides/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Request seat/i }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("request_booking", {
      p_listing_id: "listing-1",
      p_seats: 1,
      p_payment_method: "cash",
    }));
    expect(await screen.findByText("Your booking request is on its way.")).toBeInTheDocument();
    expect(screen.getByText(/BK-0001/)).toBeInTheDocument();
  });

  it("requests every seat when a passenger books a whole taxi", async () => {
    const { travelDate, ride } = makeRideSearchQuery();
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "passenger-user" } } }, error: null });
    mocks.rpc.mockImplementation((fn: string) => Promise.resolve(fn === "search_booka_rides"
      ? { data: [{ ...ride, available_seats: 15 }], error: null }
      : { data: { booking_id: "group-booking", reference: "BK-GROUP", response_deadline: new Date(Date.now()+600000).toISOString(), payment_id: null, seats: 15, status: "requested" }, error: null }));
    render(<Index />);
    fireEvent.click(screen.getByRole("tab", { name: /Book a whole taxi/i }));
    fireEvent.change(screen.getByLabelText("Travel date"), { target: { value: new Date(travelDate.getTime()-travelDate.getTimezoneOffset()*60000).toISOString().slice(0,10) } });
    fireEvent.change(screen.getByRole("textbox", { name: "Pick-up location" }), { target: { value: "Fort Beaufort" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Destination" }), { target: { value: "Makhanda" } });
    fireEvent.click(screen.getByRole("button", { name: /Search available rides/i }));
    fireEvent.click(await screen.findByRole("button", { name: /Request whole taxi/i }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("request_booking", {
      p_listing_id: "listing-1", p_seats: 15, p_payment_method: "cash",
    }));
  });

  it("explains whole-taxi requests and keeps the booking action available", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("tab", { name: /Book a whole taxi/i }));
    expect(await screen.findByRole("status")).toHaveTextContent("Whole-taxi requests reserve every seat");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("does not send an SMS when the phone number is invalid", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: /Sign in \/ Join BOOKA/i }));
    fireEvent.change(screen.getByPlaceholderText("+27 82 123 4567"), { target: { value: "0821234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    expect(screen.getAllByText(/Enter your phone number with country code/i)).toHaveLength(2);
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });

  it("shows the driver sign-in gate to anonymous visitors", async () => {
    render(<DriverPortal />);
    expect(await screen.findByRole("heading", { name: "Sign in to continue" })).toBeInTheDocument();
    expect(mocks.from).toHaveBeenCalledWith("associations");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("rejects a full national ID number before submitting a driver application", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "driver-user" } } }, error: null });
    mocks.from.mockImplementation((table: string) => makeSignedInDriverQuery(table));
    render(<DriverPortal />);
    await screen.findByRole("heading", { name: "Apply to become a BOOKA driver" });
    fireEvent.change(screen.getByLabelText("Taxi association"), { target: { value: "association-1" } });
    fireEvent.change(screen.getByPlaceholderText("********1234"), { target: { value: "1".repeat(13) } });
    fireEvent.click(screen.getByRole("button", { name: "Submit driver application" }));
    expect(await screen.findByText(/Do not enter your full 13-digit South African ID number/i)).toBeInTheDocument();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("submits a consented masked driver application through the expected RPC", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "driver-user" } } }, error: null });
    mocks.from.mockImplementation((table: string) => makeSignedInDriverQuery(table));
    mocks.rpc.mockResolvedValue({ error: null });
    render(<DriverPortal />);
    await screen.findByRole("heading", { name: "Apply to become a BOOKA driver" });
    fireEvent.change(screen.getByLabelText("Taxi association"), { target: { value: "association-1" } });
    fireEvent.change(screen.getByPlaceholderText("********1234"), { target: { value: "********1234" } });
    fireEvent.change(screen.getByPlaceholderText("Your PrDP reference"), { target: { value: "PRDP-123" } });
    fireEvent.change(screen.getByPlaceholderText("Your operating licence reference"), { target: { value: "OL-123" } });
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Submit driver application" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("create_driver_application", {
      p_association_id: "association-1",
      p_id_number_masked: "********1234",
      p_prdp_number: "PRDP-123",
      p_operating_licence_number: "OL-123",
      p_consent_accepted: true,
    }));
    expect(await screen.findByText(/Your driver application has been submitted/i)).toBeInTheDocument();
  });

  it("publishes a future trip through the verified-driver RPC", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "driver-user" } } }, error: null });
    mocks.from.mockImplementation((table: string) => makeVerifiedDriverQuery(table));
    mocks.rpc.mockResolvedValue({ data: "new-listing", error: null });
    render(<DriverPortal />);
    await screen.findByRole("heading", { name: "Publish a departure" });
    fireEvent.change(screen.getByLabelText("Vehicle"), { target: { value: "vehicle-1" } });
    fireEvent.change(screen.getByLabelText("Approved route"), { target: { value: "route-1" } });
    const departure = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const localDeparture = new Date(departure.getTime() - departure.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    fireEvent.change(screen.getByLabelText("Departure date and time"), { target: { value: localDeparture } });
    fireEvent.change(screen.getByLabelText("Fare per seat (R)"), { target: { value: "80" } });
    fireEvent.click(screen.getByRole("button", { name: "Publish trip" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("publish_listing", {
      p_vehicle_id: "vehicle-1",
      p_route_id: "route-1",
      p_depart_at: new Date(localDeparture).toISOString(),
      p_fare: 80,
    }));
    expect(await screen.findByText("Your trip has been published.")).toBeInTheDocument();
  });

  it("adds a vehicle with normalized registration and inactive-by-default status", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "driver-user" } } }, error: null });
    mocks.from.mockImplementation((table: string) => makeVerifiedDriverQuery(table));
    render(<DriverPortal />);
    await screen.findByRole("heading", { name: "Publish a departure" });
    fireEvent.change(screen.getByPlaceholderText("e.g. ABC 123 EC"), { target: { value: "abc 123 ec" } });
    fireEvent.change(screen.getByPlaceholderText("Toyota"), { target: { value: "Toyota" } });
    fireEvent.change(screen.getByPlaceholderText("Quantum"), { target: { value: "Quantum" } });
    fireEvent.click(screen.getByRole("button", { name: "Add vehicle" }));
    await waitFor(() => expect(mocks.insert).toHaveBeenCalledWith({
      driver_profile_id: "driver-user",
      registration: "ABC 123 EC",
      make: "Toyota",
      model: "Quantum",
      seat_capacity: 15,
      active: false,
    }));
    expect(await screen.findByText(/Vehicle saved. It remains inactive/i)).toBeInTheDocument();
  });

  it("lets the assigned driver record cash received for an accepted booking", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "driver-user" } } }, error: null });
    mocks.from.mockImplementation((table: string) => makeVerifiedDriverQuery(table, "accepted"));
    mocks.rpc.mockResolvedValue({ data: { booking_id: "booking-1", payment_id: "payment-1", amount: 160, status: "confirmed" }, error: null });
    render(<DriverPortal />);
    fireEvent.click(await screen.findByRole("button", { name: "Mark cash received" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("mark_cash_payment_received", { p_booking_id: "booking-1" }));
    expect(await screen.findByText("Cash payment of R160.00 recorded successfully.")).toBeInTheDocument();
  });

  it("allows the verified driver to mark a published trip completed", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "driver-user" } } }, error: null });
    mocks.from.mockImplementation((table: string) => makeVerifiedDriverQuery(table));
    mocks.rpc.mockResolvedValue({ error: null });
    render(<DriverPortal />);
    await screen.findByText("Fort Beaufort → Makhanda");
    fireEvent.click(screen.getByRole("button", { name: "Complete trip" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("complete_listing_trip", {
      p_listing_id: "listing-1",
    }));
    expect(await screen.findByText("Trip marked as completed.")).toBeInTheDocument();
  });

  it("lets the driver accept a pending passenger booking via the response RPC", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { user: { id: "driver-user" } } }, error: null });
    mocks.from.mockImplementation((table: string) => makeVerifiedDriverQuery(table));
    mocks.rpc.mockResolvedValue({ data: "accepted", error: null });
    render(<DriverPortal />);
    await screen.findByText("BK-0001 · 2 seat(s)");
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("respond_to_booking", {
      p_booking_id: "booking-1", p_decision: "accepted",
    }));
    expect(await screen.findByText("Booking accepted.")).toBeInTheDocument();
  });

  it("shows the passenger account sign-in gate to anonymous visitors", async () => {
    render(<PassengerAccount />);
    expect(await screen.findByRole("heading", { name: "Sign in to see your bookings" })).toBeInTheDocument();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("lets a passenger cancel their own upcoming booking through the secure RPC", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "passenger-user" } }, error: null });
    mocks.from.mockImplementation((table: string) => makePassengerBookingQuery(table));
    mocks.rpc.mockResolvedValue({ data: { booking_id: "booking-1", status: "cancelled", refund_status: "not_applicable" }, error: null });
    vi.spyOn(window, "confirm").mockReturnValue(true);
    render(<PassengerAccount />);
    await screen.findByRole("heading", { name: "My bookings" });
    fireEvent.click(await screen.findByRole("button", { name: /Cancel booking/i }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("cancel_booking", { p_booking_id: "booking-1" }));
    expect(await screen.findByText("Your booking has been cancelled.")).toBeInTheDocument();
  });

  it("updates the signed-in passenger display name", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "passenger-user" } }, error: null });
    mocks.from.mockImplementation((table: string) => makePassengerAccountQuery(table));
    render(<PassengerAccount />);
    await screen.findByRole("heading", { name: "Passenger profile" });
    fireEvent.change(screen.getByPlaceholderText("Your name"), { target: { value: "New Passenger Name" } });
    fireEvent.click(screen.getByRole("button", { name: /Save profile/i }));
    expect(await screen.findByText("Your passenger profile has been updated.")).toBeInTheDocument();
    expect(mocks.update).toHaveBeenCalledWith({ display_name: "New Passenger Name" });
  });

  it("allows an assigned association reviewer to verify a pending driver application", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "reviewer-user" } }, error: null });
    mocks.from.mockImplementation((table: string) => makeAssociationReviewerQuery(table));
    mocks.rpc.mockResolvedValue({ error: null });
    render(<AssociationReview />);
    expect(await screen.findByRole("heading", { name: "Test Driver" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(mocks.rpc).toHaveBeenCalledWith("review_driver_application", {
      p_driver_profile_id: "driver-applicant",
      p_decision: "verified",
      p_notes: "",
    }));
    expect(await screen.findByText(/application marked verified/i)).toBeInTheDocument();
  });

  it("saves a passenger pick-up location to the signed-in account", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "passenger-user" } }, error: null });
    mocks.from.mockImplementation((table: string) => makePassengerAccountQuery(table));
    render(<PassengerAccount />);
    await screen.findByRole("heading", { name: "Passenger profile" });
    fireEvent.change(screen.getByPlaceholderText("Home, work, campus…"), { target: { value: "Home" } });
    fireEvent.change(screen.getByPlaceholderText("Street, suburb or landmark"), { target: { value: "12 Main Road, Fort Beaufort" } });
    fireEvent.click(screen.getByRole("button", { name: "Save location" }));
    expect(await screen.findByText("Saved pick-up location added.")).toBeInTheDocument();
    expect(mocks.insert).toHaveBeenCalledWith({
      profile_id: "passenger-user",
      label: "Home",
      address: "12 Main Road, Fort Beaufort",
    });
  });

  it("lets an administrator enrol an authenticator and verify the AAL2 challenge", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: { id: "admin-user" } }, error: null });
    mocks.mfaGetAssurance.mockResolvedValueOnce({ data: { currentLevel: "aal1", nextLevel: "aal2" }, error: null })
      .mockResolvedValue({ data: { currentLevel: "aal2", nextLevel: "aal2" }, error: null });
    mocks.rpc.mockResolvedValue({ data: true, error: null });
    render(<AdminConsole />);
    expect(await screen.findByRole("heading", { name: "Secure administrator sign-in" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Set up authenticator/i }));
    expect(await screen.findByText("Manual setup key")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("123456"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify and continue" }));
    expect(await screen.findByRole("heading", { name: "BOOKA administration." })).toBeInTheDocument();
    expect(mocks.mfaVerify).toHaveBeenCalledWith({ factorId: "factor-1", challengeId: "challenge-1", code: "123456" });
  });

  it("keeps the administration console behind sign-in and MFA checks", async () => {
    render(<AdminConsole />);
    expect(await screen.findByRole("heading", { name: "Sign in required" })).toBeInTheDocument();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("shows the association reviewer sign-in gate to anonymous visitors", async () => {
    render(<AssociationReview />);
    expect(await screen.findByRole("heading", { name: "Sign in required" })).toBeInTheDocument();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
