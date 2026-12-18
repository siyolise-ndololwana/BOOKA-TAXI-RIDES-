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

describe("BOOKA route interaction smoke tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setupAnonymousUser();
  });

  afterEach(() => cleanup());

  it("renders the passenger ride search and pilot scope", async () => {
    render(<Index />);
    expect(screen.getByRole("heading", { name: "Where are you headed?" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Book a whole taxi/i })).toBeInTheDocument();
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
