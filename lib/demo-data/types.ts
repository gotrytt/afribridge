export type AppRole = "buyer" | "merchant" | "admin";

export type MerchantStatus =
  | "draft"
  | "submitted"
  | "under_review"
  | "needs_information"
  | "approved"
  | "rejected"
  | "suspended";

export type ProductStatus = "draft" | "published" | "archived";

export type OrderStatus =
  | "pending_payment"
  | "payment_processing"
  | "confirmed"
  | "processing"
  | "ready_for_dispatch"
  | "dispatched"
  | "delivered"
  | "completed"
  | "cancelled"
  | "disputed"
  | "refunded";

export type PaymentStatus =
  | "created"
  | "pending"
  | "processing"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "partially_refunded"
  | "refunded"
  | "disputed";

export interface DemoUser {
  id: string;
  name: string;
  email: string;
  phone?: string;
  shippingAddress?: string;
  roles: AppRole[];
  isSeedUser?: boolean;
  createdAt: string;
}

export interface DemoCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  icon: string;
  makersLabel: string;
  active: boolean;
}

export interface DemoMerchant {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: MerchantStatus;
  ownerUserId: string;
  ownerRole: "owner" | "manager" | "catalogue_editor";
  contactEmail: string | null;
  contactPhone: string | null;
  businessAddress: string | null;
  city: string | null;
  verificationNotes: string | null;
  createdAt: string;
}

export interface DemoProduct {
  id: string;
  organizationId: string;
  ownerUserId?: string;
  categoryId: string | null;
  name: string;
  slug: string;
  description: string;
  priceAmountMinor: number | null;
  currency: "GBP" | "NGN" | "USD";
  minimumOrderQuantity: number;
  stockQuantity: number | null;
  leadTimeDays: number | null;
  shippingInformation: string | null;
  imageUrl: string | null;
  status: ProductStatus;
  featured: boolean;
  rating: string;
  badge?: string;
  createdAt: string;
}

export interface OrderItem {
  productId: string;
  name: string;
  quantity: number;
  unitAmountMinor: number;
  imageUrl: string | null;
}

export interface DemoOrder {
  id: string;
  orderNumber: string;
  buyerId: string;
  organizationId: string;
  merchantOwnerId?: string;
  status: OrderStatus;
  currency: "GBP" | "NGN" | "USD";
  subtotalMinor: number;
  shippingMinor: number;
  totalAmountMinor: number;
  shippingAddress: string;
  paymentProvider: "stripe";
  paymentStatus: PaymentStatus;
  paymentReference?: string | null;
  stripeSessionId?: string | null;
  paidAt?: string | null;
  items: OrderItem[];
  createdAt: string;
}

export interface DemoAuditLog {
  id: string;
  actorId: string;
  organizationId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  summary?: string | null;
  createdAt: string;
}
