"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CheckCircle2, Package, ShoppingBag } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import {
  confirmStripeOrderPayment,
  formatMoney,
  listBuyerOrders,
  type EnrichedOrder,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";
import { PayOrderButton } from "./pay-button";

function BuyerOrdersInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { authReady, firebaseUser } = useFirebase();

  const [orders, setOrders] = useState<EnrichedOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const list = await listBuyerOrders(firebaseUser.uid);
      setOrders(list);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (authReady && !firebaseUser) {
      router.replace("/sign-in?next=/dashboard/orders");
    }
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const payment = searchParams.get("payment");
    const sessionId = searchParams.get("session_id");
    const orderId = searchParams.get("orderId");

    if (payment === "stripe_success" && sessionId && orderId) {
      firebaseUser
        .getIdToken()
        .then((token) =>
          fetch(
            `/api/payments/checkout?session_id=${encodeURIComponent(sessionId)}`,
            { headers: { Authorization: `Bearer ${token}` } },
          ),
        )
        .then((r) => r.json())
        .then(async (data: { paid?: boolean; paymentReference?: string }) => {
          if (data.paid) {
            await confirmStripeOrderPayment({
              orderId,
              paymentReference: data.paymentReference || sessionId,
              stripeSessionId: sessionId,
            });
            setBanner("Stripe payment confirmed. Your order is now being prepared.");
          }
          await loadOrders();
        })
        .catch(() => {
          void loadOrders();
        });
    } else {
      void loadOrders();
    }
  }, [authReady, firebaseUser, searchParams, loadOrders]);

  if (!authReady || !firebaseUser) {
    return (
      <main className="min-h-screen bg-[#faf9f6]">
        <SiteHeader />
        <div className="max-w-5xl mx-auto px-6 py-10 space-y-4">
          <div className="h-10 w-48 skeleton-line" />
          <div className="h-44 w-full skeleton-line rounded-2xl" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <section className="max-w-5xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[rgba(20,33,26,0.09)] pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              Stripe Order History
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#14211a]">
              Your orders & deliveries
            </h1>
          </div>
          <Link href="/dashboard" className="btn btn-primary">
            <ShoppingBag className="w-4 h-4" />
            <span>Continue shopping</span>
          </Link>
        </div>

        {banner && (
          <div
            role="status"
            className="p-4 rounded-xl bg-[#eef7f0] border border-[#cfe5d4] text-[#176b4b] text-sm flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{banner}</span>
          </div>
        )}

        {loading ? (
          <div className="space-y-4">
            {[1, 2].map((n) => (
              <div key={n} className="h-40 skeleton-line rounded-2xl" />
            ))}
          </div>
        ) : orders.length === 0 ? (
          <div className="surface-card p-12 text-center">
            <Package className="w-10 h-10 mx-auto text-[#8a978e]" />
            <h2 className="mt-4 text-xl font-bold text-[#14211a]">
              No orders placed yet
            </h2>
            <p className="mt-2 text-sm text-[#5c6a61]">
              Add products to your bag in the Buyer Store and check out directly
              with Stripe.
            </p>
            <Link href="/dashboard" className="btn btn-primary mt-6">
              Browse ready-to-buy products
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => (
              <article key={order.id} className="surface-card p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[rgba(20,33,26,0.07)] pb-4">
                  <div>
                    <p className="text-xs text-[#5c6a61]">
                      {order.merchantName} ·{" "}
                      <span className="num">
                        {new Date(order.createdAt).toLocaleDateString("en-GB")}
                      </span>
                    </p>
                    <h2 className="text-lg font-bold num text-[#14211a]">
                      {order.orderNumber}
                    </h2>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-xl font-extrabold num text-[#14211a]">
                      {formatMoney(order.totalAmountMinor, order.currency)}
                    </div>
                    <div className="text-xs font-semibold text-[#176b4b] capitalize mt-0.5">
                      {order.status.replace(/_/g, " ")} · Stripe{" "}
                      {order.paymentStatus}
                    </div>
                  </div>
                </div>

                {order.items.length > 0 && (
                  <div className="grid sm:grid-cols-2 gap-3">
                    {order.items.map((item, idx) => (
                      <div
                        key={`${order.id}-${idx}`}
                        className="flex items-center gap-3 p-2.5 rounded-xl bg-[#faf9f6] border border-[rgba(20,33,26,0.06)]"
                      >
                        <img
                          src={
                            item.imageUrl || "/images/products/adire-kimono.jpg"
                          }
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#14211a] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#5c6a61] num">
                            Qty {item.quantity} ×{" "}
                            {formatMoney(item.unitAmountMinor, order.currency)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 text-xs text-[#5c6a61]">
                  <div>
                    <span>Ship to: </span>
                    <span className="text-[#14211a] font-medium">
                      {order.shippingAddress}
                    </span>
                    {order.paymentReference && (
                      <span className="block mt-1 num">
                        Stripe Ref: {order.paymentReference}
                      </span>
                    )}
                  </div>
                  {order.status === "pending_payment" && (
                    <PayOrderButton order={order} onPaid={loadOrders} />
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function BuyerOrdersPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#faf9f6]" />}>
      <BuyerOrdersInner />
    </Suspense>
  );
}
