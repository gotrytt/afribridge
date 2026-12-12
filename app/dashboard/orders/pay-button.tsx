"use client";

import { useState } from "react";
import { CreditCard, Lock } from "lucide-react";
import {
  confirmStripeOrderPayment,
  formatMoney,
  type EnrichedOrder,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

export function PayOrderButton({
  order,
  onPaid,
}: {
  order: EnrichedOrder;
  onPaid: () => void;
}) {
  const { firebaseUser } = useFirebase();
  const [pending, setPending] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [error, setError] = useState("");
  const [testPayload, setTestPayload] = useState<{
    paymentReference: string;
    stripeSessionId: string;
  } | null>(null);

  async function startStripePay() {
    if (!firebaseUser) return;
    setPending(true);
    setError("");
    try {
      const idToken = await firebaseUser.getIdToken();
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId: order.id,
          orderNumber: order.orderNumber,
          shippingAddress: order.shippingAddress,
          items:
            order.items.length > 0
              ? order.items.map((i) => ({
                  productId: i.productId,
                  name: i.name,
                  quantity: i.quantity,
                  unitAmountMinor: i.unitAmountMinor,
                  currency: order.currency,
                }))
              : [
                  {
                    productId: order.id,
                    name: `AfriBridge Order ${order.orderNumber}`,
                    quantity: 1,
                    unitAmountMinor: order.totalAmountMinor,
                    currency: order.currency,
                  },
                ],
        }),
      });
      const data = (await res.json()) as {
        mode?: string;
        url?: string;
        paymentReference?: string;
        stripeSessionId?: string;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Unable to start Stripe checkout.");

      if (data.mode === "stripe_hosted" && data.url) {
        window.location.assign(data.url);
        return;
      }

      setTestPayload({
        paymentReference:
          data.paymentReference ?? `pi_stripe_test_${Date.now().toString(36)}`,
        stripeSessionId:
          data.stripeSessionId ?? `cs_test_${Date.now().toString(36)}`,
      });
      setCardModalOpen(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to start Stripe payment.");
    } finally {
      setPending(false);
    }
  }

  async function confirmTestCard(e: React.FormEvent) {
    e.preventDefault();
    if (!testPayload) return;
    setPending(true);
    setError("");
    try {
      await confirmStripeOrderPayment({
        orderId: order.id,
        paymentReference: testPayload.paymentReference,
        stripeSessionId: testPayload.stripeSessionId,
      });
      setCardModalOpen(false);
      onPaid();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment confirmation failed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={startStripePay}
        disabled={pending}
        className="btn btn-primary"
      >
        <Lock className="w-4 h-4" />
        <span>
          {pending
            ? "Connecting to Stripe…"
            : `Pay ${formatMoney(order.totalAmountMinor, order.currency)} with Stripe`}
        </span>
      </button>

      {error && (
        <p role="alert" className="text-xs text-[#991b1b]">
          {error}
        </p>
      )}

      {cardModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Stripe Test Card Payment"
        >
          <form
            onSubmit={confirmTestCard}
            className="surface-card max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#14211a]">
                Stripe Checkout · {order.orderNumber}
              </h3>
              <span className="num text-base font-bold text-[#176b4b]">
                {formatMoney(order.totalAmountMinor, order.currency)}
              </span>
            </div>
            <p className="text-xs text-[#5c6a61]">
              Stripe test card mode active (4242 •••• •••• 4242). Configure{" "}
              <code className="num">STRIPE_SECRET_KEY</code> in Secrets for live
              hosted Stripe Checkout.
            </p>
            <div className="relative">
              <input
                defaultValue="4242 4242 4242 4242"
                required
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm num"
              />
              <CreditCard className="w-4 h-4 text-[#5c6a61] absolute right-3 top-3" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                defaultValue="12 / 28"
                required
                className="px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm num"
              />
              <input
                defaultValue="424"
                required
                className="px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm num"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCardModalOpen(false)}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" disabled={pending} className="btn btn-primary">
                {pending ? "Confirming…" : "Authorize Stripe Payment"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
