"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ShoppingBag } from "lucide-react";
import type { DemoCategory } from "@/lib/demo-data/types";
import { formatMoney, type EnrichedProduct } from "@/lib/firebase/firestore";
import { useCart } from "@/lib/cart/provider";
import { useFirebase } from "@/lib/firebase/provider";
import { SiteHeader } from "./site-header";

export function HomeShowcase({
  categories,
  products,
}: {
  categories: DemoCategory[];
  products: EnrichedProduct[];
}) {
  const { addItem } = useCart();
  const { firebaseUser } = useFirebase();
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [addedId, setAddedId] = useState<string | null>(null);

  const visibleProducts = products
    .filter(
      (p) => selectedCategory === "all" || p.categorySlug === selectedCategory,
    )
    .slice(0, 8);

  function handleQuickAdd(product: EnrichedProduct) {
    addItem(product, product.minimumOrderQuantity || 1, false);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev));
    }, 1500);
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      {/* Section 1: Storefront Hero */}
      <section className="max-w-7xl w-full mx-auto px-6 pt-10 pb-14 lg:py-16 grid lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6 reveal-enter">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
            Verified Nigerian Workshops · Direct UK Delivery
          </p>
          <h1 className="text-4xl sm:text-5xl lg:text-[56px] font-extrabold tracking-tight text-[#14211a] leading-[1.06]">
            Nigerian craft, ready for instant Stripe checkout.
          </h1>
          <p className="text-base sm:text-lg text-[#5c6a61] leading-relaxed max-w-xl">
            Shop hand-dyed Adire textiles, whipped shea skincare, roasted Kano
            pantry staples, and vegetable-tanned leatherwear directly from Lagos,
            Abuja and Ibadan workshops.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              href={firebaseUser ? "/dashboard" : "/marketplace"}
              className="btn btn-primary px-6 py-3"
            >
              <span>{firebaseUser ? "Open Buyer Store" : "Shop Marketplace"}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link href="/concierge" className="btn btn-secondary px-5 py-3">
              Ask AI Concierge
            </Link>
          </div>
          <div className="pt-4 border-t border-[rgba(20,33,26,0.09)] grid grid-cols-3 gap-4 max-w-lg">
            <div>
              <div className="text-lg font-bold num text-[#14211a]">£120+</div>
              <div className="text-xs text-[#5c6a61]">Free UK air shipping</div>
            </div>
            <div>
              <div className="text-lg font-bold num text-[#14211a]">5–7 days</div>
              <div className="text-xs text-[#5c6a61]">Tracked courier delivery</div>
            </div>
            <div>
              <div className="text-lg font-bold num text-[#14211a]">Stripe</div>
              <div className="text-xs text-[#5c6a61]">Instant GBP checkout</div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="h-full min-h-[340px] rounded-2xl overflow-hidden border border-[rgba(20,33,26,0.09)] bg-[#eceae2] relative">
            <img
              src="/images/products/adire-kimono.jpg"
              alt="Hand-dyed indigo Adire Kimono crafted in Lagos"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent text-white">
              <p className="text-xs text-white/80">
                Abeni Studio · Ikoyi, Lagos
              </p>
              <div className="mt-1 flex items-center justify-between gap-4">
                <p className="text-lg font-bold">Hand-dyed Adire Kimono</p>
                <span className="num text-base font-bold">£48.00</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Ready-to-Buy Catalogue */}
      <section className="max-w-7xl w-full mx-auto px-6 py-12 border-t border-[rgba(20,33,26,0.09)]">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              Curated Collection
            </p>
            <h2 className="mt-1 text-3xl font-extrabold tracking-tight text-[#14211a]">
              Available for immediate purchase
            </h2>
          </div>
          <Link
            href="/marketplace"
            className="text-sm font-semibold text-[#176b4b] hover:underline whitespace-nowrap"
          >
            View all {products.length} products →
          </Link>
        </div>

        {/* Interactive Category Segmented Filter */}
        <div
          className="flex items-center gap-2 overflow-x-auto pb-3 mb-6"
          role="tablist"
          aria-label="Filter products by category"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory("all")}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === "all"
                ? "bg-[#14211a] text-white"
                : "bg-[#f3f2ec] text-[#5c6a61] hover:text-[#14211a]"
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.slug)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat.slug
                  ? "bg-[#14211a] text-white"
                  : "bg-[#f3f2ec] text-[#5c6a61] hover:text-[#14211a]"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {visibleProducts.map((product) => (
            <article key={product.id} className="product-tile">
              <Link
                href={`/marketplace/${product.slug}`}
                className="block aspect-[4/3] bg-[#f3f2ec] overflow-hidden"
              >
                <img
                  src={product.imageUrl || "/images/products/adire-kimono.jpg"}
                  alt={product.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </Link>
              <div className="p-4 flex-1 flex flex-col">
                <p className="text-xs text-[#5c6a61] truncate">
                  {product.categoryName} · {product.merchantName}
                </p>
                <Link
                  href={`/marketplace/${product.slug}`}
                  className="mt-1.5 text-base font-bold text-[#14211a] hover:text-[#176b4b] transition-colors line-clamp-1"
                >
                  {product.name}
                </Link>
                <div className="mt-auto pt-4 flex items-center justify-between gap-2 border-t border-[rgba(20,33,26,0.06)]">
                  <span className="text-base font-bold num text-[#14211a]">
                    {formatMoney(product.priceAmountMinor, product.currency)}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleQuickAdd(product)}
                    className="btn btn-secondary px-3 py-1.5 text-xs"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{addedId === product.id ? "Added" : "Add to bag"}</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Section 3: Craftsmanship & Direct Corridor */}
      <section className="bg-[#f3f2ec] border-t border-[rgba(20,33,26,0.09)]">
        <div className="max-w-7xl mx-auto px-6 py-14 grid md:grid-cols-2 gap-10 items-center">
          <div className="space-y-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              Lagos to London Corridor
            </p>
            <h2 className="text-3xl font-extrabold tracking-tight text-[#14211a]">
              Direct pricing, zero middlemen, Stripe buyer protection.
            </h2>
            <p className="text-sm text-[#5c6a61] leading-relaxed">
              Every listed maker is vetted before publishing to AfriBridge. Checkout
              happens directly in GBP via Stripe with transparent air courier fees
              and real-time dispatch tracking inside your Orders workspace.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="surface-card p-5">
              <div className="text-2xl font-extrabold num text-[#14211a]">6</div>
              <p className="text-xs text-[#5c6a61] mt-1">
                Approved Nigerian artisan hubs
              </p>
            </div>
            <div className="surface-card p-5">
              <div className="text-2xl font-extrabold num text-[#14211a]">GBP</div>
              <p className="text-xs text-[#5c6a61] mt-1">
                Transparent UK landed checkout
              </p>
            </div>
            <div className="surface-card p-5">
              <div className="text-2xl font-extrabold num text-[#14211a]">100%</div>
              <p className="text-xs text-[#5c6a61] mt-1">
                Tracked courier dispatch
              </p>
            </div>
            <div className="surface-card p-5">
              <div className="text-2xl font-extrabold num text-[#14211a]">AI</div>
              <p className="text-xs text-[#5c6a61] mt-1">
                Catalogue concierge matching
              </p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-[rgba(20,33,26,0.09)] bg-white">
        <div className="max-w-7xl mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#5c6a61]">
          <span>AfriBridge Commerce · Nigerian-to-UK Cross-Border Storefront</span>
          <div className="flex items-center gap-5">
            <Link href="/marketplace" className="hover:text-[#14211a]">
              Marketplace
            </Link>
            <Link href="/concierge" className="hover:text-[#14211a]">
              AI Concierge
            </Link>
            <Link href="/merchant/apply" className="hover:text-[#14211a]">
              Become a Seller
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
