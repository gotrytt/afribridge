import { NextResponse } from "next/server";
import Stripe from "stripe";
import { pool } from "@/lib/db";
import { getStripe } from "@/lib/payments/stripe";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return NextResponse.json({ error: "Webhook signature configuration is missing." }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = getStripe().webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  const supported = [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
    "checkout.session.expired",
  ];
  if (!supported.includes(event.type)) return NextResponse.json({ received: true });

  const checkout = event.data.object as Stripe.Checkout.Session;
  const orderId = checkout.metadata?.orderId;
  const paymentId = checkout.metadata?.paymentTransactionId;
  if (!orderId || !paymentId) return NextResponse.json({ received: true });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const order = await client.query<{
      id: string; buyer_id: string; organization_id: string; currency: string; total_amount_minor: string;
    }>(
      "SELECT id,buyer_id,organization_id,currency,total_amount_minor::text FROM orders WHERE id=$1 FOR UPDATE",
      [orderId]
    );
    if (!order.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Order not found for webhook." }, { status: 500 });
    }

    const payment = await client.query<{ id: string; provider_reference: string | null; amount_minor: string; currency: string }>(
      "SELECT id,provider_reference,amount_minor::text,currency FROM payment_transactions WHERE id=$1 AND order_id=$2 AND buyer_id=$3 AND provider='stripe' FOR UPDATE",
      [paymentId, orderId, order.rows[0].buyer_id]
    );
    if (!payment.rowCount) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Payment attempt not found; retry webhook." }, { status: 500 });
    }
    const currentPayment = payment.rows[0];
    if (currentPayment.provider_reference && currentPayment.provider_reference !== checkout.id) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Checkout session does not match this payment attempt." }, { status: 400 });
    }

    const inserted = await client.query(
      "INSERT INTO payment_webhook_events(provider_event_id,payment_transaction_id,event_type) VALUES($1,$2,$3) ON CONFLICT(provider_event_id) DO NOTHING RETURNING provider_event_id",
      [event.id, paymentId, event.type]
    );
    if (!inserted.rowCount) {
      await client.query("COMMIT");
      return NextResponse.json({ received: true, duplicate: true });
    }

    const row = order.rows[0];
    const amountMatches =
      checkout.amount_total === Number(row.total_amount_minor) &&
      checkout.amount_total === Number(currentPayment.amount_minor) &&
      String(checkout.currency || "").toUpperCase() === row.currency.trim().toUpperCase() &&
      String(checkout.currency || "").toUpperCase() === currentPayment.currency.trim().toUpperCase();

    const successfulEvent = ["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.type);
    const verifiedPaid = successfulEvent && checkout.payment_status === "paid" && amountMatches;
    let status: "succeeded" | "processing" | "failed" | "cancelled" | "disputed";
    if (successfulEvent && !amountMatches) status = "disputed";
    else if (verifiedPaid) status = "succeeded";
    else if (event.type === "checkout.session.expired") status = "cancelled";
    else if (event.type === "checkout.session.async_payment_failed") status = "failed";
    else status = "processing";

    await client.query(
      "UPDATE payment_transactions SET provider_reference=$1,provider_event_id=$2,status=$3,paid_at=CASE WHEN $3='succeeded' THEN now() ELSE paid_at END,raw_event=$4::jsonb WHERE id=$5",
      [checkout.id, event.id, status, JSON.stringify(event), paymentId]
    );

    if (verifiedPaid) {
      await client.query(
        "UPDATE orders SET status='confirmed',updated_at=now() WHERE id=$1 AND status='pending_payment'",
        [row.id]
      );
      await client.query(
        "INSERT INTO audit_logs(actor_id,organization_id,action,entity_type,entity_id,metadata) VALUES($1,$2,'payment_confirmed','order',$3,$4::jsonb)",
        [row.buyer_id, row.organization_id, row.id, JSON.stringify({ provider: "stripe", eventId: event.id, checkoutSessionId: checkout.id })]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Stripe webhook processing failed", error);
    return NextResponse.json({ error: "Webhook processing failed; Stripe may retry this event." }, { status: 500 });
  } finally {
    client.release();
  }
  return NextResponse.json({ received: true });
}
