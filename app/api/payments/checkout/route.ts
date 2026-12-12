import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { pool } from "@/lib/db";
import { getStripe } from "@/lib/payments/stripe";

export const runtime = "nodejs";
const schema = z.object({ orderId: z.string().uuid() });

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "A valid orderId is required." }, { status: 400 });

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !key.startsWith("sk_test_")) {
    return NextResponse.json({ error: "Stripe test mode is not configured. Add a Stripe test secret key in Vercel." }, { status: 503 });
  }

  const result = await pool.query<{
    id: string; order_number: string; currency: string; total_amount_minor: string; status: string;
  }>(
    "SELECT id,order_number,currency,total_amount_minor::text,status FROM orders WHERE id=$1 AND buyer_id=$2 LIMIT 1",
    [parsed.data.orderId, session.user.id]
  );
  const order = result.rows[0];
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  if (order.status !== "pending_payment") return NextResponse.json({ error: "This order is not awaiting payment." }, { status: 409 });

  const amount = Number(order.total_amount_minor);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return NextResponse.json({ error: "This order amount is invalid. Contact the merchant." }, { status: 400 });
  }
  if (!/^[a-z]{3}$/i.test(order.currency.trim())) {
    return NextResponse.json({ error: "The order currency is invalid." }, { status: 400 });
  }

  const stripe = getStripe();
  const alreadyPaid = await pool.query(
    "SELECT 1 FROM payment_transactions WHERE order_id=$1 AND provider='stripe' AND status='succeeded' LIMIT 1",
    [order.id]
  );
  if (alreadyPaid.rowCount) return NextResponse.json({ error: "This order has already been paid." }, { status: 409 });

  // Reuse an existing open Checkout Session to prevent duplicate active attempts.
  const pending = await pool.query<{ id: string; provider_reference: string }>(
    "SELECT id,provider_reference FROM payment_transactions WHERE order_id=$1 AND provider='stripe' AND status IN ('created','pending','processing') AND provider_reference IS NOT NULL ORDER BY created_at DESC LIMIT 1",
    [order.id]
  );
  if (pending.rows[0]) {
    try {
      const existing = await stripe.checkout.sessions.retrieve(pending.rows[0].provider_reference);
      if (existing.status === "open" && existing.url) return NextResponse.json({ url: existing.url });
      if (existing.status === "complete") {
        if (existing.payment_status === "paid") {
          return NextResponse.json({ error: "Payment is being confirmed. Refresh your orders in a moment." }, { status: 409 });
        }
        await pool.query("UPDATE payment_transactions SET status='processing' WHERE id=$1 AND status<>'succeeded'", [pending.rows[0].id]);
        return NextResponse.json({ error: "This payment is still processing. Please wait for confirmation before trying again." }, { status: 409 });
      }
      await pool.query("UPDATE payment_transactions SET status='cancelled' WHERE id=$1 AND status<>'succeeded'", [pending.rows[0].id]);
    } catch {
      await pool.query("UPDATE payment_transactions SET status='failed' WHERE id=$1 AND status<>'succeeded'", [pending.rows[0].id]);
    }
  }

  const attempt = await pool.query<{ id: string }>(
    "INSERT INTO payment_transactions(order_id,buyer_id,provider,status,amount_minor,currency) VALUES($1,$2,'stripe','created',$3,$4) RETURNING id",
    [order.id, session.user.id, amount, order.currency]
  );
  const paymentId = attempt.rows[0].id;
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/$/, "");

  try {
    const checkout = await stripe.checkout.sessions.create({
      mode: "payment",
      client_reference_id: order.id,
      line_items: [{
        quantity: 1,
        price_data: {
          currency: order.currency.trim().toLowerCase(),
          unit_amount: amount,
          product_data: { name: `AfriBridge Commerce order ${order.order_number}` },
        },
      }],
      metadata: { orderId: order.id, orderNumber: order.order_number, paymentTransactionId: paymentId },
      payment_intent_data: { metadata: { orderId: order.id, orderNumber: order.order_number, paymentTransactionId: paymentId } },
      success_url: `${appUrl}/dashboard/orders?payment=return`,
      cancel_url: `${appUrl}/dashboard/orders?payment=cancelled`,
    }, { idempotencyKey: `africommerce-payment-${paymentId}` });

    if (!checkout.url) throw new Error("Stripe did not return a hosted Checkout URL.");
    await pool.query(
      "UPDATE payment_transactions SET provider_reference=$1,status='pending' WHERE id=$2",
      [checkout.id, paymentId]
    );
    return NextResponse.json({ url: checkout.url });
  } catch (error) {
    await pool.query("UPDATE payment_transactions SET status='failed' WHERE id=$1", [paymentId]);
    console.error("Stripe Checkout session creation failed", error);
    return NextResponse.json({ error: "Unable to start Stripe Checkout. Please try again or contact support." }, { status: 502 });
  }
}
