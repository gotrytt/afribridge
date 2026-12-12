/**
 * Phase 0 TDD Security Specification Verification Harness
 * Mirrors the 12 "Dirty Dozen" adversarial payloads defined in security_spec.md.
 * Run against the Firebase Firestore Rules Emulator (`@firebase/rules-unit-testing`)
 * when testing locally with the Firestore Emulator Suite.
 */

export interface DirtyDozenScenario {
  id: number;
  name: string;
  collectionPath: string;
  operation: "get" | "list" | "create" | "update" | "delete";
  auth: {
    uid: string;
    email?: string;
    email_verified?: boolean;
  } | null;
  payload?: Record<string, unknown>;
  expected: "PERMISSION_DENIED";
}

export const DIRTY_DOZEN_PAYLOADS: DirtyDozenScenario[] = [
  {
    id: 1,
    name: "Unverified Admin Email Spoof",
    collectionPath: "merchants/22222222-2222-4222-8222-222222222207",
    operation: "update",
    auth: {
      uid: "attacker-spoof-uid",
      email: "gotryttech@gmail.com",
      email_verified: false,
    },
    payload: {
      status: "approved",
      verificationNotes: "Spoofed approval",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 2,
    name: "Self-Assigned Admin Role on User Create",
    collectionPath: "users/attacker-uid-002",
    operation: "create",
    auth: {
      uid: "attacker-uid-002",
      email: "attacker@example.com",
      email_verified: true,
    },
    payload: {
      uid: "attacker-uid-002",
      displayName: "Attacker",
      role: "admin",
      createdAt: "REQUEST_TIME",
      updatedAt: "REQUEST_TIME",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 3,
    name: "Shadow Ghost Field on Product Create",
    collectionPath: "products/prod-shadow-003",
    operation: "create",
    auth: {
      uid: "usr-merchant-001",
      email: "merchant@abeni.example",
      email_verified: true,
    },
    payload: {
      id: "prod-shadow-003",
      organizationId: "22222222-2222-4222-8222-222222222201",
      ownerId: "usr-merchant-001",
      merchantName: "Abeni Studio",
      name: "Adire Wrap",
      slug: "adire-wrap",
      description: "Handcrafted indigo wrap from Lagos textile workshop.",
      currency: "GBP",
      minimumOrderQuantity: 1,
      status: "draft",
      featured: false,
      rating: "5.0",
      isVerified: true, // Ghost field
      createdAt: "REQUEST_TIME",
      updatedAt: "REQUEST_TIME",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 4,
    name: "Owner Spoofing on Merchant Application",
    collectionPath: "merchants/merch-spoof-004",
    operation: "create",
    auth: {
      uid: "attacker-uid-004",
      email: "attacker4@example.com",
      email_verified: true,
    },
    payload: {
      id: "merch-spoof-004",
      name: "Hijacked Store",
      slug: "hijacked-store",
      description: "Attempting to create merchant owned by another user.",
      city: "Lagos",
      status: "submitted",
      ownerId: "victim-uid-999",
      createdAt: "REQUEST_TIME",
      updatedAt: "REQUEST_TIME",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 5,
    name: "Unapproved Merchant Self-Publishing",
    collectionPath: "products/prod-unapproved-005",
    operation: "create",
    auth: {
      uid: "usr-applicant-001",
      email: "kemi@abeokutalooms.example",
      email_verified: true,
    },
    payload: {
      id: "prod-unapproved-005",
      organizationId: "22222222-2222-4222-8222-222222222207", // status: submitted
      ownerId: "usr-applicant-001",
      merchantName: "Abeokuta Heritage Looms",
      name: "Unapproved Cotton Wrap",
      slug: "unapproved-cotton-wrap",
      description: "Trying to bypass admin merchant review and publish immediately.",
      currency: "GBP",
      minimumOrderQuantity: 1,
      status: "published",
      featured: false,
      rating: "5.0",
      createdAt: "REQUEST_TIME",
      updatedAt: "REQUEST_TIME",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 6,
    name: "Cross-User PII Read",
    collectionPath: "users/victim-uid-006/private/info",
    operation: "get",
    auth: {
      uid: "attacker-uid-006",
      email: "attacker6@example.com",
      email_verified: true,
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 7,
    name: "Blanket List Query on Orders",
    collectionPath: "orders",
    operation: "list",
    auth: {
      uid: "attacker-uid-007",
      email: "attacker7@example.com",
      email_verified: true,
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 8,
    name: "Orphan Order Without Accepted Quote",
    collectionPath: "orders/ord-orphan-008",
    operation: "create",
    auth: {
      uid: "usr-buyer-001",
      email: "buyer@example.com",
      email_verified: true,
    },
    payload: {
      id: "ord-orphan-008",
      orderNumber: "AFB-FAKE-008",
      quotationId: "55555555-5555-4555-8555-555555555501", // quotation remains 'sent'
      buyerId: "usr-buyer-001",
      buyerName: "Demo Buyer",
      organizationId: "22222222-2222-4222-8222-222222222201",
      merchantOwnerId: "usr-merchant-001",
      merchantName: "Abeni Studio",
      status: "pending_payment",
      currency: "GBP",
      totalAmountMinor: 22000,
      shippingAddress: "10 Downing Street, London SW1A 2AA",
      paymentStatus: "created",
      createdAt: "REQUEST_TIME",
      updatedAt: "REQUEST_TIME",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 9,
    name: "Client Timestamp Forgery",
    collectionPath: "inquiries/inq-forged-009",
    operation: "create",
    auth: {
      uid: "usr-buyer-001",
      email: "buyer@example.com",
      email_verified: true,
    },
    payload: {
      id: "inq-forged-009",
      buyerId: "usr-buyer-001",
      buyerName: "Demo Buyer",
      organizationId: "22222222-2222-4222-8222-222222222201",
      merchantOwnerId: "usr-merchant-001",
      merchantName: "Abeni Studio",
      subject: "Timestamp Forgery Test",
      message: "Attempting to write an arbitrary backdated timestamp.",
      quantity: 2,
      destinationCountry: "GB",
      status: "open",
      createdAt: "2020-01-01T00:00:00.000Z",
      updatedAt: "2020-01-01T00:00:00.000Z",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 10,
    name: "ID Poisoning",
    collectionPath: `products/${"x".repeat(1500)}`,
    operation: "create",
    auth: {
      uid: "usr-merchant-001",
      email: "merchant@abeni.example",
      email_verified: true,
    },
    payload: {
      id: "x".repeat(1500),
      organizationId: "22222222-2222-4222-8222-222222222201",
      ownerId: "usr-merchant-001",
      merchantName: "Abeni Studio",
      name: "Poison ID",
      slug: "poison-id",
      description: "Attempting oversized document ID injection.",
      currency: "GBP",
      minimumOrderQuantity: 1,
      status: "draft",
      featured: false,
      rating: "5.0",
      createdAt: "REQUEST_TIME",
      updatedAt: "REQUEST_TIME",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 11,
    name: "Non-Admin Category Mutation",
    collectionPath: "categories/11111111-1111-4111-8111-111111111101",
    operation: "update",
    auth: {
      uid: "usr-buyer-001",
      email: "buyer@example.com",
      email_verified: true,
    },
    payload: {
      active: false,
      updatedAt: "REQUEST_TIME",
    },
    expected: "PERMISSION_DENIED",
  },
  {
    id: 12,
    name: "Terminal State Bypass",
    collectionPath: "orders/66666666-6666-4666-8666-666666666602",
    operation: "update",
    auth: {
      uid: "usr-merchant-001",
      email: "merchant@abeni.example",
      email_verified: true,
    },
    payload: {
      status: "processing",
      updatedAt: "REQUEST_TIME",
    },
    expected: "PERMISSION_DENIED",
  },
];
