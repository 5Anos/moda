# Atelier Reverie — Firestore Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Strict Ownership & PII Isolation**: Every private document (`users`, `garments`, `materialInventory`, `projects`, `quotations`, `orders`, `notifications`) belongs to a single authenticated `ownerId` (or `userId`). No other signed-in user may `get`, `list`, `update`, or `delete` it unless they are a verified administrator.
2. **Zero Self-Assigned Privileges**: A customer creating `/users/{userId}` may only set `role: 'customer'`; attempting to set `role: 'admin'` or mutating `role` on update is rejected unless the caller is already a verified admin.
3. **Immutable Identity & Creation Timestamps**: `ownerId`, `uid`, and `createdAt` can never be mutated after document creation. Server timestamps (`request.time`) are strictly enforced on `createdAt` (create) and `updatedAt` (create/update).
4. **Terminal State Locking**: Once a `Quotation` reaches `'approved'` or `'declined'`, or an `Order` reaches `'delivered'`, standard users cannot mutate it further (admin override only).
5. **No Blanket List Queries**: Every `allow list` checks `resource.data.ownerId == request.auth.uid || isAdmin()`.
6. **Admin Verification**: Bootstrapped admin check verifies BOTH `request.auth.token.email == 'imaginebycarla2023@gmail.com'` AND `request.auth.token.email_verified == true`, or `exists(/databases/$(database)/documents/admins/$(request.auth.uid))`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Read**: `get /garments/uat-denim-jeans` with `auth = null`.
2. **Cross-User PII Read**: User B executes `get /users/userA`.
3. **Self-Admin Escalation**: User A creates `/users/userA` with `{ role: "admin" }`.
4. **Role Mutation on Update**: User A updates `/users/userA` adding `{ role: "admin" }`.
5. **Owner Spoofing**: User A creates `/garments/g1` with `{ ownerId: "userB" }`.
6. **Shadow Field Injection**: User A updates `/garments/g1` adding undeclared field `{ isVerifiedByStaff: true }`.
7. **ID Poisoning**: User A creates `/garments/../../evil$id!` with invalid path characters.
8. **Oversized String DoS**: User A creates `/garments/g2` with `name` of 500 characters (`> 160`).
9. **Spoofed Unverified Admin Email**: Caller has `email: "imaginebycarla2023@gmail.com"` with `email_verified: false` writing to `/platformConfig/default`.
10. **Terminal Order Tampering**: User A updates `/orders/ord1` whose existing `productionStatus == "delivered"`.
11. **Client Timestamp Forgery**: User A creates `/projects/p1` with `createdAt` set to a fake past timestamp instead of `request.time`.
12. **Blanket List Scraping**: User A runs unfiltered `list /projects` without `where("ownerId", "==", auth.uid)`.
