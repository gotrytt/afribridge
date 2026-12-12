"use client";

import { useEffect, useState } from "react";
import { HomeShowcase } from "@/components/home-showcase";
import { SEED_CATEGORIES } from "@/lib/demo-data/categories";
import { SEED_MERCHANTS } from "@/lib/demo-data/merchants";
import { SEED_PRODUCTS } from "@/lib/demo-data/products";
import {
  listCategories,
  listPublicProducts,
  type EnrichedProduct,
} from "@/lib/firebase/firestore";
import type { DemoCategory } from "@/lib/demo-data/types";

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

export default function HomePage() {
  const [categories, setCategories] = useState<DemoCategory[]>(SEED_CATEGORIES);
  const [products, setProducts] = useState<EnrichedProduct[]>(INITIAL_PRODUCTS);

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

  return <HomeShowcase categories={categories} products={products} />;
}
