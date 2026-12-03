# Qwill Dry Fruits Security Specification (Phase 0)

## 1. Data Invariants
1. A `UserAccount` document at `/users/{userId}` can only be read, created, updated, or deleted by the verified authenticated user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`.
2. `UserAccount.uid` must equal `request.auth.uid` on create and remain immutable on update.
3. `UserAccount.createdAt` must equal `request.time` on create and remain immutable on update; `updatedAt` must equal `request.time` on create and update.
4. `cartSingleItems` and `cartBoxes` are strictly bounded (`<= 20` items) and validated on type; `selectedProductIndex` is an integer in `0..4`.
5. A `SavedBox` document at `/users/{userId}/savedBoxes/{boxId}` requires `userId == request.auth.uid`, an existing parent `/users/{userId}` document (Master Gate), `ownerId == request.auth.uid`, `productIndices.size() == 3`, `variantIds.size() == 3`, and `label.size() >= 1 && label.size() <= 80`.
6. No unauthenticated access or cross-user reads/lists/writes are permitted anywhere; default-deny catch-all closes all unspecified paths.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. Unauthenticated write to `/users/attacker_uid`.
2. Authenticated write to `/users/victim_uid` (cross-tenant identity spoofing).
3. Unverified email token (`email_verified: false`) attempting write to `/users/{uid}`.
4. Shadow field injection (`isAdmin: true` or `role: "admin"`) on `/users/{uid}` create or update.
5. Client-forged `createdAt` or `updatedAt` timestamp not equal to `request.time`.
6. Mutating immutable `uid` or `createdAt` on `/users/{uid}` update.
7. Oversized `displayName` (>100 chars) or `email` (>160 chars) resource exhaustion payload.
8. Unbounded `cartSingleItems` array (>20 entries) Denial-of-Wallet payload.
9. Invalid path ID (`boxId` exceeding 128 chars or containing `../$`) on `savedBoxes`.
10. Orphaned `savedBoxes` create when parent `/users/{uid}` does not exist (Master Gate violation).
11. `savedBoxes` create with `productIndices.size() == 5` (violating 3-pack invariant) or `totalMinor < 0`.
12. `list` query on `/users` collection or cross-user `list` on `/users/{victimId}/savedBoxes`.
