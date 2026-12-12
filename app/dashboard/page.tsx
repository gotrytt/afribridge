"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Zap,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SignOutButton } from "@/components/sign-out-button";
import { useCart } from "@/lib/cart/provider";
import { SEED_CATEGORIES } from "@/lib/demo-data/categories";
import { SEED_MERCHANTS } from "@/lib/demo-data/merchants";
import { SEED_PRODUCTS } from "@/lib/demo-data/products";
import type { DemoCategory } from "@/lib/demo-data/types";
import {
  formatMoney,
  getSeedStatus,
  listBuyerOrders,
  listCategories,
  listPublicProducts,
  seedMarketplaceToFirestore,
  type EnrichedOrder,
  type EnrichedProduct,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

const INITIAL_PRODUCTS: EnrichedProduct[] = SEED_PRODUCTS.filter(
  (p) => p.status === "published",
).map((p) => {
  const merchant = SEED_MERCHANTS.find((m) => m.id === p.organizationId);
  const category = SEED_CATEGORIES.find((c) => c.id === p.categoryId);
  return {
    ...p,
    merchantName: merchant?.name ?? "Nigerian Maker",
    merchantSlug: merchant?.slug ?? "nigerian-maker",
    merchantCity: merchant?.city ?? "Lagos",
    categoryName: category?.name ?? "Artisanal",
    categorySlug: category?.slug ?? null,
  };
});

export default function BuyerDashboardPage() {
  const router = useRouter();
  const { authReady, firebaseUser, profile, isAdmin } = useFirebase();
  const { addItem, totalCount, totalMinor, openDrawer } = useCart();

  const [categories, setCategories] = useState<DemoCategory[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<EnrichedProduct[]>(INITIAL_PRODUCTS);
  const [orders, setOrders] = useState<EnrichedOrder[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [addedId, setAddedId] = useState<string | null>(null);
  const [seeded, setSeeded] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [seedMessage, setSeedMessage] = useState<string | null>(null);

  useEffect(() => {
    if (authReady && !firebaseUser) {
      router.replace("/sign-in?next=/dashboard");
    }
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    let active = true;
    Promise.all([
      listCategories(),
      listPublicProducts(),
      listBuyerOrders(firebaseUser.uid).catch(() => []),
      getSeedStatus(),
    ]).then(([cats, prods, buyerOrders, seedState]) => {
      if (!active) return;
      if (cats.length > 0) setCategories(cats);
      if (prods.length > 0) setProducts(prods);
      setOrders(buyerOrders);
      setSeeded(seedState.seeded);
    });
    return () => {
      active = false;
    };
  }, [authReady, firebaseUser]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const catOk =
        selectedCategory === "all" || p.categorySlug === selectedCategory;
      const searchOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q) ||
        (p.categoryName?.toLowerCase().includes(q) ?? false);
      return catOk && searchOk;
    });
  }, [products, selectedCategory, search]);

  async function handleAdminSeed() {
    if (!firebaseUser) return;
    setSeeding(true);
    setSeedMessage(null);
    try {
      const res = await seedMarketplaceToFirestore(firebaseUser.uid);
      setSeeded(true);
      setSeedMessage(
        `Seeded ${res.productsAdded} products, ${res.usersAdded} test users, and ${res.ordersAdded} Stripe test orders into Firestore.`,
      );
      const [refreshedProducts, refreshedOrders] = await Promise.all([
        listPublicProducts(),
        listBuyerOrders(firebaseUser.uid).catch(() => []),
      ]);
      if (refreshedProducts.length > 0) setProducts(refreshedProducts);
      setOrders(refreshedOrders);
    } catch (err) {
      setSeedMessage(
        err instanceof Error ? err.message : "Unable to seed Firestore.",
      );
    } finally {
      setSeeding(false);
    }
  }

  function handleQuickAdd(product: EnrichedProduct) {
    addItem(product, product.minimumOrderQuantity || 1, false);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev));
    }, 1500);
  }

  if (!authReady || !firebaseUser) {
    return (
      <main className="min-h-screen bg-[#faf9f6]">
        <SiteHeader />
        <div className="max-w-7xl mx-auto px-6 py-10 space-y-6">
          <div className="h-10 w-64 skeleton-line" />
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-80 skeleton-line rounded-2xl" />
            ))}
          </div>
        </div>
      </main>
    );
  }

  const displayName =
    profile?.name ||
    firebaseUser.displayName ||
    firebaseUser.email?.split("@")[0] ||
    "Shopper";

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <div className="max-w-7xl w-full mx-auto px-6 py-8 space-y-8">
        {/* Top Buyer Storefront Banner */}
        <section className="surface-card p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 reveal-enter">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              AfriBridge Buyer Store · Instant Stripe Checkout
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14211a]">
              Welcome back, {displayName}
            </h1>
            <p className="text-sm text-[#5c6a61] max-w-2xl">
              Shop ready-to-dispatch products directly from verified Nigerian
              workshops. Add items to your bag or click Buy now to pay securely
              with Stripe.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={openDrawer}
              className="btn btn-primary"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                Checkout Bag ({totalCount}) · {formatMoney(totalMinor, "GBP")}
              </span>
            </button>
            <Link href="/dashboard/orders" className="btn btn-secondary">
              <Package className="w-4 h-4" />
              <span>My Orders ({orders.length})</span>
            </Link>
            <Link href="/merchant/dashboard" className="btn btn-secondary">
              <Store className="w-4 h-4" />
              <span>Sell</span>
            </Link>
            {isAdmin && (
              <Link href="/admin" className="btn btn-dark">
                Admin
              </Link>
            )}
            <SignOutButton />
          </div>
        </section>

        {/* Admin One-Click Seed Trigger */}
        {isAdmin && !seeded && (
          <div className="p-4 rounded-2xl bg-[#eef7f0] border border-[#cfe5d4] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-[#176b4b] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-[#14211a]">
                  Populate Firestore with test products, users, and Stripe orders
                </p>
                <p className="text-xs text-[#5c6a61]">
                  Creates 18 products, 10 test users, 8 workshops, and sample
                  Stripe orders for testing.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleAdminSeed}
              className="btn btn-primary shrink-0"
            >
              {seeding ? "Seeding Firestore…" : "Seed Test Products & Users"}
            </button>
          </div>
        )}

        {seedMessage && (
          <div
            role="status"
            className="p-4 rounded-xl bg-[#eef7f0] border border-[#cfe5d4] text-[#176b4b] text-sm flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{seedMessage}</span>
          </div>
        )}

        {/* Storefront Search & Category Filter */}
        <section className="space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#8a978e] absolute left-3.5 top-3"
                aria-hidden="true"
              />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products, crafts, or Nigerian makers…"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.14)] text-sm"
              />
            </div>

            <div className="flex items-center gap-4 text-xs text-[#5c6a61]">
              <span className="num">{filteredProducts.length} items ready</span>
              <Link
                href="/concierge"
                className="font-semibold text-[#176b4b] hover:underline"
              >
                Ask AI Concierge →
              </Link>
            </div>
          </div>

          <div
            className="flex items-center gap-2 overflow-x-auto pb-1"
            role="tablist"
            aria-label="Filter store products"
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

          {/* Immediate Buy Product Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredProducts.map((product) => (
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
                  <p className="mt-1 text-xs text-[#5c6a61] line-clamp-2">
                    {product.description}
                  </p>

                  <div className="mt-auto pt-4 space-y-3">
                    <div className="flex items-center justify-between pt-3 border-t border-[rgba(20,33,26,0.06)]">
                      <span className="text-base font-bold num text-[#14211a]">
                        {formatMoney(product.priceAmountMinor, product.currency)}
                      </span>
                      <span className="text-xs text-[#5c6a61] num">
                        {product.leadTimeDays ?? 5}d dispatch
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleQuickAdd(product)}
                        className="btn btn-secondary py-2 text-xs"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{addedId === product.id ? "Added" : "Add to bag"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          addItem(product, product.minimumOrderQuantity || 1, true)
                        }
                        className="btn btn-primary py-2 text-xs"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        <span>Buy now</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
