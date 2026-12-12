"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, ShoppingBag, Zap } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { useCart } from "@/lib/cart/provider";
import { SEED_CATEGORIES } from "@/lib/demo-data/categories";
import { SEED_MERCHANTS } from "@/lib/demo-data/merchants";
import { SEED_PRODUCTS } from "@/lib/demo-data/products";
import type { DemoCategory } from "@/lib/demo-data/types";
import {
  formatMoney,
  listCategories,
  listPublicProducts,
  type EnrichedProduct,
} from "@/lib/firebase/firestore";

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

export default function MarketplacePage() {
  const { addItem } = useCart();
  const [categories, setCategories] = useState<DemoCategory[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<EnrichedProduct[]>(INITIAL_PRODUCTS);
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"featured" | "price-asc" | "price-desc">(
    "featured",
  );
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([listCategories(), listPublicProducts()])
      .then(([cats, prods]) => {
        if (!active) return;
        if (cats.length > 0) setCategories(cats);
        if (prods.length > 0) setProducts(prods);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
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

    if (sortBy === "price-asc") {
      return [...list].sort(
        (a, b) => (a.priceAmountMinor ?? 0) - (b.priceAmountMinor ?? 0),
      );
    }
    if (sortBy === "price-desc") {
      return [...list].sort(
        (a, b) => (b.priceAmountMinor ?? 0) - (a.priceAmountMinor ?? 0),
      );
    }
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, selectedCategory, search, sortBy]);

  function handleAdd(product: EnrichedProduct) {
    addItem(product, product.minimumOrderQuantity || 1, false);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev));
    }, 1500);
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <section className="max-w-7xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[rgba(20,33,26,0.09)] pb-6">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              Nigerian Export Catalogue
            </p>
            <h1 className="mt-1 text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14211a]">
              Shop ready-to-dispatch products
            </h1>
            <p className="mt-1.5 text-sm text-[#5c6a61]">
              Direct pricing in GBP with instant Stripe checkout and tracked UK air
              courier delivery.
            </p>
          </div>
          <Link href="/concierge" className="btn btn-secondary">
            Need help choosing? Ask Concierge
          </Link>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#8a978e] absolute left-3.5 top-3"
              aria-hidden="true"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Adire, shea balm, suya spice, leather…"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.14)] text-sm"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-[#5c6a61] num whitespace-nowrap">
              {filtered.length} products
            </span>
            <select
              value={sortBy}
              onChange={(e) =>
                setSortBy(e.target.value as "featured" | "price-asc" | "price-desc")
              }
              aria-label="Sort products"
              className="px-3.5 py-2.5 rounded-xl bg-white border border-[rgba(20,33,26,0.14)] text-sm"
            >
              <option value="featured">Featured first</option>
              <option value="price-asc">Price: Low to high</option>
              <option value="price-desc">Price: High to low</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2">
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

        {filtered.length === 0 ? (
          <div className="surface-card p-12 text-center">
            <h2 className="text-lg font-bold text-[#14211a]">
              No matching products found
            </h2>
            <p className="mt-1.5 text-sm text-[#5c6a61]">
              Try clearing your search or selecting another category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSelectedCategory("all");
              }}
              className="btn btn-secondary mt-4"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {filtered.map((product) => (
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
                  <p className="mt-1.5 text-xs text-[#5c6a61] line-clamp-2">
                    {product.description}
                  </p>

                  <div className="mt-auto pt-4 space-y-3">
                    <div className="flex items-center justify-between text-xs text-[#5c6a61] border-t border-[rgba(20,33,26,0.06)] pt-3">
                      <span className="text-base font-bold num text-[#14211a]">
                        {formatMoney(product.priceAmountMinor, product.currency)}
                      </span>
                      <span className="num">
                        {product.leadTimeDays ?? 5}d dispatch · ★ {product.rating}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleAdd(product)}
                        className="btn btn-secondary py-2 text-xs"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{addedId === product.id ? "Added" : "Add to bag"}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          addItem(product, product.minimumOrderQuantity || 1, true)
                        }
                        className="btn btn-primary py-2 text-xs"
                      >
                        <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Buy now</span>
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
