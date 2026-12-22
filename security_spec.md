# Security Specification — Sariwa Gulayan Shared Catalog & Cloud Sync

## 1. Data Invariants
1. **Single Shared Product Catalog (`/catalog/{itemId}`)**: Contains strictly non-PII product/pricing data (`catalogScope == 'shared'`). Any user/device may read/list so every user sees identical Retail and Wholesale prices. Only verified admins (`request.auth.token.email_verified == true` AND either bootstrapped owner email `markkenmadrid05@gmail.com` or an existing `/admins/{uid}` document) may create, update, or delete shared catalog items.
2. **Admin Allowlist Protection (`/admins/{adminUid}`)**: Read allowed only for the matching signed-in user to check their own admin flag; client writes (`create`, `update`, `delete`) are completely denied.
3. **Strict Owner Isolation (`/users/{userId}/...`)**: Every store settings doc and receipt doc belongs strictly to `userId` (`ownerId == userId == request.auth.uid`). No user may read or modify another user's receipts or store settings.
4. **Verified Identity & Anti-Spoofing**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
5. **Immutable Fields & Server Timestamps**: `id`, `ownerId`, `createdAt`, and `createdAtIso` are immutable. Timestamps must equal `request.time`.
6. **Strict Keys & Bounded Sizes**: Every `create` enforces `hasAll` + `hasOnly`. Every `update` wraps logic with `isValid[Entity](incoming())` and named action branches using `affectedKeys().hasOnly(...)`.

## 2. Adversarial Test Matrix (All Must Fail with `PERMISSION_DENIED`)
1. Non-admin creating a product in `/catalog/kamatis`.
2. Non-admin updating `pricePerKg` in `/catalog/kamatis`.
3. Non-admin deleting `/catalog/kamatis`.
4. Unverified email spoofing `email: "markkenmadrid05@gmail.com"` with `email_verified: false`.
5. Client attempting to self-grant admin by writing `/admins/{uid}`.
6. Admin injecting ghost field `isVerified: true` into `/catalog/kamatis`.
7. Admin setting negative price `pricePerKg: -10` in `/catalog/kamatis`.
8. Admin forging `updatedBy: "someoneElse"` on `/catalog/kamatis`.
9. Admin forging client timestamp `createdAt` instead of `request.time`.
10. Invalid ID poisoning `/catalog/bad$id!with*chars`.
11. Cross-tenant read/list of `/users/uidA/receipts` by `uidB`.
12. Modifying a `Paid` receipt's `balanceDue` via `RecordBalancePayment` action.
