"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/admin-nav";
import type { OrderStatus } from "@/lib/demo-data/types";
import {
  adminListOrders,
  adminUpdateOrderStatus,
  formatMoney,
  type EnrichedOrder,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

const ORDER_STATUSES: OrderStatus[] = [
  "pending_payment",
  "confirmed",
  "processing",
  "ready_for_dispatch",
  "dispatched",
  "delivered",
  "completed",
  "cancelled",
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const { authReady, firebaseUser, isAdmin } = useFirebase();
  const [orders, setOrders] = useState<EnrichedOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      setOrders(await adminListOrders());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && !firebaseUser)
      router.replace("/sign-in?next=/admin/orders");
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (authReady && firebaseUser && isAdmin) void loadOrders();
    else if (authReady) setLoading(false);
  }, [authReady, firebaseUser, isAdmin, loadOrders]);

  async function handleStatusChange(orderId: string, status: OrderStatus) {
    await adminUpdateOrderStatus(orderId, status);
    await loadOrders();
  }

  return (
    <AdminShell
      title="Stripe Orders"
      subtitle="Monitor direct buyer payments and international courier fulfillment across all workshops."
    >
      {loading ? (
        <div className="h-56 skeleton-line rounded-2xl" />
      ) : orders.length === 0 ? (
        <div className="surface-card p-10 text-center text-sm text-[#5c6a61]">
          No Stripe orders placed yet.
        </div>
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[rgba(20,33,26,0.09)] text-xs text-[#5c6a61]">
                <th className="px-5 py-3.5 font-semibold">Order</th>
                <th className="px-5 py-3.5 font-semibold">Merchant</th>
                <th className="px-5 py-3.5 font-semibold">Amount</th>
                <th className="px-5 py-3.5 font-semibold">Stripe</th>
                <th className="px-5 py-3.5 font-semibold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(20,33,26,0.07)]">
              {orders.map((o) => (
                <tr key={o.id} className="hover:bg-[#faf9f6]">
                  <td className="px-5 py-3.5 font-bold num text-[#14211a]">
                    {o.orderNumber}
                  </td>
                  <td className="px-5 py-3.5 text-[#5c6a61]">{o.merchantName}</td>
                  <td className="px-5 py-3.5 num font-semibold">
                    {formatMoney(o.totalAmountMinor, o.currency)}
                  </td>
                  <td className="px-5 py-3.5 text-xs capitalize">
                    {o.paymentStatus}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <select
                      value={o.status}
                      onChange={(e) =>
                        handleStatusChange(o.id, e.target.value as OrderStatus)
                      }
                      aria-label={`Order ${o.orderNumber} status`}
                      className="px-3 py-1.5 rounded-lg border border-[rgba(20,33,26,0.16)] bg-white text-xs"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AdminShell>
  );
}
