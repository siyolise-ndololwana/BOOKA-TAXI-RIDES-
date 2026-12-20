import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
const env = (name: string) => {
  const value = Deno.env.get(name);
  if (!value) throw new Error(name + " is not configured");
  return value;
};
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  try {
    const authorization = req.headers.get("Authorization");
    if (!authorization) return reply(401, { error: "Sign in is required" });
    const url = env("SUPABASE_URL"),
      userClient = createClient(url, env("SUPABASE_ANON_KEY"), {
        global: { headers: { Authorization: authorization } },
      });
    const {
      data: { user },
      error: ae,
    } = await userClient.auth.getUser();
    if (ae || !user) return reply(401, { error: "Your session is invalid or expired" });
    const { booking_id: bookingId } = await req.json();
    const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"));
    const { data: booking, error: be } = await admin
      .from("bookings")
      .select("id,passenger_profile_id,status")
      .eq("id", String(bookingId))
      .maybeSingle();
    if (be) throw be;
    if (!booking || booking.passenger_profile_id !== user.id || booking.status !== "cancelled")
      return reply(404, { error: "Cancelled booking not found" });
    const { data: payment, error: pe } = await admin
      .from("payments")
      .select("id,provider,provider_reference,status")
      .eq("booking_id", booking.id)
      .maybeSingle();
    if (pe) throw pe;
    if (
      !payment ||
      payment.provider !== "paystack" ||
      payment.status !== "refund_pending" ||
      !payment.provider_reference
    )
      return reply(409, { error: "No confirmed Paystack payment is awaiting refund" });
    const { data: refund, error: re } = await admin
      .from("refunds")
      .select("id,amount,status,provider,provider_reference")
      .eq("payment_id", payment.id)
      .maybeSingle();
    if (re) throw re;
    if (!refund || refund.provider !== "paystack" || refund.status !== "pending")
      return reply(409, { error: "Refund is not eligible for processing" });
    const reference = refund.provider_reference ?? "BOOKA_REFUND_" + refund.id.replaceAll("-");
    if (!refund.provider_reference) {
      const { error: reserveError } = await admin
        .from("refunds")
        .update({ provider_reference: reference, updated_at: new Date().toISOString() })
        .eq("id", refund.id)
        .eq("status", "pending")
        .is("provider_reference", null);
      if (reserveError) throw reserveError;
    }
    const secret = env("PAYSTACK_SECRET_KEY");
    type RefundApiResponse = {
      status?: boolean;
      message?: string;
      data?: { reference?: string; status?: string };
    };
    let result: RefundApiResponse | null = null;
    const existingResponse = await fetch(
      "https://api.paystack.co/refund?reference=" + encodeURIComponent(reference),
      { headers: { Authorization: "Bearer " + secret } },
    );
    if (existingResponse.ok) {
      const existing = await existingResponse.json();
      if (existing.status && Array.isArray(existing.data) && existing.data.length)
        result = { status: true, message: "Existing refund recovered", data: existing.data[0] };
    }
    if (!result) {
      const response = await fetch("https://api.paystack.co/refund", {
        method: "POST",
        headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
        body: JSON.stringify({
          transaction: payment.provider_reference,
          amount: Math.round(Number(refund.amount) * 100),
          currency: "ZAR",
          customer_note: "BOOKA booking cancellation",
          merchant_note: "BOOKA refund " + refund.id,
          reference,
        }),
      });
      const created = await response.json();
      if (response.status === 409) {
        const retry = await fetch(
          "https://api.paystack.co/refund?reference=" + encodeURIComponent(reference),
          { headers: { Authorization: "Bearer " + secret } },
        );
        const found = await retry.json();
        if (retry.ok && found.status && Array.isArray(found.data) && found.data.length)
          result = { status: true, message: "Existing refund recovered", data: found.data[0] };
      } else if (response.ok && created.status) result = created;
      if (!result)
        return reply(502, { error: created.message ?? "Paystack could not start the refund" });
    }
    const providerReference = String(result.data?.reference ?? reference),
      status =
        result.data?.status === "processed"
          ? "completed"
          : result.data?.status === "failed"
            ? "failed"
            : "pending";
    const { error: updateError } = await admin
      .from("refunds")
      .update({
        provider_reference: providerReference,
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", refund.id)
      .eq("status", "pending");
    if (updateError) throw updateError;
    if (status !== "pending") {
      const { error: e } = await admin
        .from("payments")
        .update({
          status: status === "completed" ? "refunded" : "confirmed",
          updated_at: new Date().toISOString(),
        })
        .eq("id", payment.id);
      if (e) throw e;
    }
    return reply(200, { status, message: result.message ?? "Refund submitted to Paystack" });
  } catch (error) {
    console.error("paystack-refund", error);
    return reply(500, {
      error: error instanceof Error ? error.message : "Refund processing failed",
    });
  }
});
