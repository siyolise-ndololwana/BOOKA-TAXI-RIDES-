import { createClient } from "npm:@supabase/supabase-js@2";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, apikey, content-type, x-client-info, paystack-signature, x-paystack-signature",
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
async function hmac(secret: string, message: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-512" },
    false,
    ["sign"],
  );
  const bytes = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)),
  );
  return Array.from(bytes)
    .map((x) => x.toString(16).padStart(2, "0"))
    .join("");
}
function equalHex(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function verify(raw: string, req: Request) {
  const modern = req.headers.get("Paystack-Signature"),
    webhookSecret = Deno.env.get("PAYSTACK_WEBHOOK_SECRET");
  if (modern && webhookSecret) {
    let timestamp = "";
    const signatures: string[] = [];
    for (const part of modern.split(",")) {
      const i = part.indexOf("=");
      if (i < 0) continue;
      const k = part.slice(0, i).trim(),
        v = part.slice(i + 1).trim();
      if (k === "t") timestamp = v;
      if (k === "v1") {
        const j = v.indexOf(":");
        if (j > 0) signatures.push(v.slice(j + 1));
      }
    }
    const t = Number(timestamp);
    if (Number.isFinite(t) && Math.abs(Math.floor(Date.now() / 1000) - t) <= 300) {
      const expected = await hmac(webhookSecret, timestamp + "." + raw);
      if (signatures.some((sig) => equalHex(sig, expected))) return true;
    }
  }
  const legacy = req.headers.get("x-paystack-signature"),
    secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (legacy && secret && equalHex(legacy, await hmac(secret, raw))) return true;
  return false;
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" });
  try {
    const raw = await req.text();
    if (!(await verify(raw, req))) return reply(401, { error: "Invalid Paystack signature" });
    const event = JSON.parse(raw),
      data = event.data ?? {},
      admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"));
    if (event.event === "charge.success" || event.event === "charge.failed") {
      const reference = String(data.reference ?? "");
      const { data: payment, error } = await admin
        .from("payments")
        .select("id,total_amount,status")
        .eq("provider", "paystack")
        .eq("provider_reference", reference)
        .maybeSingle();
      if (error) throw error;
      if (payment && payment.status === "pending") {
        if (
          event.event === "charge.success" &&
          data.status === "success" &&
          data.currency === "ZAR" &&
          Math.round(Number(payment.total_amount) * 100) === Number(data.amount)
        ) {
          const { error: e } = await admin
            .from("payments")
            .update({ status: "confirmed", updated_at: new Date().toISOString() })
            .eq("id", payment.id)
            .eq("status", "pending");
          if (e) throw e;
        }
        if (event.event === "charge.failed") {
          const { error: e } = await admin
            .from("payments")
            .update({ status: "failed", updated_at: new Date().toISOString() })
            .eq("id", payment.id)
            .eq("status", "pending");
          if (e) throw e;
        }
      }
    } else if (
      ["refund.pending", "refund.processing", "refund.processed", "refund.failed"].includes(
        event.event,
      )
    ) {
      const reference = String(data.refund_reference ?? data.reference ?? "");
      if (reference) {
        const { data: refund, error } = await admin
          .from("refunds")
          .select("id,payment_id")
          .eq("provider", "paystack")
          .eq("provider_reference", reference)
          .maybeSingle();
        if (error) throw error;
        if (refund) {
          const status =
            event.event === "refund.processed"
              ? "completed"
              : event.event === "refund.failed"
                ? "failed"
                : "pending";
          const { error: e } = await admin
            .from("refunds")
            .update({ status, updated_at: new Date().toISOString() })
            .eq("id", refund.id);
          if (e) throw e;
          if (status !== "pending") {
            const { error: pe } = await admin
              .from("payments")
              .update({
                status: status === "completed" ? "refunded" : "confirmed",
                updated_at: new Date().toISOString(),
              })
              .eq("id", refund.payment_id);
            if (pe) throw pe;
          }
        }
      }
    }
    return reply(200, { received: true });
  } catch (error) {
    console.error("paystack-webhook", error);
    return reply(500, { error: "Webhook processing failed" });
  }
});
