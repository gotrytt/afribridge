"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { EnrichedProduct } from "@/lib/firebase/firestore";

export type BagItem = {
  productId: string;
  slug: string;
  name: string;
  merchantName: string;
  organizationId: string;
  merchantOwnerId: string;
  unitAmountMinor: number;
  currency: "GBP" | "NGN" | "USD";
  quantity: number;
  minQty: number;
  imageUrl: string | null;
};

type CartContextValue = {
  items: BagItem[];
  isOpen: boolean;
  totalCount: number;
  subtotalMinor: number;
  shippingMinor: number;
  totalMinor: number;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (product: EnrichedProduct, qty?: number, openAfter?: boolean) => void;
  updateQuantity: (productId: string, qty: number) => void;
  removeItem: (productId: string) => void;
  clearBag: () => void;
};

const STORAGE_KEY = "afribridge_bag_v1";
const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<BagItem[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Ignore corrupted localStorage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items, hydrated]);

  const addItem = useCallback(
    (product: EnrichedProduct, qty?: number, openAfter = false) => {
      const addQty = Math.max(product.minimumOrderQuantity || 1, qty ?? 1);
      const unitAmount = product.priceAmountMinor ?? 2800;

      setItems((prev) => {
        const idx = prev.findIndex((i) => i.productId === product.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: next[idx].quantity + (qty ?? 1),
          };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            slug: product.slug,
            name: product.name,
            merchantName: product.merchantName,
            organizationId: product.organizationId,
            merchantOwnerId: product.ownerUserId ?? "usr-merchant-001",
            unitAmountMinor: unitAmount,
            currency: product.currency,
            quantity: addQty,
            minQty: product.minimumOrderQuantity || 1,
            imageUrl: product.imageUrl,
          },
        ];
      });

      if (openAfter) {
        setIsOpen(true);
      }
    },
    [],
  );

  const updateQuantity = useCallback((productId: string, qty: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          if (qty <= 0) return null;
          return { ...item, quantity: Math.max(item.minQty, qty) };
        })
        .filter((item): item is BagItem => item !== null),
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  }, []);

  const clearBag = useCallback(() => {
    setItems([]);
  }, []);

  const totalCount = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items],
  );

  const subtotalMinor = useMemo(
    () => items.reduce((sum, i) => sum + i.unitAmountMinor * i.quantity, 0),
    [items],
  );

  const shippingMinor = useMemo(() => {
    if (items.length === 0) return 0;
    return subtotalMinor >= 12000 ? 0 : 1400;
  }, [items.length, subtotalMinor]);

  const totalMinor = subtotalMinor + shippingMinor;

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      isOpen,
      totalCount,
      subtotalMinor,
      shippingMinor,
      totalMinor,
      openDrawer: () => setIsOpen(true),
      closeDrawer: () => setIsOpen(false),
      addItem,
      updateQuantity,
      removeItem,
      clearBag,
    }),
    [
      items,
      isOpen,
      totalCount,
      subtotalMinor,
      shippingMinor,
      totalMinor,
      addItem,
      updateQuantity,
      removeItem,
      clearBag,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
