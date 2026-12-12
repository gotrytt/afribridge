"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  X,
} from "lucide-react";
import { useCart } from "@/lib/cart/provider";
import {
  confirmStripeOrderPayment,
  createDirectOrder,
  formatMoney,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

type CheckoutResponse =
  | {
      mode: "stripe_hosted";
      url: string;
      sessionId: string;
    }
  | {
      mode: "stripe_test_element";
      orderId: string;
      orderNumber: string;
      stripeSessionId: string;
      paymentReference: string;
      totalAmountMinor: number;
    };

export function CartDrawer() {
  const router = useRouter();
  const { firebaseUser, profile } = useFirebase();
  const {
    items,
    isOpen,
    totalCount,
    subtotalMinor,
    shippingMinor,
    totalMinor,
    closeDrawer,
    updateQuantity,
    removeItem,
    clearBag,
  } = useCart();

  const [recipientName, setRecipientName] = useState("");
  const [streetAddress, setStreetAddress] = useState(
    "42 Peckham High Street, London",
  );
  const [postcode, setPostcode] = useState("SE15 5DP");
  const [step, setStep] = useState<"bag" | "stripe_card" | "paid">("bag");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeOrder, setActiveOrder] = useState<{
    orderId: string;
    orderNumber: string;
    paymentReference: string;
    stripeSessionId: string;
  } | null>(null);

  const [cardNumber, setCardNumber] = useState("4242 4242 4242 4242");
  const [cardExpiry, setCardExpiry] = useState("12 / 28");
  const [cardCvc, setCardCvc] = useState("424");

  if (!isOpen) return null;

  const fullName =
    recipientName.trim() ||
    profile?.name ||
    firebaseUser?.displayName ||
    "AfriBridge Buyer";
  const formattedAddress = `${fullName}, ${streetAddress.trim()}, ${postcode.trim()}, United Kingdom`;

  async function startStripeCheckout() {
    if (!firebaseUser) {
      closeDrawer();
      router.push("/sign-in?next=/dashboard");
      return;
    }
    if (items.length === 0) return;
    if (!streetAddress.trim() || !postcode.trim()) {
      setError("Please enter your UK street address and postcode.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      const primaryItem = items[0];
      const { orderId, orderNumber } = await createDirectOrder({
        buyerId: firebaseUser.uid,
        organizationId: primaryItem.organizationId,
        merchantOwnerId: primaryItem.merchantOwnerId,
        currency: primaryItem.currency,
        subtotalMinor,
        shippingMinor,
        totalAmountMinor: totalMinor,
        shippingAddress: formattedAddress,
        items: items.map((i) => ({
          productId: i.productId,
          name: i.name,
          quantity: i.quantity,
          unitAmountMinor: i.unitAmountMinor,
          imageUrl: i.imageUrl,
        })),
        status: "pending_payment",
        paymentStatus: "pending",
      });

      const idToken = await firebaseUser.getIdToken();
      const res = await fetch("/api/payments/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          orderId,
          orderNumber,
          shippingAddress: formattedAddress,
          items: items.map((i) => ({
            productId: i.productId,
            name: i.name,
            quantity: i.quantity,
            unitAmountMinor: i.unitAmountMinor,
            currency: i.currency,
          })),
        }),
      });

      const data = (await res.json()) as CheckoutResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Unable to start Stripe checkout.");
      }

      if (data.mode === "stripe_hosted" && data.url) {
        clearBag();
        window.location.assign(data.url);
        return;
      }

      if (data.mode === "stripe_test_element") {
        setActiveOrder({
          orderId: data.orderId,
          orderNumber: data.orderNumber,
          paymentReference: data.paymentReference,
          stripeSessionId: data.stripeSessionId,
        });
        setStep("stripe_card");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to initialize Stripe payment.",
      );
    } finally {
      setPending(false);
    }
  }

  async function completeStripeCardTest(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOrder) return;
    setPending(true);
    setError(null);
    try {
      await confirmStripeOrderPayment({
        orderId: activeOrder.orderId,
        paymentReference: activeOrder.paymentReference,
        stripeSessionId: activeOrder.stripeSessionId,
      });
      clearBag();
      setStep("paid");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to confirm Stripe payment.",
      );
    } finally {
      setPending(false);
    }
  }

  function handleResetAndClose() {
    setStep("bag");
    setError(null);
    setActiveOrder(null);
    closeDrawer();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Stripe Checkout"
    >
      <div
        className="flex-1"
        onClick={handleResetAndClose}
        aria-hidden="true"
      />
      <aside className="drawer-enter w-full max-w-md bg-[#faf9f6] h-full flex flex-col border-l border-[rgba(20,33,26,0.12)] shadow-2xl">
        <div className="px-6 py-5 bg-white border-b border-[rgba(20,33,26,0.09)] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#176b4b]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#14211a]">
              {step === "bag"
                ? `Your Bag (${totalCount})`
                : step === "stripe_card"
                  ? "Stripe Checkout"
                  : "Payment Confirmed"}
            </h2>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            className="p-2 rounded-lg text-[#5c6a61] hover:bg-[#f3f2ec] hover:text-[#14211a] transition-colors"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {error && (
            <div
              role="alert"
              className="mb-4 p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm"
            >
              {error}
            </div>
          )}

          {step === "paid" && activeOrder ? (
            <div className="py-8 text-center">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#e6f4ec] text-[#176b4b] flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h3 className="mt-4 text-xl font-bold text-[#14211a]">
                Order {activeOrder.orderNumber} Confirmed
              </h3>
              <p className="mt-2 text-sm text-[#5c6a61] leading-relaxed">
                Your Stripe payment succeeded and the Nigerian merchant workshop has
                been notified to prepare UK air courier dispatch.
              </p>
              <div className="mt-6 p-4 rounded-xl bg-white border border-[rgba(20,33,26,0.09)] text-left text-xs space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#5c6a61]">Stripe Reference</span>
                  <span className="num font-semibold text-[#14211a]">
                    {activeOrder.paymentReference}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5c6a61]">Delivery Destination</span>
                  <span className="text-[#14211a] font-medium truncate max-w-[200px]">
                    {postcode}, UK
                  </span>
                </div>
              </div>
              <div className="mt-6 flex flex-col gap-2.5">
                <Link
                  href="/dashboard/orders"
                  onClick={handleResetAndClose}
                  className="btn btn-primary w-full py-3"
                >
                  Track order in Orders <ArrowRight className="w-4 h-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleResetAndClose}
                  className="btn btn-secondary w-full py-2.5"
                >
                  Continue shopping
                </button>
              </div>
            </div>
          ) : step === "stripe_card" && activeOrder ? (
            <form onSubmit={completeStripeCardTest} className="space-y-4">
              <div className="p-4 rounded-xl bg-white border border-[rgba(20,33,26,0.1)]">
                <div className="flex items-center justify-between text-xs text-[#5c6a61]">
                  <span>Order {activeOrder.orderNumber}</span>
                  <span className="font-semibold text-[#176b4b]">Stripe Test Card</span>
                </div>
                <div className="mt-1 text-2xl font-bold num text-[#14211a]">
                  {formatMoney(totalMinor, "GBP")}
                </div>
                <p className="mt-2 text-xs text-[#5c6a61]">
                  Stripe test card simulator active (add{" "}
                  <code className="num">STRIPE_SECRET_KEY</code> in Settings &gt; Secrets
                  to launch hosted Stripe Checkout).
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Card number
                </label>
                <div className="relative">
                  <input
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 pr-10 rounded-xl bg-white border border-[rgba(20,33,26,0.16)] text-sm num"
                  />
                  <CreditCard className="w-4 h-4 text-[#5c6a61] absolute right-3 top-3" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                    Expiry
                  </label>
                  <input
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.16)] text-sm num"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                    CVC
                  </label>
                  <input
                    value={cardCvc}
                    onChange={(e) => setCardCvc(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.16)] text-sm num"
                  />
                </div>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={pending}
                  className="btn btn-primary w-full py-3"
                >
                  <Lock className="w-4 h-4" />
                  {pending
                    ? "Authorizing Stripe payment…"
                    : `Pay ${formatMoney(totalMinor, "GBP")} with Stripe`}
                </button>
                <button
                  type="button"
                  onClick={() => setStep("bag")}
                  className="btn btn-ghost w-full"
                >
                  Back to bag
                </button>
              </div>
            </form>
          ) : items.length === 0 ? (
            <div className="py-16 text-center">
              <ShoppingBag className="w-10 h-10 mx-auto text-[#8a978e]" />
              <h3 className="mt-4 text-lg font-bold text-[#14211a]">
                Your shopping bag is empty
              </h3>
              <p className="mt-2 text-sm text-[#5c6a61]">
                Browse curated Nigerian products and add items for instant Stripe
                checkout.
              </p>
              <Link
                href="/dashboard"
                onClick={handleResetAndClose}
                className="btn btn-primary mt-6"
              >
                Explore products
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item.productId}
                  className="p-3.5 rounded-xl bg-white border border-[rgba(20,33,26,0.09)] flex gap-3.5"
                >
                  <img
                    src={item.imageUrl || "/images/products/adire-kimono.jpg"}
                    alt={item.name}
                    referrerPolicy="no-referrer"
                    className="w-18 h-18 w-[72px] h-[72px] rounded-lg object-cover shrink-0 bg-[#f3f2ec]"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-[#5c6a61] truncate">
                      {item.merchantName}
                    </p>
                    <h4 className="text-sm font-semibold text-[#14211a] truncate">
                      {item.name}
                    </h4>
                    <p className="text-sm font-bold num text-[#14211a] mt-1">
                      {formatMoney(item.unitAmountMinor * item.quantity, item.currency)}
                    </p>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[rgba(20,33,26,0.14)] rounded-lg bg-[#faf9f6]">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity - 1)
                          }
                          className="p-1.5 text-[#14211a] hover:bg-[#ecebe4] rounded-l-lg"
                          aria-label={`Decrease ${item.name} quantity`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2.5 text-xs font-semibold num">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.productId, item.quantity + 1)
                          }
                          className="p-1.5 text-[#14211a] hover:bg-[#ecebe4] rounded-r-lg"
                          aria-label={`Increase ${item.name} quantity`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        className="p-1.5 text-[#5c6a61] hover:text-[#b42318]"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <div className="pt-4 border-t border-[rgba(20,33,26,0.09)] space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5c6a61]">
                  UK Delivery Details
                </h3>
                <input
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder={profile?.name || "Recipient full name"}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.14)] text-sm"
                />
                <div className="grid grid-cols-3 gap-2.5">
                  <input
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                    placeholder="Street & city"
                    required
                    className="col-span-2 px-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.14)] text-sm"
                  />
                  <input
                    value={postcode}
                    onChange={(e) => setPostcode(e.target.value)}
                    placeholder="Postcode"
                    required
                    className="px-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.14)] text-sm uppercase"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {step === "bag" && items.length > 0 && (
          <div className="px-6 py-5 bg-white border-t border-[rgba(20,33,26,0.09)] space-y-3">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5c6a61]">
                <span>Subtotal</span>
                <span className="num text-[#14211a]">
                  {formatMoney(subtotalMinor, "GBP")}
                </span>
              </div>
              <div className="flex justify-between text-[#5c6a61]">
                <span>UK Air Courier (Free over £120)</span>
                <span className="num text-[#14211a]">
                  {shippingMinor === 0
                    ? "Free"
                    : formatMoney(shippingMinor, "GBP")}
                </span>
              </div>
              <div className="flex justify-between text-base font-bold text-[#14211a] pt-2 border-t border-[rgba(20,33,26,0.08)]">
                <span>Total</span>
                <span className="num">{formatMoney(totalMinor, "GBP")}</span>
              </div>
            </div>

            {firebaseUser ? (
              <button
                type="button"
                disabled={pending}
                onClick={startStripeCheckout}
                className="btn btn-primary w-full py-3"
              >
                <Lock className="w-4 h-4" />
                {pending ? "Starting Stripe Checkout…" : "Pay now with Stripe"}
              </button>
            ) : (
              <button
                type="button"
                onClick={startStripeCheckout}
                className="btn btn-primary w-full py-3"
              >
                Sign in to pay with Stripe <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
