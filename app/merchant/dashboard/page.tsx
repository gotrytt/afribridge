"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Package, Plus, ShoppingBag, Store } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SignOutButton } from "@/components/sign-out-button";
import type { DemoMerchant, DemoOrder, DemoProduct } from "@/lib/demo-data/types";
import {
  formatMoney,
  getMerchantByOwner,
  listMerchantOrders,
  listMerchantProducts,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

export default function MerchantDashboardPage() {
  const router = useRouter();
  const { authReady, firebaseUser } = useFirebase();

  const [merchant, setMerchant] = useState<DemoMerchant | null>(null);
  const [products, setProducts] = useState<DemoProduct[]>([]);
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (authReady && !firebaseUser) {
      router.replace("/sign-in?next=/merchant/dashboard");
    }
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let active = true;
    Promise.all([
      getMerchantByOwner(firebaseUser.uid),
      listMerchantProducts(firebaseUser.uid).catch(() => []),
      listMerchantOrders(firebaseUser.uid).catch(() => []),
    ])
      .then(([m, prods, ords]) => {
        if (!active) return;
        setMerchant(m);
        setProducts(prods);
        setOrders(ords);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser]);

  if (!authReady || !firebaseUser || loading) {
    return (
      <main className="min-h-screen bg-[#faf9f6]">
        <SiteHeader />
        <div className="max-w-6xl mx-auto px-6 py-10 space-y-4">
          <div className="h-10 w-60 skeleton-line" />
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="h-32 skeleton-line rounded-2xl" />
            <div className="h-32 skeleton-line rounded-2xl" />
            <div className="h-32 skeleton-line rounded-2xl" />
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <section className="max-w-6xl w-full mx-auto px-6 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[rgba(20,33,26,0.09)] pb-5">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              Merchant Workspace
            </p>
            <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#14211a]">
              {merchant ? merchant.name : "Your Maker Storefront"}
            </h1>
            <p className="mt-1 text-sm text-[#5c6a61]">
              {merchant
                ? `Status: ${merchant.status.replace(/_/g, " ")} · ${merchant.city ?? "Nigeria"}`
                : "Apply once to publish products for immediate Stripe checkout."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {merchant?.status === "approved" && (
              <Link href="/merchant/products/new" className="btn btn-primary">
                <Plus className="w-4 h-4" />
                <span>Add Product</span>
              </Link>
            )}
            <Link href="/merchant/orders" className="btn btn-secondary">
              <ShoppingBag className="w-4 h-4" />
              <span>Stripe Orders ({orders.length})</span>
            </Link>
            <SignOutButton />
          </div>
        </div>

        {!merchant ? (
          <div className="surface-card p-10 text-center space-y-4">
            <Store className="w-10 h-10 mx-auto text-[#176b4b]" />
            <h2 className="text-xl font-bold text-[#14211a]">
              No merchant storefront registered yet
            </h2>
            <p className="text-sm text-[#5c6a61] max-w-md mx-auto">
              Submit your business profile to list products on AfriBridge and
              receive direct GBP orders via Stripe.
            </p>
            <Link href="/merchant/apply" className="btn btn-primary">
              Apply as a Merchant
            </Link>
          </div>
        ) : (
          <>
            <div className="grid sm:grid-cols-3 gap-4">
              <div className="surface-card p-5">
                <p className="text-xs text-[#5c6a61]">Published & Draft Listings</p>
                <p className="mt-1 text-3xl font-extrabold num text-[#14211a]">
                  {products.length}
                </p>
              </div>
              <div className="surface-card p-5">
                <p className="text-xs text-[#5c6a61]">Stripe Orders Received</p>
                <p className="mt-1 text-3xl font-extrabold num text-[#14211a]">
                  {orders.length}
                </p>
              </div>
              <div className="surface-card p-5">
                <p className="text-xs text-[#5c6a61]">Verification State</p>
                <p className="mt-1 text-xl font-bold capitalize text-[#176b4b]">
                  {merchant.status.replace(/_/g, " ")}
                </p>
              </div>
            </div>

            <div className="surface-card overflow-hidden">
              <div className="px-6 py-4 border-b border-[rgba(20,33,26,0.09)] flex items-center justify-between">
                <h2 className="text-lg font-bold text-[#14211a]">
                  Your Product Catalogue
                </h2>
                {merchant.status === "approved" && (
                  <Link
                    href="/merchant/products/new"
                    className="text-sm font-semibold text-[#176b4b] hover:underline"
                  >
                    + New listing
                  </Link>
                )}
              </div>

              {products.length === 0 ? (
                <div className="p-10 text-center text-sm text-[#5c6a61]">
                  <Package className="w-8 h-8 mx-auto text-[#8a978e] mb-2" />
                  No products published yet.
                </div>
              ) : (
                <div className="divide-y divide-[rgba(20,33,26,0.07)]">
                  {products.map((p) => (
                    <div
                      key={p.id}
                      className="px-6 py-4 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <img
                          src={p.imageUrl || "/images/products/adire-kimono.jpg"}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-12 h-12 rounded-lg object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#14211a] truncate">
                            {p.name}
                          </p>
                          <p className="text-xs text-[#5c6a61] capitalize">
                            {p.status} · MOQ {p.minimumOrderQuantity}
                          </p>
                        </div>
                      </div>
                      <span className="num text-sm font-bold text-[#14211a] shrink-0">
                        {formatMoney(p.priceAmountMinor, p.currency)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}
