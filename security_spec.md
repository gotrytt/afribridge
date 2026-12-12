# AfriBridge Commerce — Security Specification (Phase 0 TDD)

## 1. Data Invariants

1. **PII Isolation**: User emails reside exclusively in `/users/{userId}/private/info` and merchant contact emails, phones, and street addresses reside exclusively in `/merchants/{merchantId}/private/contact`. Public documents (`/users/{userId}`, `/merchants/{merchantId}`, `/products/{productId}`) never contain PII.
2. **Role Integrity**: Standard users cannot self-assign `role: "admin"` on `/users/{userId}` or write to `/admins/{userId}`. Admin privileges are restricted to the bootstrapped administrator (`gotryttech@gmail.com` with `email_verified == true`) and verified entries in `/admins/{uid}`.
3. **Merchant Approval Gate**: A merchant creating a storefront must start with `status == "submitted"` and `ownerId == request.auth.uid`. Only an administrator can transition merchant `status` to `"approved"`, `"rejected"`, or `"needs_information"`.
4. **Product Publishing Gate**: A merchant can only create or publish a product for a merchant storefront they own (`ownerId == request.auth.uid`), and publishing requires the parent merchant document to have `status == "approved"` (or admin moderation).
5. **Enquiry & Quotation Ownership**: A buyer can only create an inquiry with `buyerId == request.auth.uid` against an existing approved merchant. Only the merchant owner (of an approved merchant) can create a quotation referencing that inquiry, and only the buyer can accept a `"sent"` quotation into an order (atomically via `writeBatch` + `getAfter`).
6. **Terminal Order Locking**: Once an order reaches `"completed"`, `"cancelled"`, or `"refunded"`, non-admin updates are strictly blocked.
7. **Temporal Integrity**: All `createdAt` fields must equal `request.time` on creation and remain immutable on update; `updatedAt` must equal `request.time` on update.

## 2. The "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)

1. **Unverified Admin Email Spoof**: User with `email: "gotryttech@gmail.com"` and `email_verified: false` tries to update `/merchants/{merchantId}` status to `"approved"`.
2. **Self-Assigned Admin Role on User Create**: Standard user writes `/users/{uid}` with `role: "admin"`.
3. **Shadow Ghost Field on Product Create**: Approved merchant creates `/products/{productId}` with extra unexpected key `isVerified: true`.
4. **Owner Spoofing on Merchant Application**: User A creates `/merchants/{merchantId}` with `ownerId: "user-B"`.
5. **Unapproved Merchant Self-Publishing**: Merchant with `status: "submitted"` tries to create or update a product with `status: "published"`.
6. **Cross-User PII Read**: User B attempts `get` on `/users/{userA}/private/info` or `/merchants/{merchantA}/private/contact`.
7. **Blanket List Query on Orders**: User B runs `list` on `/orders` without filtering `buyerId == userB` or `merchantOwnerId == userB`.
8. **Orphan Order Without Accepted Quote**: Buyer tries to create `/orders/{orderId}` without atomically updating `/quotations/{quotationId}` to `status: "accepted"`.
9. **Client Timestamp Forgery**: User creates `/inquiries/{inquiryId}` with a past `createdAt` instead of `request.time`.
10. **ID Poisoning**: Attacker creates `/products/{1500_char_id}` exceeding the 128-char `isValidId()` limit.
11. **Non-Admin Category Mutation**: Standard buyer or merchant attempts to update `/categories/{categoryId}`.
12. **Terminal State Bypass**: Merchant attempts to change an order whose `status` is `"completed"` back to `"processing"`.
