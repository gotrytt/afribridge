"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Lock,
  Minus,
  Plus,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { useCart } from "@/lib/cart/provider";
import {
  formatMoney,
  getPublicProductBySlug,
  type EnrichedProduct,
} from "@/lib/firebase/firestore";

export default function ProductDetailPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? "";
  const { addItem } = useCart();

  const [product, setProduct] = useState<EnrichedProduct | null>(null);
  const [related, setRelated] = useState<EnrichedProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [qty, setQty] = useState(1);
  const [addedNotice, setAddedNotice] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getPublicProductBySlug(slug)
      .then((res) => {
        if (!active) return;
        if (res) {
          setProduct(res.product);
          setRelated(res.related);
          setQty(res.product.minimumOrderQuantity || 1);
        } else {
          setProduct(null);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  function handleAddToBag() {
    if (!product) return;
    addItem(product, qty, false);
    setAddedNotice(true);
    window.setTimeout(() => setAddedNotice(false), 1800);
  }

  function handleBuyNow() {
    if (!product) return;
    addItem(product, qty, true);
  }

  return (
    <main className="min-h-screen bg-[#faf9f6] flex flex-col">
      <SiteHeader />

      <div className="max-w-7xl w-full mx-auto px-6 py-8 space-y-12">
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#5c6a61] hover:text-[#14211a]"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to marketplace</span>
        </Link>

        {loading ? (
          <div className="grid lg:grid-cols-12 gap-10">
            <div className="lg:col-span-7 aspect-[4/3] skeleton-line rounded-2xl" />
            <div className="lg:col-span-5 space-y-4">
              <div className="h-6 w-40 skeleton-line" />
              <div className="h-10 w-3/4 skeleton-line" />
              <div className="h-24 w-full skeleton-line" />
              <div className="h-12 w-full skeleton-line" />
            </div>
          </div>
        ) : !product ? (
          <div className="surface-card p-12 text-center">
            <h1 className="text-2xl font-bold text-[#14211a]">
              Product not found
            </h1>
            <p className="mt-2 text-sm text-[#5c6a61]">
              This listing may have been archived or moved.
            </p>
            <Link href="/marketplace" className="btn btn-primary mt-6">
              Browse all products
            </Link>
          </div>
        ) : (
          <>
            <div className="grid lg:grid-cols-12 gap-10 items-start">
              {/* Left Gallery */}
              <div className="lg:col-span-7 lg:sticky lg:top-24">
                <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[rgba(20,33,26,0.09)] bg-[#f3f2ec]">
                  <img
                    src={product.imageUrl || "/images/products/adire-kimono.jpg"}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              {/* Right Contiguous Purchase Module */}
              <div className="lg:col-span-5 surface-card p-6 sm:p-8 space-y-6">
                <div>
                  <p className="text-xs font-medium text-[#5c6a61]">
                    {product.categoryName} · {product.merchantName} (
                    {product.merchantCity ?? "Nigeria"})
                  </p>
                  <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#14211a]">
                    {product.name}
                  </h1>
                  <div className="mt-3 flex items-baseline justify-between gap-4">
                    <span className="text-2xl font-extrabold num text-[#14211a]">
                      {formatMoney(product.priceAmountMinor, product.currency)}
                    </span>
                    <span className="text-xs text-[#176b4b] font-semibold">
                      In stock · ★ {product.rating}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-[#5c6a61] leading-relaxed">
                  {product.description}
                </p>

                <div className="p-4 rounded-xl bg-[#faf9f6] border border-[rgba(20,33,26,0.08)] space-y-2 text-xs text-[#5c6a61]">
                  <div className="flex items-center gap-2 text-[#14211a] font-semibold">
                    <Truck className="w-4 h-4 text-[#176b4b]" />
                    <span>
                      Dispatched in {product.leadTimeDays ?? 5} working days
                    </span>
                  </div>
                  <p>
                    {product.shippingInformation ||
                      "Tracked UK air courier delivery. Free shipping on orders £120+."}
                  </p>
                </div>

                <div className="space-y-4 pt-2 border-t border-[rgba(20,33,26,0.08)]">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#14211a]">
                      Quantity (Min. {product.minimumOrderQuantity})
                    </span>
                    <div className="inline-flex items-center border border-[rgba(20,33,26,0.16)] rounded-xl bg-white">
                      <button
                        type="button"
                        onClick={() =>
                          setQty((q) =>
                            Math.max(product.minimumOrderQuantity || 1, q - 1),
                          )
                        }
                        className="p-2.5 text-[#14211a] hover:bg-[#f3f2ec] rounded-l-xl"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="px-4 text-sm font-bold num">{qty}</span>
                      <button
                        type="button"
                        onClick={() => setQty((q) => q + 1)}
                        className="p-2.5 text-[#14211a] hover:bg-[#f3f2ec] rounded-r-xl"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handleAddToBag}
                      className="btn btn-secondary py-3"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      <span>{addedNotice ? "Added to bag" : "Add to bag"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleBuyNow}
                      className="btn btn-primary py-3"
                    >
                      <Lock className="w-4 h-4" />
                      <span>Buy now with Stripe</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {related.length > 0 && (
              <section className="pt-8 border-t border-[rgba(20,33,26,0.09)]">
                <h2 className="text-2xl font-bold text-[#14211a] mb-6">
                  More from this collection
                </h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {related.map((item) => (
                    <article key={item.id} className="product-tile">
                      <Link
                        href={`/marketplace/${item.slug}`}
                        className="block aspect-[4/3] bg-[#f3f2ec] overflow-hidden"
                      >
                        <img
                          src={item.imageUrl || "/images/products/adire-kimono.jpg"}
                          alt={item.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </Link>
                      <div className="p-4 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs text-[#5c6a61] truncate">
                            {item.merchantName}
                          </p>
                          <Link
                            href={`/marketplace/${item.slug}`}
                            className="text-sm font-bold text-[#14211a] hover:text-[#176b4b] truncate block"
                          >
                            {item.name}
                          </Link>
                        </div>
                        <span className="text-sm font-bold num text-[#14211a] shrink-0">
                          {formatMoney(item.priceAmountMinor, item.currency)}
                        </span>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}
