"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { SEED_CATEGORIES } from "@/lib/demo-data/categories";
import type { DemoCategory, DemoMerchant } from "@/lib/demo-data/types";
import {
  createMerchantProduct,
  getMerchantByOwner,
  listCategories,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

const PRESET_IMAGES = [
  { label: "Adire Kimono", url: "/images/products/adire-kimono.jpg" },
  { label: "Woven Tote", url: "/images/products/woven-tote.jpg" },
  { label: "Clay Vessel", url: "/images/products/clay-vessel.jpg" },
  { label: "Shea Balm", url: "/images/products/shea-balm.jpg" },
  { label: "Suya Spice", url: "/images/products/suya-spice.jpg" },
  { label: "Leather Slides", url: "/images/products/leather-slides.jpg" },
];

export default function NewMerchantProductPage() {
  const router = useRouter();
  const { authReady, firebaseUser } = useFirebase();

  const [merchant, setMerchant] = useState<DemoMerchant | null>(null);
  const [categories, setCategories] = useState<DemoCategory[]>(SEED_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState(SEED_CATEGORIES[0].id);
  const [priceGbp, setPriceGbp] = useState("45.00");
  const [moq, setMoq] = useState("1");
  const [stock, setStock] = useState("25");
  const [leadTimeDays, setLeadTimeDays] = useState("5");
  const [imageUrl, setImageUrl] = useState(PRESET_IMAGES[0].url);
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (authReady && !firebaseUser) {
      router.replace("/sign-in?next=/merchant/products/new");
    }
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    Promise.all([getMerchantByOwner(firebaseUser.uid), listCategories()])
      .then(([m, cats]) => {
        setMerchant(m);
        if (cats.length > 0) setCategories(cats);
      })
      .finally(() => setLoading(false));
  }, [authReady, firebaseUser]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!firebaseUser || !merchant) return;
    setPending(true);
    setError(null);
    try {
      const priceMinor = Math.round(Number.parseFloat(priceGbp) * 100);
      if (Number.isNaN(priceMinor) || priceMinor < 100) {
        throw new Error("Enter a valid GBP unit price of at least £1.00.");
      }

      await createMerchantProduct({
        ownerUid: firebaseUser.uid,
        organizationId: merchant.id,
        categoryId,
        name,
        description,
        priceAmountMinor: priceMinor,
        currency: "GBP",
        minimumOrderQuantity: Math.max(1, Number.parseInt(moq, 10) || 1),
        stockQuantity: Math.max(0, Number.parseInt(stock, 10) || 10),
        leadTimeDays: Math.max(1, Number.parseInt(leadTimeDays, 10) || 5),
        shippingInformation: "Dispatched via tracked UK air courier.",
        imageUrl,
        status: "published",
      });

      router.push("/merchant/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to publish product.");
      setPending(false);
    }
  }

  if (!authReady || !firebaseUser || loading) {
    return (
      <main className="min-h-screen bg-[#faf9f6]">
        <SiteHeader />
        <div className="max-w-3xl mx-auto px-6 py-10">
          <div className="h-72 skeleton-line rounded-2xl" />
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <section className="max-w-3xl w-full mx-auto px-6 py-10 space-y-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#b85d38]">
              Publish Direct-Buy Listing
            </p>
            <h1 className="mt-1 text-3xl font-extrabold text-[#14211a]">
              Add a new product
            </h1>
          </div>
          <Link href="/merchant/dashboard" className="btn btn-secondary">
            Back to portal
          </Link>
        </div>

        {!merchant || merchant.status !== "approved" ? (
          <div className="surface-card p-8 text-center space-y-3">
            <h2 className="text-lg font-bold text-[#14211a]">
              Approved merchant storefront required
            </h2>
            <p className="text-sm text-[#5c6a61]">
              Your storefront must be approved by an administrator before you can
              publish products for Stripe checkout.
            </p>
            <Link href="/merchant/dashboard" className="btn btn-primary">
              Return to Merchant Portal
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="surface-card p-6 sm:p-8 space-y-5">
            {error && (
              <div
                role="alert"
                className="p-3.5 rounded-xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm"
              >
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Product Title
                </label>
                <input
                  required
                  minLength={3}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Indigo Handwoven Scarf"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Category
                </label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Price (GBP £)
                </label>
                <input
                  required
                  type="number"
                  step="0.01"
                  min="1"
                  value={priceGbp}
                  onChange={(e) => setPriceGbp(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Min Qty
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  value={moq}
                  onChange={(e) => setMoq(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Stock
                </label>
                <input
                  required
                  type="number"
                  min="0"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                  Dispatch (days)
                </label>
                <input
                  required
                  type="number"
                  min="1"
                  value={leadTimeDays}
                  onChange={(e) => setLeadTimeDays(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm num"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                Product Photo Preset
              </label>
              <select
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm bg-white"
              >
                {PRESET_IMAGES.map((img) => (
                  <option key={img.url} value={img.url}>
                    {img.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#14211a] mb-1.5">
                Description
              </label>
              <textarea
                required
                minLength={15}
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Materials, dimensions, origin workshop, and UK shipping care..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[rgba(20,33,26,0.16)] text-sm"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Link href="/merchant/dashboard" className="btn btn-secondary">
                Cancel
              </Link>
              <button type="submit" disabled={pending} className="btn btn-primary">
                {pending ? "Publishing…" : "Publish Product"}
              </button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
