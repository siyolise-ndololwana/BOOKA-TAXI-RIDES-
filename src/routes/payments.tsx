import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  CreditCard,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { NotificationBell } from "@/components/NotificationBell";

export const Route = createFileRoute("/payments")({
  head: () => ({
    meta: [
      { title: "Payments | BOOKA" },
      {
        name: "description",
        content: "Securely pay for accepted BOOKA rides and review payment status.",
      },
    ],
  }),
  component: PaymentsPage,
});
type Booking = Tables<"bookings">;
type Payment = Tables<"payments">;
function PaymentsPage() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [selected, setSelected] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: auth, error: ae } = await supabase.auth.getUser();
      if (ae) throw ae;
      if (!auth.user) {
        setBookings([]);
        setPayments([]);
        setError("Sign in to view your BOOKA payments.");
        return;
      }
      const { data: b, error: be } = await supabase
        .from("bookings")
        .select("*")
        .eq("passenger_profile_id", auth.user.id)
        .order("created_at", { ascending: false })
        .limit(50);
      if (be) throw be;
      const rows = b ?? [];
      setBookings(rows);
      const ids = rows.map((x) => x.id);
      if (!ids.length) {
        setPayments([]);
        return;
      }
      const { data: p, error: pe } = await supabase
        .from("payments")
        .select("*")
        .in("booking_id", ids)
        .order("created_at", { ascending: false });
      if (pe) throw pe;
      setPayments(p ?? []);
      const acceptedPending = (p ?? []).find(
        (x) =>
          x.status === "pending" &&
          rows.some(
            (bk) =>
              bk.id === x.booking_id && bk.status === "accepted" && bk.payment_method === "online",
          ),
      );
      setSelected((current) => current || acceptedPending?.booking_id || "");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load payment information.");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void refresh();
    const params = new URLSearchParams(window.location.search);
    if (params.get("reference"))
      setMessage(
        "Paystack has returned you to BOOKA. We're checking payment confirmation; this can take a moment.",
      );
  }, [refresh]);
  const acceptedPending = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.status === "pending" &&
          bookings.some(
            (b) =>
              b.id === p.booking_id && b.status === "accepted" && b.payment_method === "online",
          ),
      ),
    [payments, bookings],
  );
  async function pay() {
    if (!selected || !email.trim()) return;
    setProcessing(true);
    setError("");
    setMessage("");
    try {
      const { data, error: e } = await supabase.functions.invoke("paystack-initialize", {
        body: { booking_id: selected, email: email.trim() },
      });
      if (e) throw e;
      if (!data?.authorization_url)
        throw new Error(data?.error ?? "Paystack did not return a checkout link.");
      window.location.assign(data.authorization_url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start secure checkout.");
    } finally {
      setProcessing(false);
    }
  }
  const bookingById = new Map(bookings.map((b) => [b.id, b]));
  const currency = (amount: number) =>
    new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR" }).format(Number(amount));
  return (
    <main className="min-h-screen bg-[#f8f8f4] pb-24 text-[#17231f]">
      <header className="flex h-16 items-center justify-between border-b border-[#e6eae4] bg-white px-5">
        <Link to="/more" className="flex items-center gap-2 text-sm font-bold">
          <ArrowLeft size={17} />
          More
        </Link>
        <span className="text-xs font-extrabold tracking-[.16em] text-[#728078]">PAYMENTS</span>
        <NotificationBell />
      </header>
      <section className="mx-auto max-w-2xl space-y-5 px-4 py-7">
        <div>
          <span className="text-xs font-extrabold tracking-[.18em] text-[#e15b3f]">
            PAYMENT CENTRE
          </span>
          <h1 className="mt-2 text-3xl font-extrabold">Your payments.</h1>
          <p className="mt-2 text-sm text-[#68756c]">
            Pay only after a driver accepts your online booking. BOOKA confirms payment through
            Paystack's server-side webhook.
          </p>
        </div>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        {message && (
          <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">
            {message}
          </p>
        )}
        <section className="rounded-2xl border border-[#e5e9e3] bg-white p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[#edf3ed] text-[#284e3d]">
              <CreditCard size={21} />
            </span>
            <div>
              <h2 className="font-bold">Secure online checkout</h2>
              <p className="mt-1 text-xs text-[#748077]">Paystack · ZAR</p>
            </div>
          </div>
          {loading ? (
            <p className="mt-4 flex items-center gap-2 text-sm text-[#68756c]">
              <LoaderCircle className="animate-spin" size={16} />
              Loading your bookings…
            </p>
          ) : !acceptedPending.length ? (
            <p className="mt-4 rounded-xl bg-[#f6f7f4] p-4 text-sm leading-6 text-[#68756c]">
              There are no accepted online bookings awaiting payment. When a driver accepts an
              online booking, it will appear here.{" "}
              <Link to="/my-bookings" className="font-bold text-[#284e3d] underline">
                View my rides
              </Link>
              .
            </p>
          ) : (
            <>
              <label className="mt-4 block text-xs font-bold text-[#68756c]">
                BOOKING TO PAY
                <select
                  value={selected}
                  onChange={(e) => setSelected(e.target.value)}
                  className="mt-2 min-h-12 w-full rounded-xl border border-[#dfe5de] bg-white px-3 text-sm"
                >
                  {acceptedPending.map((p) => {
                    const b = bookingById.get(p.booking_id);
                    return (
                      <option key={p.id} value={p.booking_id}>
                        {b?.reference ?? p.booking_id} · {currency(p.total_amount)}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="mt-4 block text-xs font-bold text-[#68756c]">
                EMAIL FOR YOUR PAYMENT RECEIPT
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-2 min-h-12 w-full rounded-xl border border-[#dfe5de] bg-white px-3 text-sm font-medium"
                />
              </label>
              <button
                onClick={() => void pay()}
                disabled={processing || !selected || !email.trim()}
                className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#284e3d] px-4 text-sm font-bold text-white disabled:opacity-50"
              >
                {processing ? (
                  <>
                    <LoaderCircle className="animate-spin" size={17} />
                    Opening secure checkout…
                  </>
                ) : (
                  <>
                    Continue to Paystack <CreditCard size={17} />
                  </>
                )}
              </button>
            </>
          )}
          <p className="mt-3 flex items-start gap-2 text-xs leading-5 text-[#879188]">
            <ShieldCheck size={15} className="mt-0.5 shrink-0" />
            Card and bank details are entered only on Paystack's hosted checkout. BOOKA never stores
            card numbers.
          </p>
        </section>
        <section className="rounded-2xl border border-[#e5e9e3] bg-white p-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-xl bg-[#edf3ed] text-[#284e3d]">
              <Banknote size={21} />
            </span>
            <div>
              <h2 className="font-bold">Cash to the driver</h2>
              <p className="mt-1 text-xs text-[#748077]">Available for cash bookings</p>
            </div>
          </div>
          <p className="mt-4 text-sm leading-6 text-[#68756c]">
            For cash bookings, pay the driver directly. The assigned driver records collection in
            BOOKA, which updates your payment ledger.
          </p>
        </section>
        <section className="rounded-2xl border border-[#e5e9e3] bg-white p-5">
          <h2 className="font-bold">Payment history</h2>
          {loading ? (
            <p className="mt-3 text-sm text-[#748077]">Loading…</p>
          ) : !payments.length ? (
            <p className="mt-3 text-sm text-[#748077]">No payment records yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-[#edf0eb]">
              {payments.map((p) => (
                <div key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <div>
                    <p className="text-sm font-bold">{currency(p.total_amount)}</p>
                    <p className="mt-1 text-xs text-[#748077]">
                      {bookingById.get(p.booking_id)?.reference ?? "BOOKA booking"} · {p.provider}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#f2f5f1] px-3 py-1 text-xs font-semibold capitalize text-[#526158]">
                    {p.status.replaceAll("_", " ")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
        <div className="flex items-start gap-2 text-xs leading-5 text-[#879188]">
          <CheckCircle2 size={15} className="mt-0.5 shrink-0" />A successful return from checkout
          does not itself mark a booking paid. BOOKA waits for the signed Paystack webhook to
          confirm the exact amount and currency.
        </div>
      </section>
    </main>
  );
}
