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
  return { query, travelDate };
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

  it("queries live listings for a valid passenger search", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: /Search available rides/i }));
    expect(await screen.findByText("No available rides found.")).toBeInTheDocument();
    expect(mocks.from).toHaveBeenCalledWith("listing_availability");
  });

  it("sends an OTP request only after a valid international phone number is entered", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: /Passenger sign in/i }));
    fireEvent.change(screen.getByPlaceholderText("+27 82 123 4567"), { target: { value: "+27821234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    expect(await screen.findByRole("heading", { name: "Enter your verification code." })).toBeInTheDocument();
    expect(mocks.signInWithOtp).toHaveBeenCalledWith({ phone: "+27821234567" });
  });

  it("submits the six-digit SMS verification code to Supabase", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: /Passenger sign in/i }));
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
    const { query, travelDate } = makeRideSearchQuery();
    mocks.getSession.mockResolvedValue({
      data: { session: { user: { id: "passenger-user" } } }, error: null,
    });
    mocks.from.mockReturnValue(query);
    mocks.rpc.mockResolvedValue({
      data: {
        booking_id: "booking-1",
        reference: "BK-0001",
        response_deadline: new Date(Date.now() + 600000).toISOString(),
        payment_id: null,
        seats: 1,
        status: "requested",
      },
      error: null,
    });
    render(<Index />);
    fireEvent.change(screen.getByRole("textbox", { name: "Travel date" }), {
      target: { value: new Date(travelDate.getTime() - travelDate.getTimezoneOffset() * 60000).toISOString().slice(0, 10) },
    });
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

  it("keeps whole-taxi booking disabled and explains the pilot limitation", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: /Book a whole taxi/i }));
    expect(await screen.findByRole("status")).toHaveTextContent("Whole-taxi bookings are not enabled");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("does not send an SMS when the phone number is invalid", async () => {
    render(<Index />);
    fireEvent.click(screen.getByRole("button", { name: /Passenger sign in/i }));
    fireEvent.change(screen.getByPlaceholderText("+27 82 123 4567"), { target: { value: "0821234567" } });
    fireEvent.click(screen.getByRole("button", { name: "Send verification code" }));
    expect(screen.getAllByText(/Enter your phone number with country code/i)).toHaveLength(2);
    expect(mocks.signInWithOtp).not.toHaveBeenCalled();
  });

  it("shows the driver sign-in gate to anonymous visitors", async () => {
    render(<DriverPortal />);
    expect(await screen.findByRole("heading", { name: "Sign in to continue" })).toBeInTheDocument();
    expect(mocks.from).not.toHaveBeenCalled();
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

  it("shows the passenger account sign-in gate to anonymous visitors", async () => {
    render(<PassengerAccount />);
    expect(await screen.findByRole("heading", { name: "Sign in to see your bookings" })).toBeInTheDocument();
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("shows the association reviewer sign-in gate to anonymous visitors", async () => {
    render(<AssociationReview />);
    expect(await screen.findByRole("heading", { name: "Sign in required" })).toBeInTheDocument();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
