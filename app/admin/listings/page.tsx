"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminShell } from "@/components/admin-nav";
import type { ProductStatus } from "@/lib/demo-data/types";
import {
  adminListProducts,
  adminUpdateProductListing,
  formatMoney,
  type EnrichedProduct,
} from "@/lib/firebase/firestore";
import { useFirebase } from "@/lib/firebase/provider";

export default function AdminListingsPage() {
  const router = useRouter();
  const { authReady, firebaseUser, isAdmin } = useFirebase();
  const [products, setProducts] = useState<EnrichedProduct[]>([]);
  const [loading, setLoading] = useState(true);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await adminListProducts());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && !firebaseUser)
      router.replace("/sign-in?next=/admin/listings");
  }, [authReady, firebaseUser, router]);

  useEffect(() => {
    if (authReady && firebaseUser && isAdmin) void loadProducts();
    else if (authReady) setLoading(false);
  }, [authReady, firebaseUser, isAdmin, loadProducts]);

  async function toggleStatus(p: EnrichedProduct) {
    const next: ProductStatus =
      p.status === "published" ? "archived" : "published";
    await adminUpdateProductListing(p.id, { status: next });
    await loadProducts();
  }

  async function toggleFeatured(p: EnrichedProduct) {
    await adminUpdateProductListing(p.id, { featured: !p.featured });
    await loadProducts();
  }

  return (
    <AdminShell
      title="Product Catalogue"
      subtitle="Publish, archive, or feature Nigerian listings across the Buyer Store."
    >
      {loading ? (
        <div className="h-56 skeleton-line rounded-2xl" />
      ) : (
        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-[rgba(20,33,26,0.09)] text-xs text-[#5c6a61]">
                <th className="px-5 py-3.5 font-semibold">Product</th>
                <th className="px-5 py-3.5 font-semibold">Workshop</th>
                <th className="px-5 py-3.5 font-semibold">Price</th>
                <th className="px-5 py-3.5 font-semibold">Status</th>
                <th className="px-5 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(20,33,26,0.07)]">
              {products.map((p) => (
                <tr key={p.id} className="hover:bg-[#faf9f6]">
                  <td className="px-5 py-3.5 font-semibold text-[#14211a]">
                    {p.name}
                  </td>
                  <td className="px-5 py-3.5 text-[#5c6a61]">{p.merchantName}</td>
                  <td className="px-5 py-3.5 num font-semibold">
                    {formatMoney(p.priceAmountMinor, p.currency)}
                  </td>
                  <td className="px-5 py-3.5 text-xs capitalize">
                    {p.status}
                    {p.featured ? " · Featured" : ""}
                  </td>
                  <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleFeatured(p)}
                      className="btn btn-secondary text-xs py-1.5 px-3"
                    >
                      {p.featured ? "Unfeature" : "Feature"}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleStatus(p)}
                      className="btn btn-primary text-xs py-1.5 px-3"
                    >
                      {p.status === "published" ? "Archive" : "Publish"}
                    </button>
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
