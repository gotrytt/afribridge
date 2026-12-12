import { NextResponse } from "next/server";
import { z } from "zod";
import firebaseConfig from "@/firebase-applet-config.json";
import { SEED_PRODUCTS } from "@/lib/demo-data/products";
import { getStripe } from "@/lib/payments/stripe";

export const runtime = "nodejs";

const itemSchema = z.object({
  productId: z.string().min(1).max(128),
  name: z.string().min(1).max(160),
  quantity: z.number().int().min(1).max(500),
  unitAmountMinor: z.number().int().min(100).max(50000000),
  currency: z.enum(["GBP", "NGN", "USD"]).default("GBP"),
});

const postSchema = z.object({
  orderId: z.string().min(1).max(128),
  orderNumber: z.string().min(1).max(64),
  shippingAddress: z.string().min(5).max(500),
  items: z.array(itemSchema).min(1).max(20),
});

async function verifyFirebaseBearer(authHeader: string | null): Promise<{
  uid: string;
  email: string | null;
} | null> {
  if (!authHeader?.startsWith("Bearer ")) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${firebaseConfig.apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken }),
        cache: "no-store",
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return { uid: user.localId, email: user.email ?? null };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const caller = await verifyFirebaseBearer(request.headers.get("authorization"));
  if (!caller) {
    return NextResponse.json(
      { error: "Please sign in before paying with Stripe." },
      { status: 401 },
    );
  }

  const parsed = postSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid bag items or shipping address." },
      { status: 400 },
    );
  }

  const seedMap = new Map(SEED_PRODUCTS.map((p) => [p.id, p]));
  const verifiedItems = parsed.data.items.map((item) => {
    const catalog = seedMap.get(item.productId);
    const unitAmountMinor =
      catalog?.priceAmountMinor ?? item.unitAmountMinor;
    return {
      productId: item.productId,
      name: catalog?.name ?? item.name,
      quantity: item.quantity,
      unitAmountMinor,
      currency: (catalog?.currency ?? item.currency).toLowerCase(),
    };
  });

  const subtotalMinor = verifiedItems.reduce(
    (sum, i) => sum + i.unitAmountMinor * i.quantity,
    0,
  );
  const shippingMinor = subtotalMinor >= 12000 ? 0 : 1400;
  const totalAmountMinor = subtotalMinor + shippingMinor;

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey || (!stripeKey.startsWith("sk_test_") && !stripeKey.startsWith("sk_live_"))) {
    return NextResponse.json({
      mode: "stripe_test_element",
      orderId: parsed.data.orderId,
      orderNumber: parsed.data.orderNumber,
      subtotalMinor,
      shippingMinor,
      totalAmountMinor,
      currency: "GBP",
      stripeSessionId: `cs_test_${Date.now().toString(36)}`,
      paymentReference: `pi_stripe_test_${Date.now().toString(36)}`,
    });
  }

  const originHeader = request.headers.get("origin");
  const appUrl = (
    originHeader ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  ).replace(/\/$/, "");

  try {
    const stripe = getStripe();
    const lineItems = verifiedItems.map((item) => ({
      quantity: item.quantity,
      price_data: {
        currency: item.currency,
        unit_amount: item.unitAmountMinor,
        product_data: {
          name: item.name,
        },
      },
    }));

    if (shippingMinor > 0) {
      lineItems.push({
        quantity: 1,
        price_data: {
          currency: "gbp",
          unit_amount: shippingMinor,
          product_data: {
            name: "UK Tracked Air Courier Delivery",
          },
        },
      });
    }

    const session = await stripe.checkout.sessions.create(
      {
        mode: "payment",
        customer_email: caller.email ?? undefined,
        client_reference_id: parsed.data.orderId,
        line_items: lineItems,
        metadata: {
          orderId: parsed.data.orderId,
          orderNumber: parsed.data.orderNumber,
          buyerId: caller.uid,
        },
        success_url: `${appUrl}/dashboard/orders?payment=stripe_success&session_id={CHECKOUT_SESSION_ID}&orderId=${encodeURIComponent(parsed.data.orderId)}`,
        cancel_url: `${appUrl}/dashboard?payment=cancelled`,
      },
      { idempotencyKey: `afribridge-${parsed.data.orderId}` },
    );

    if (!session.url) {
      throw new Error("Stripe Checkout did not return a redirect URL.");
    }

    return NextResponse.json({
      mode: "stripe_hosted",
      url: session.url,
      sessionId: session.id,
      subtotalMinor,
      shippingMinor,
      totalAmountMinor,
    });
  } catch (error) {
    console.error("[AfriBridge Stripe Checkout]", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Unable to create Stripe Checkout session.",
      },
      { status: 502 },
    );
  }
}

export async function GET(request: Request) {
  const caller = await verifyFirebaseBearer(request.headers.get("authorization"));
  if (!caller) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("session_id");
  if (!sessionId) {
    return NextResponse.json({ error: "session_id is required" }, { status: 400 });
  }

  const stripeKey = process.env.STRIPE_SECRET_KEY;
  if (!stripeKey) {
    return NextResponse.json({ paid: false, error: "Stripe key not configured" }, { status: 400 });
  }

  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId);
    return NextResponse.json({
      paid: session.payment_status === "paid",
      status: session.status,
      paymentReference:
        typeof session.payment_intent === "string"
          ? session.payment_intent
          : session.id,
      orderId: session.metadata?.orderId ?? null,
    });
  } catch {
    return NextResponse.json({ paid: false, error: "Unable to verify session" }, { status: 502 });
  }
}
