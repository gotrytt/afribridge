"use client";

import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
} from "firebase/firestore";
import type { User as FirebaseUser } from "firebase/auth";
import { SEED_CATEGORIES } from "@/lib/demo-data/categories";
import { SEED_MERCHANTS } from "@/lib/demo-data/merchants";
import { SEED_PRODUCTS } from "@/lib/demo-data/products";
import { SEED_USERS } from "@/lib/demo-data/users";
import type {
  AppRole,
  DemoAuditLog,
  DemoCategory,
  DemoMerchant,
  DemoOrder,
  DemoProduct,
  DemoUser,
  MerchantStatus,
  OrderItem,
  OrderStatus,
  PaymentStatus,
  ProductStatus,
} from "@/lib/demo-data/types";
import { db } from "./config";
import { handleFirestoreError, OperationType } from "./errors";

export const BOOTSTRAPPED_ADMIN_EMAIL = "gotryttech@gmail.com";

export type EnrichedProduct = DemoProduct & {
  merchantName: string;
  merchantSlug: string;
  merchantCity: string | null;
  categoryName: string | null;
  categorySlug: string | null;
};

export type EnrichedOrder = DemoOrder & {
  merchantName: string;
};

function tsToIso(value: unknown, fallback = new Date().toISOString()): string {
  if (!value) return fallback;
  if (typeof value === "string") return value;
  if (typeof value === "object" && value !== null && "toDate" in value) {
    const fn = (value as { toDate?: () => Date }).toDate;
    if (typeof fn === "function") {
      try {
        return fn().toISOString();
      } catch {
        return fallback;
      }
    }
  }
  return fallback;
}

export function isVerifiedAdminIdentity(
  user: Pick<FirebaseUser, "email" | "emailVerified"> | null | undefined,
): boolean {
  if (!user?.email) return false;
  return (
    user.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL &&
    user.emailVerified === true
  );
}

function mapCategory(id: string, data: DocumentData): DemoCategory {
  return {
    id,
    name: String(data.name ?? ""),
    slug: String(data.slug ?? ""),
    description: String(data.description ?? ""),
    icon: String(data.icon ?? "📦"),
    makersLabel: String(data.makersLabel ?? ""),
    active: Boolean(data.active ?? true),
  };
}

function mapMerchant(id: string, data: DocumentData): DemoMerchant {
  return {
    id,
    name: String(data.name ?? ""),
    slug: String(data.slug ?? ""),
    description: String(data.description ?? ""),
    status: (data.status ?? "submitted") as MerchantStatus,
    ownerUserId: String(data.ownerUserId ?? ""),
    ownerRole: (data.ownerRole ?? "owner") as DemoMerchant["ownerRole"],
    contactEmail: (data.contactEmail as string | null) ?? null,
    contactPhone: (data.contactPhone as string | null) ?? null,
    businessAddress: (data.businessAddress as string | null) ?? null,
    city: (data.city as string | null) ?? null,
    verificationNotes: (data.verificationNotes as string | null) ?? null,
    createdAt: tsToIso(data.createdAt),
  };
}

function mapProduct(id: string, data: DocumentData): DemoProduct {
  return {
    id,
    organizationId: String(data.organizationId ?? ""),
    ownerUserId: data.ownerUserId ? String(data.ownerUserId) : undefined,
    categoryId: (data.categoryId as string | null) ?? null,
    name: String(data.name ?? ""),
    slug: String(data.slug ?? ""),
    description: String(data.description ?? ""),
    priceAmountMinor:
      typeof data.priceAmountMinor === "number" ? data.priceAmountMinor : null,
    currency: (data.currency ?? "GBP") as DemoProduct["currency"],
    minimumOrderQuantity: Number(data.minimumOrderQuantity ?? 1),
    stockQuantity:
      typeof data.stockQuantity === "number" ? data.stockQuantity : null,
    leadTimeDays:
      typeof data.leadTimeDays === "number" ? data.leadTimeDays : null,
    shippingInformation: (data.shippingInformation as string | null) ?? null,
    imageUrl: (data.imageUrl as string | null) ?? null,
    status: (data.status ?? "published") as ProductStatus,
    featured: Boolean(data.featured ?? false),
    rating: String(data.rating ?? "4.8"),
    badge: data.badge ? String(data.badge) : undefined,
    createdAt: tsToIso(data.createdAt),
  };
}

function mapOrder(id: string, data: DocumentData): DemoOrder {
  const total = Number(data.totalAmountMinor ?? 0);
  return {
    id,
    orderNumber: String(data.orderNumber ?? ""),
    buyerId: String(data.buyerId ?? ""),
    organizationId: String(data.organizationId ?? ""),
    merchantOwnerId: data.merchantOwnerId ? String(data.merchantOwnerId) : undefined,
    status: (data.status ?? "pending_payment") as OrderStatus,
    currency: (data.currency ?? "GBP") as DemoOrder["currency"],
    subtotalMinor: Number(data.subtotalMinor ?? total),
    shippingMinor: Number(data.shippingMinor ?? 0),
    totalAmountMinor: total,
    shippingAddress: String(data.shippingAddress ?? ""),
    paymentProvider: "stripe",
    paymentStatus: (data.paymentStatus ?? "pending") as PaymentStatus,
    paymentReference: (data.paymentReference as string | null) ?? null,
    stripeSessionId: (data.stripeSessionId as string | null) ?? null,
    paidAt: (data.paidAt as string | null) ?? null,
    items: Array.isArray(data.items) ? (data.items as OrderItem[]) : [],
    createdAt: tsToIso(data.createdAt),
  };
}

export async function syncAuthenticatedUser(
  firebaseUser: FirebaseUser,
): Promise<DemoUser> {
  const uid = firebaseUser.uid;
  const isBootstrappedAdmin = isVerifiedAdminIdentity(firebaseUser);
  const displayName =
    firebaseUser.displayName?.trim() ||
    firebaseUser.email?.split("@")[0] ||
    "AfriBridge Member";
  const email = firebaseUser.email ?? `${uid}@afribridge.local`;

  const userRef = doc(db, "users", uid);
  const privateRef = doc(db, "users", uid, "private", "info");

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${uid}`);
  }

  let roles: AppRole[] = ["buyer"];
  let userName = displayName;
  let createdAt = new Date().toISOString();

  if (!existingSnap.exists()) {
    roles = isBootstrappedAdmin ? ["buyer", "merchant", "admin"] : ["buyer"];
    try {
      await setDoc(userRef, {
        id: uid,
        name: displayName.slice(0, 120),
        roles,
        isSeedUser: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${uid}`);
    }
  } else {
    const data = existingSnap.data();
    roles = Array.isArray(data.roles) ? (data.roles as AppRole[]) : ["buyer"];
    userName = String(data.name ?? displayName);
    createdAt = tsToIso(data.createdAt);

    if (isBootstrappedAdmin && !roles.includes("admin")) {
      roles = Array.from(new Set<AppRole>([...roles, "buyer", "merchant", "admin"]));
      try {
        await updateDoc(userRef, {
          roles,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
      }
    }
  }

  if (isBootstrappedAdmin) {
    const adminRef = doc(db, "admins", uid);
    try {
      const adminSnap = await getDoc(adminRef);
      if (!adminSnap.exists()) {
        await setDoc(adminRef, {
          uid,
          email,
          createdAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal
    }
  }

  try {
    const privSnap = await getDoc(privateRef);
    if (!privSnap.exists()) {
      await setDoc(privateRef, {
        email,
        phone: firebaseUser.phoneNumber ?? null,
        shippingAddress: null,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/private/info`);
  }

  return {
    id: uid,
    name: userName,
    email,
    roles,
    createdAt,
  };
}

export async function listCategories(): Promise<DemoCategory[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "categories"), where("active", "==", true), limit(50)),
    );
    if (snap.empty) return SEED_CATEGORIES;
    return snap.docs.map((d) => mapCategory(d.id, d.data()));
  } catch {
    return SEED_CATEGORIES;
  }
}

export async function listPublicMerchants(): Promise<DemoMerchant[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "merchants"), where("status", "==", "approved"), limit(100)),
    );
    if (snap.empty) {
      return SEED_MERCHANTS.filter((m) => m.status === "approved");
    }
    return snap.docs.map((d) => mapMerchant(d.id, d.data()));
  } catch {
    return SEED_MERCHANTS.filter((m) => m.status === "approved");
  }
}

export async function listPublicProducts(options?: {
  featuredOnly?: boolean;
  categorySlug?: string;
  queryText?: string;
  limitCount?: number;
}): Promise<EnrichedProduct[]> {
  const [categories, merchants, productsSnap] = await Promise.all([
    listCategories(),
    listPublicMerchants(),
    getDocs(
      query(collection(db, "products"), where("status", "==", "published"), limit(100)),
    ).catch(() => null),
  ]);

  const rawProducts: DemoProduct[] =
    productsSnap && !productsSnap.empty
      ? productsSnap.docs.map((d) => mapProduct(d.id, d.data()))
      : SEED_PRODUCTS.filter((p) => p.status === "published");

  const merchantMap = new Map(merchants.map((m) => [m.id, m]));
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  let enriched: EnrichedProduct[] = rawProducts
    .filter((p) => p.status === "published")
    .map((p) => {
      const m =
        merchantMap.get(p.organizationId) ??
        SEED_MERCHANTS.find((sm) => sm.id === p.organizationId);
      const c = p.categoryId
        ? categoryMap.get(p.categoryId) ??
          SEED_CATEGORIES.find((sc) => sc.id === p.categoryId)
        : undefined;
      return {
        ...p,
        merchantName: m?.name ?? "Nigerian Maker",
        merchantSlug: m?.slug ?? "nigerian-maker",
        merchantCity: m?.city ?? "Lagos",
        categoryName: c?.name ?? "Artisanal",
        categorySlug: c?.slug ?? null,
      };
    });

  if (options?.featuredOnly) {
    enriched = enriched.filter((p) => p.featured);
  }
  if (options?.categorySlug && options.categorySlug !== "all") {
    enriched = enriched.filter((p) => p.categorySlug === options.categorySlug);
  }
  if (options?.queryText?.trim()) {
    const q = options.queryText.trim().toLowerCase();
    enriched = enriched.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.merchantName.toLowerCase().includes(q) ||
        (p.categoryName?.toLowerCase().includes(q) ?? false),
    );
  }

  enriched.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  if (options?.limitCount) {
    return enriched.slice(0, options.limitCount);
  }
  return enriched;
}

export async function getPublicProductBySlug(
  slug: string,
): Promise<{ product: EnrichedProduct; related: EnrichedProduct[] } | null> {
  const all = await listPublicProducts();
  const product = all.find((p) => p.slug === slug);
  if (!product) return null;
  const related = all
    .filter((p) => p.id !== product.id && p.categoryId === product.categoryId)
    .slice(0, 3);
  return { product, related };
}

export async function createDirectOrder(input: {
  buyerId: string;
  organizationId: string;
  merchantOwnerId: string;
  currency: "GBP" | "NGN" | "USD";
  subtotalMinor: number;
  shippingMinor: number;
  totalAmountMinor: number;
  shippingAddress: string;
  items: OrderItem[];
  status: "pending_payment" | "confirmed";
  paymentStatus: PaymentStatus;
  paymentReference?: string | null;
  stripeSessionId?: string | null;
}): Promise<{ orderId: string; orderNumber: string }> {
  const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const orderNumber = `AB-ORD-${Math.floor(10000 + Math.random() * 89999)}`;
  const paidAt =
    input.paymentStatus === "succeeded" ? new Date().toISOString() : null;

  try {
    await setDoc(doc(db, "orders", orderId), {
      id: orderId,
      orderNumber,
      buyerId: input.buyerId,
      organizationId: input.organizationId,
      merchantOwnerId: input.merchantOwnerId,
      status: input.status,
      currency: input.currency,
      subtotalMinor: Math.max(0, Math.round(input.subtotalMinor)),
      shippingMinor: Math.max(0, Math.round(input.shippingMinor)),
      totalAmountMinor: Math.max(0, Math.round(input.totalAmountMinor)),
      shippingAddress: input.shippingAddress.trim().slice(0, 500),
      paymentProvider: "stripe",
      paymentStatus: input.paymentStatus,
      paymentReference: input.paymentReference ?? null,
      stripeSessionId: input.stripeSessionId ?? null,
      paidAt,
      items: input.items.slice(0, 20),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}`);
  }

  return { orderId, orderNumber };
}

export async function confirmStripeOrderPayment(input: {
  orderId: string;
  paymentReference: string;
  stripeSessionId?: string | null;
}): Promise<void> {
  try {
    await updateDoc(doc(db, "orders", input.orderId), {
      status: "confirmed",
      paymentStatus: "succeeded",
      paymentReference: input.paymentReference.slice(0, 200),
      stripeSessionId: input.stripeSessionId ?? null,
      paidAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${input.orderId}`);
  }
}

export async function listBuyerOrders(buyerId: string): Promise<EnrichedOrder[]> {
  try {
    const [snap, merchants] = await Promise.all([
      getDocs(query(collection(db, "orders"), where("buyerId", "==", buyerId), limit(100))),
      listPublicMerchants(),
    ]);
    const merchantMap = new Map(merchants.map((m) => [m.id, m.name]));
    return snap.docs
      .map((d) => {
        const ord = mapOrder(d.id, d.data());
        return {
          ...ord,
          merchantName: merchantMap.get(ord.organizationId) ?? "Nigerian Maker",
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "orders");
  }
}

export async function getMerchantByOwner(ownerUid: string): Promise<DemoMerchant | null> {
  try {
    const snap = await getDocs(
      query(collection(db, "merchants"), where("ownerUserId", "==", ownerUid), limit(5)),
    );
    if (snap.empty) return null;
    const d = snap.docs[0];
    return mapMerchant(d.id, d.data());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "merchants");
  }
}

export async function applyAsMerchant(input: {
  ownerUserId: string;
  name: string;
  description: string;
  contactEmail: string;
  contactPhone: string;
  businessAddress: string;
  city: string;
}): Promise<string> {
  const merchantId = `mrc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const slug =
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) +
    "-" +
    Math.random().toString(36).slice(2, 5);

  try {
    await setDoc(doc(db, "merchants", merchantId), {
      id: merchantId,
      name: input.name.trim().slice(0, 140),
      slug,
      description: input.description.trim().slice(0, 2000),
      status: "submitted",
      ownerUserId: input.ownerUserId,
      ownerRole: "owner",
      contactEmail: input.contactEmail.trim().slice(0, 200),
      contactPhone: input.contactPhone.trim().slice(0, 40),
      businessAddress: input.businessAddress.trim().slice(0, 300),
      city: input.city.trim().slice(0, 100),
      verificationNotes: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `merchants/${merchantId}`);
  }
  return merchantId;
}

export async function listMerchantProducts(ownerUid: string): Promise<DemoProduct[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "products"), where("ownerUserId", "==", ownerUid), limit(100)),
    );
    return snap.docs
      .map((d) => mapProduct(d.id, d.data()))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "products");
  }
}

export async function createMerchantProduct(input: {
  ownerUid: string;
  organizationId: string;
  categoryId: string | null;
  name: string;
  description: string;
  priceAmountMinor: number;
  currency: "GBP" | "NGN" | "USD";
  minimumOrderQuantity: number;
  stockQuantity: number | null;
  leadTimeDays: number | null;
  shippingInformation: string | null;
  imageUrl: string | null;
  status: ProductStatus;
}): Promise<string> {
  const id = `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const slug =
    input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 70) +
    "-" +
    Math.random().toString(36).slice(2, 5);

  try {
    await setDoc(doc(db, "products", id), {
      id,
      organizationId: input.organizationId,
      ownerUserId: input.ownerUid,
      categoryId: input.categoryId,
      name: input.name.trim().slice(0, 160),
      slug,
      description: input.description.trim().slice(0, 4000),
      priceAmountMinor: Math.max(0, Math.round(input.priceAmountMinor)),
      currency: input.currency,
      minimumOrderQuantity: Math.max(1, Math.round(input.minimumOrderQuantity)),
      stockQuantity: input.stockQuantity,
      leadTimeDays: input.leadTimeDays,
      shippingInformation: input.shippingInformation,
      imageUrl: input.imageUrl ?? "/images/products/adire-kimono.jpg",
      status: input.status,
      featured: false,
      rating: "4.9",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `products/${id}`);
  }
  return id;
}

export async function listMerchantOrders(ownerUid: string): Promise<DemoOrder[]> {
  try {
    const snap = await getDocs(
      query(collection(db, "orders"), where("merchantOwnerId", "==", ownerUid), limit(100)),
    );
    return snap.docs
      .map((d) => mapOrder(d.id, d.data()))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "orders");
  }
}

export async function advanceMerchantOrderStatus(
  orderId: string,
  nextStatus: OrderStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, "orders", orderId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminListUsers(): Promise<DemoUser[]> {
  try {
    const snap = await getDocs(query(collection(db, "users"), limit(200)));
    const results: DemoUser[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      let email = `${d.id}@afribridge.local`;
      let phone: string | undefined;
      let shippingAddress: string | undefined;
      try {
        const privSnap = await getDoc(doc(db, "users", d.id, "private", "info"));
        if (privSnap.exists()) {
          const pData = privSnap.data();
          email = String(pData.email ?? email);
          if (pData.phone) phone = String(pData.phone);
          if (pData.shippingAddress) shippingAddress = String(pData.shippingAddress);
        }
      } catch {
        // Skip private lookup error gracefully
      }
      results.push({
        id: d.id,
        name: String(data.name ?? "Member"),
        email,
        phone,
        shippingAddress,
        roles: Array.isArray(data.roles) ? (data.roles as AppRole[]) : ["buyer"],
        isSeedUser: Boolean(data.isSeedUser ?? false),
        createdAt: tsToIso(data.createdAt),
      });
    }
    return results.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "users");
  }
}

export async function adminUpdateUserRoles(
  userId: string,
  roles: AppRole[],
): Promise<void> {
  try {
    await updateDoc(doc(db, "users", userId), {
      roles: roles.length > 0 ? roles : ["buyer"],
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function adminListMerchants(): Promise<DemoMerchant[]> {
  try {
    const snap = await getDocs(query(collection(db, "merchants"), limit(200)));
    return snap.docs
      .map((d) => mapMerchant(d.id, d.data()))
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "merchants");
  }
}

export async function adminUpdateMerchantStatus(
  merchantId: string,
  status: MerchantStatus,
  verificationNotes: string | null,
  actorId: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, "merchants", merchantId), {
      status,
      verificationNotes,
      updatedAt: serverTimestamp(),
    });
    const logId = `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    await setDoc(doc(db, "auditLogs", logId), {
      id: logId,
      actorId,
      organizationId: merchantId,
      action: `merchant.status.${status}`,
      entityType: "merchant",
      entityId: merchantId,
      summary: verificationNotes ?? `Updated merchant status to ${status}`,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `merchants/${merchantId}`);
  }
}

export async function adminListProducts(): Promise<EnrichedProduct[]> {
  try {
    const [snap, merchants, categories] = await Promise.all([
      getDocs(query(collection(db, "products"), limit(200))),
      adminListMerchants(),
      listCategories(),
    ]);
    const merchantMap = new Map(merchants.map((m) => [m.id, m]));
    const categoryMap = new Map(categories.map((c) => [c.id, c]));
    return snap.docs
      .map((d) => {
        const p = mapProduct(d.id, d.data());
        const m = merchantMap.get(p.organizationId);
        const c = p.categoryId ? categoryMap.get(p.categoryId) : undefined;
        return {
          ...p,
          merchantName: m?.name ?? "Unknown Merchant",
          merchantSlug: m?.slug ?? "merchant",
          merchantCity: m?.city ?? null,
          categoryName: c?.name ?? null,
          categorySlug: c?.slug ?? null,
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "products");
  }
}

export async function adminUpdateProductListing(
  productId: string,
  updates: { status?: ProductStatus; featured?: boolean },
): Promise<void> {
  try {
    await updateDoc(doc(db, "products", productId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
  }
}

export async function adminListOrders(): Promise<EnrichedOrder[]> {
  try {
    const [snap, merchants] = await Promise.all([
      getDocs(query(collection(db, "orders"), limit(200))),
      adminListMerchants(),
    ]);
    const merchantMap = new Map(merchants.map((m) => [m.id, m.name]));
    return snap.docs
      .map((d) => {
        const o = mapOrder(d.id, d.data());
        return {
          ...o,
          merchantName: merchantMap.get(o.organizationId) ?? "Merchant",
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "orders");
  }
}

export async function adminUpdateOrderStatus(
  orderId: string,
  status: OrderStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, "orders", orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminListAuditLogs(): Promise<DemoAuditLog[]> {
  try {
    const snap = await getDocs(query(collection(db, "auditLogs"), limit(100)));
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          actorId: String(data.actorId ?? ""),
          organizationId: (data.organizationId as string | null) ?? null,
          action: String(data.action ?? ""),
          entityType: String(data.entityType ?? ""),
          entityId: (data.entityId as string | null) ?? null,
          summary: (data.summary as string | null) ?? null,
          createdAt: tsToIso(data.createdAt),
        };
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, "auditLogs");
  }
}

export async function getSeedStatus(): Promise<{
  seeded: boolean;
  productCount: number;
  userCount: number;
}> {
  try {
    const snap = await getDoc(doc(db, "seedMeta", "marketplace_v3"));
    if (!snap.exists()) {
      return { seeded: false, productCount: 0, userCount: 0 };
    }
    const data = snap.data();
    return {
      seeded: true,
      productCount: Number(data.productCount ?? 0),
      userCount: Number(data.userCount ?? 0),
    };
  } catch {
    return { seeded: false, productCount: 0, userCount: 0 };
  }
}

export async function seedMarketplaceToFirestore(adminUid: string): Promise<{
  usersAdded: number;
  merchantsAdded: number;
  productsAdded: number;
  ordersAdded: number;
}> {
  const [
    existingCats,
    existingUsers,
    existingMerchants,
    existingProducts,
    existingOrders,
  ] = await Promise.all([
    getDocs(query(collection(db, "categories"), limit(100))),
    getDocs(query(collection(db, "users"), limit(200))),
    getDocs(query(collection(db, "merchants"), limit(200))),
    getDocs(query(collection(db, "products"), limit(200))),
    getDocs(query(collection(db, "orders"), limit(200))),
  ]);

  const catIds = new Set(existingCats.docs.map((d) => d.id));
  const userIds = new Set(existingUsers.docs.map((d) => d.id));
  const merchantIds = new Set(existingMerchants.docs.map((d) => d.id));
  const productIds = new Set(existingProducts.docs.map((d) => d.id));
  const orderIds = new Set(existingOrders.docs.map((d) => d.id));

  let usersAdded = 0;
  let merchantsAdded = 0;
  let productsAdded = 0;
  let ordersAdded = 0;

  try {
    // Stage 1: Categories + Users + Merchants
    const batch1 = writeBatch(db);
    let ops1 = 0;

    for (const c of SEED_CATEGORIES) {
      if (!catIds.has(c.id)) {
        batch1.set(doc(db, "categories", c.id), c);
        ops1++;
      }
    }

    for (const u of SEED_USERS) {
      if (!userIds.has(u.id)) {
        batch1.set(doc(db, "users", u.id), {
          id: u.id,
          name: u.name,
          roles: u.roles,
          isSeedUser: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        usersAdded++;
        ops1++;
      }
    }

    for (const m of SEED_MERCHANTS) {
      if (!merchantIds.has(m.id)) {
        batch1.set(doc(db, "merchants", m.id), {
          id: m.id,
          name: m.name,
          slug: m.slug,
          description: m.description,
          status: m.status,
          ownerUserId: m.ownerUserId,
          ownerRole: m.ownerRole,
          contactEmail: m.contactEmail,
          contactPhone: m.contactPhone,
          businessAddress: m.businessAddress,
          city: m.city,
          verificationNotes: m.verificationNotes,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        merchantsAdded++;
        ops1++;
      }
    }

    if (ops1 > 0) await batch1.commit();

    // Stage 1b: Private PII subdocs for newly created users
    const batch1b = writeBatch(db);
    let ops1b = 0;
    for (const u of SEED_USERS) {
      if (!userIds.has(u.id)) {
        batch1b.set(doc(db, "users", u.id, "private", "info"), {
          email: u.email,
          phone: u.phone ?? null,
          shippingAddress: u.shippingAddress ?? null,
          updatedAt: serverTimestamp(),
        });
        ops1b++;
      }
    }
    if (ops1b > 0) await batch1b.commit();

    // Stage 2: 18 Seed Products
    const batch2 = writeBatch(db);
    let ops2 = 0;
    for (const p of SEED_PRODUCTS) {
      if (!productIds.has(p.id)) {
        const merchant = SEED_MERCHANTS.find((m) => m.id === p.organizationId);
        const docPayload: Record<string, unknown> = {
          id: p.id,
          organizationId: p.organizationId,
          ownerUserId: p.ownerUserId ?? merchant?.ownerUserId ?? "usr-merchant-001",
          categoryId: p.categoryId,
          name: p.name,
          slug: p.slug,
          description: p.description,
          priceAmountMinor: p.priceAmountMinor,
          currency: p.currency,
          minimumOrderQuantity: p.minimumOrderQuantity,
          stockQuantity: p.stockQuantity,
          leadTimeDays: p.leadTimeDays,
          shippingInformation: p.shippingInformation,
          imageUrl: p.imageUrl,
          status: p.status,
          featured: p.featured,
          rating: p.rating,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (p.badge) {
          docPayload.badge = p.badge;
        }
        batch2.set(doc(db, "products", p.id), docPayload);
        productsAdded++;
        ops2++;
      }
    }
    if (ops2 > 0) await batch2.commit();

    // Stage 3: Sample Direct Stripe Orders + Audit Log + seedMeta
    const seedOrders = [
      {
        id: "ord-stripe-001",
        orderNumber: "AB-ORD-88201",
        buyerId: adminUid,
        organizationId: "22222222-2222-4222-8222-222222222201",
        merchantOwnerId: "usr-merchant-001",
        status: "pending_payment",
        currency: "GBP",
        subtotalMinor: 9600,
        shippingMinor: 1400,
        totalAmountMinor: 11000,
        shippingAddress: "42 Peckham High Street, London SE15 5DP, United Kingdom",
        paymentProvider: "stripe",
        paymentStatus: "pending",
        paymentReference: null,
        stripeSessionId: null,
        paidAt: null,
        items: [
          {
            productId: "33333333-3333-4333-8333-333333333301",
            name: "Hand-dyed Adire Kimono",
            quantity: 2,
            unitAmountMinor: 4800,
            imageUrl: "/images/products/adire-kimono.jpg",
          },
        ],
      },
      {
        id: "ord-stripe-002",
        orderNumber: "AB-ORD-88194",
        buyerId: "usr-buyer-001",
        organizationId: "22222222-2222-4222-8222-222222222206",
        merchantOwnerId: "usr-merchant-006",
        status: "confirmed",
        currency: "GBP",
        subtotalMinor: 17600,
        shippingMinor: 0,
        totalAmountMinor: 17600,
        shippingAddress: "42 Peckham High Street, London SE15 5DP, United Kingdom",
        paymentProvider: "stripe",
        paymentStatus: "succeeded",
        paymentReference: "pi_stripe_test_88194",
        stripeSessionId: "cs_test_88194",
        paidAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        items: [
          {
            productId: "33333333-3333-4333-8333-333333333312",
            name: "Kano Vegetable-Tanned Crossbody Satchel",
            quantity: 2,
            unitAmountMinor: 8800,
            imageUrl: "/images/products/kano-satchel.svg",
          },
        ],
      },
      {
        id: "ord-stripe-003",
        orderNumber: "AB-ORD-88180",
        buyerId: "usr-buyer-003",
        organizationId: "22222222-2222-4222-8222-222222222204",
        merchantOwnerId: "usr-merchant-004",
        status: "dispatched",
        currency: "GBP",
        subtotalMinor: 7200,
        shippingMinor: 1400,
        totalAmountMinor: 8600,
        shippingAddress: "77 Bristol Road, Edgbaston, Birmingham B5 7TU, United Kingdom",
        paymentProvider: "stripe",
        paymentStatus: "succeeded",
        paymentReference: "pi_stripe_test_88180",
        stripeSessionId: "cs_test_88180",
        paidAt: new Date(Date.now() - 86400000 * 4).toISOString(),
        items: [
          {
            productId: "33333333-3333-4333-8333-333333333304",
            name: "Shea & Baobab Body Balm",
            quantity: 4,
            unitAmountMinor: 1800,
            imageUrl: "/images/products/shea-balm.jpg",
          },
        ],
      },
    ];

    const batch3 = writeBatch(db);
    for (const o of seedOrders) {
      if (!orderIds.has(o.id)) {
        batch3.set(doc(db, "orders", o.id), {
          ...o,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ordersAdded++;
      }
    }

    const seedLogId = `log-seed-${Date.now()}`;
    batch3.set(doc(db, "auditLogs", seedLogId), {
      id: seedLogId,
      actorId: adminUid,
      organizationId: null,
      action: "marketplace.seed.completed",
      entityType: "seedMeta",
      entityId: "marketplace_v3",
      summary: `Seeded ${productsAdded} products and ${usersAdded} test users into Firestore.`,
      createdAt: serverTimestamp(),
    });

    batch3.set(doc(db, "seedMeta", "marketplace_v3"), {
      seededBy: adminUid,
      productCount: SEED_PRODUCTS.length,
      userCount: SEED_USERS.length,
      updatedAt: serverTimestamp(),
    });

    await batch3.commit();

    return { usersAdded, merchantsAdded, productsAdded, ordersAdded };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, "seedMarketplaceToFirestore");
  }
}

export function formatMoney(minorUnits: number | null, currency = "GBP"): string {
  if (minorUnits === null || Number.isNaN(minorUnits)) return "Price on request";
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
  }).format(minorUnits / 100);
}
