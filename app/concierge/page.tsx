"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Search, ShoppingBag, Sparkles, Zap } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { useCart } from "@/lib/cart/provider";
import { formatMoney, type EnrichedProduct } from "@/lib/firebase/firestore";

type Match = {
  id: string;
  name: string;
  slug: string;
  merchant: string;
  organizationId: string;
  merchantOwnerId: string;
  category: string | null;
  description: string;
  imageUrl?: string | null;
  price: { minorUnits: string; currency: string } | null;
  url: string;
};

type Result = { message: string; products: Match[]; aiUsed: boolean };

const EXAMPLE_PROMPTS = [
  "Ankara outfits for a family event",
  "Natural shea butter skincare",
  "Nigerian suya spice for UK pantry",
  "Handcrafted leather slides",
];

function toEnrichedProduct(m: Match): EnrichedProduct {
  return {
    id: m.id,
    organizationId: m.organizationId,
    ownerUserId: m.merchantOwnerId,
    categoryId: null,
    name: m.name,
    slug: m.slug,
    description: m.description,
    priceAmountMinor: m.price ? Number(m.price.minorUnits) : 2800,
    currency: (m.price?.currency as "GBP" | "NGN" | "USD") ?? "GBP",
    minimumOrderQuantity: 1,
    stockQuantity: 20,
    leadTimeDays: 5,
    shippingInformation: "Tracked UK air courier delivery.",
    imageUrl: m.imageUrl ?? null,
    status: "published",
    featured: false,
    rating: "4.9",
    createdAt: new Date().toISOString(),
    merchantName: m.merchant,
    merchantSlug: m.merchant.toLowerCase().replace(/\s+/g, "-"),
    merchantCity: "Lagos",
    categoryName: m.category,
    categorySlug: null,
  };
}

export default function ConciergePage() {
  const { addItem } = useCart();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);

  async function runSearch(nextQuery: string) {
    setQuery(nextQuery);
    setPending(true);
    setError("");
    setResult(null);
    try {
      const response = await fetch("/api/ai/concierge", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: nextQuery }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Unable to search the catalogue.");
      setResult(data as Result);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setPending(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runSearch(query);
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <section className="max-w-5xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
            AfriBridge AI Concierge
          </p>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-[#14211a]">
            Find the exact Nigerian product you need
          </h1>
          <p className="text-sm sm:text-base text-[#5c6a61] max-w-2xl">
            Describe what you are shopping for. Our AI Concierge searches verified
            listings and lets you add matches straight to your bag for Stripe
            checkout.
          </p>
        </div>

        <form onSubmit={submit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search
              className="w-4 h-4 text-[#8a978e] absolute left-4 top-3.5"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              minLength={3}
              maxLength={500}
              required
              placeholder="e.g. Handcrafted leather satchel or indigo Adire kimono"
              className="w-full pl-11 pr-4 py-3 rounded-xl bg-white border border-[rgba(20,33,26,0.16)] text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={pending}
            className="btn btn-primary px-6 py-3"
          >
            <Sparkles className="w-4 h-4" />
            <span>{pending ? "Searching…" : "Find products"}</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => runSearch(prompt)}
              className="px-3.5 py-2 rounded-lg bg-[#f3f2ec] hover:bg-[#e8e7de] text-xs font-medium text-[#14211a] transition-colors"
            >
              {prompt}
            </button>
          ))}
        </div>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm"
          >
            {error}
          </div>
        )}

        {result && (
          <section aria-live="polite" className="space-y-6 pt-2 reveal-enter">
            <div className="surface-card p-5 sm:p-6">
              <p className="text-sm sm:text-base text-[#14211a] leading-relaxed">
                {result.message}
              </p>
              <p className="text-xs text-[#5c6a61] mt-2">
                {result.aiUsed
                  ? "Gemini AI · Grounded in live AfriBridge product records"
                  : "Catalogue match results"}
              </p>
            </div>

            {result.products.length > 0 && (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {result.products.map((p) => {
                  const enriched = toEnrichedProduct(p);
                  return (
                    <article key={p.id} className="product-tile">
                      <Link
                        href={p.url}
                        className="block aspect-[4/3] bg-[#f3f2ec] overflow-hidden"
                      >
                        <img
                          src={p.imageUrl || "/images/products/adire-kimono.jpg"}
                          alt={p.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </Link>
                      <div className="p-4 flex-1 flex flex-col">
                        <p className="text-xs text-[#5c6a61] truncate">
                          {p.category || "Nigerian Craft"} · {p.merchant}
                        </p>
                        <Link
                          href={p.url}
                          className="mt-1 text-base font-bold text-[#14211a] hover:text-[#176b4b]"
                        >
                          {p.name}
                        </Link>
                        <p className="mt-1.5 text-xs text-[#5c6a61] line-clamp-2">
                          {p.description}
                        </p>
                        <div className="mt-auto pt-4 space-y-3">
                          <div className="pt-3 border-t border-[rgba(20,33,26,0.06)]">
                            <span className="text-base font-bold num text-[#14211a]">
                              {formatMoney(
                                p.price ? Number(p.price.minorUnits) : null,
                                p.price?.currency || "GBP",
                              )}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                addItem(enriched, 1, false);
                                setAddedId(p.id);
                                window.setTimeout(() => setAddedId(null), 1500);
                              }}
                              className="btn btn-secondary py-2 text-xs"
                            >
                              <ShoppingBag className="w-3.5 h-3.5" />
                              <span>{addedId === p.id ? "Added" : "Add to bag"}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => addItem(enriched, 1, true)}
                              className="btn btn-primary py-2 text-xs"
                            >
                              <Zap className="w-3.5 h-3.5" />
                              <span>Buy now</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </section>
    </main>
  );
}
