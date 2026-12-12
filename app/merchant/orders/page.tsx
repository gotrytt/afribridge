"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import type { DemoOrder, OrderStatus } from "@/lib/demo-data/types";
import {
  advanceMerchantOrderStatus,
  formatMoney,
  listMerchantOrders,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  confirmed: "processing",
  processing: "ready_for_dispatch",
  ready_for_dispatch: "dispatched",
  dispatched: "delivered",
};

export default function MerchantOrdersPage() {
  const router = useRouter();
  const { authReady, firebaseUser } = useFirebase();
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    if (!firebaseUser) return;
    setLoading(true);
    try {
      const list = await listMerchantOrders(firebaseUser.uid);
      setOrders(list);
    } finally {
      setLoading(false);
    }
  }, [firebaseUser]);

  useEffect(() => {
    if (authReady && !firebaseUser) {
      router.replace("/sign-in?next=/merchant/orders");
    }
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void loadOrders();
    }
  }, [authReady, firebaseUser, loadOrders]);

  async function handleAdvance(orderId: string, nextStatus: OrderStatus) {
    setUpdatingId(orderId);
    try {
      await advanceMerchantOrderStatus(orderId, nextStatus);
      await loadOrders();
    } finally {
      setUpdatingId(null);
    }
  }

  if (!authReady || !firebaseUser) {
    return (
      <main className="min-h-screen bg-[#faf9f6]">
        <SiteHeader />
        <div className="max-w-5xl mx-auto px-6 py-10">
          <div className="h-44 skeleton-line rounded-2xl" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <section className="max-w-5xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="flex items-center justify-between border-b border-[rgba(20,33,26,0.09)] pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              Merchant Fulfillment
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-[#14211a]">
              Incoming Stripe Orders
            </h1>
          </div>
          <Link href="/merchant/dashboard" className="btn btn-secondary">
            Back to Merchant Portal
          </Link>
        </div>

        {loading ? (
          <div className="h-40 skeleton-line rounded-2xl" />
        ) : orders.length === 0 ? (
          <div className="surface-card p-10 text-center text-sm text-[#5c6a61]">
            No customer Stripe orders assigned to your workshop yet.
          </div>
        ) : (
          <div className="space-y-4">
            {orders.map((order) => {
              const next = NEXT_STATUS[order.status];
              return (
                <div
                  key={order.id}
                  className="surface-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <h2 className="text-lg font-bold num text-[#14211a]">
                      {order.orderNumber}
                    </h2>
                    <p className="text-xs text-[#5c6a61] mt-1">
                      Ship to: {order.shippingAddress}
                    </p>
                    <p className="text-xs font-semibold text-[#176b4b] capitalize mt-1">
                      Status: {order.status.replace(/_/g, " ")} · Payment{" "}
                      {order.paymentStatus}
                    </p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="num text-lg font-bold text-[#14211a]">
                      {formatMoney(order.totalAmountMinor, order.currency)}
                    </span>
                    {next && (
                      <button
                        type="button"
                        disabled={updatingId === order.id}
                        onClick={() => handleAdvance(order.id, next)}
                        className="btn btn-primary text-xs"
                      >
                        {updatingId === order.id
                          ? "Updating…"
                          : `Mark ${next.replace(/_/g, " ")}`}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
