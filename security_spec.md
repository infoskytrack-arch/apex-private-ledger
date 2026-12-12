# Security Specification — Apex Private Ledger

## 1. Data Invariants
1. **Strict Multi-Tenant Isolation**: Every document lives under `/users/{userId}/...`. No authenticated user may read, list, create, update, or delete any document outside their own `request.auth.uid` namespace.
2. **Verified Identity**: All writes require `request.auth != null && request.auth.token.email_verified == true`.
3. **Parent Integrity (Master Gate)**: Bank accounts, clients, private QR assets, and payments cannot be created unless the owner's `/users/{userId}` profile document exists (or is created in the same atomic batch).
4. **Atomic Repayment Integrity**: A payment record in `/users/{userId}/payments/{paymentId}` can only be created for an existing `active` client under the same user, AND the client's `totalPaid` must atomically increase in the same batch (`getAfter(...)`).
5. **Terminal State Locking**: Once a client ledger reaches `status == 'settled'`, all further updates to that client document are permanently rejected.
6. **Immutable Audit History**: Payment records in `/users/{userId}/payments/{paymentId}` cannot be mutated after creation (`allow update: if false`).
7. **Strict Validation Synchronicity**: Every string enforces `.size()` limits, every ID matches `^[a-zA-Z0-9_\-]+$`, client mobile strictly matches `^[0-9]{10}$`, ledgerId matches `^SKY-[0-9]{4,8}$`, and server timestamps (`request.time`) are mandatory on `createdAt`/`updatedAt`.

## 2. The "Dirty Dozen" Adversarial Payloads (Must Return PERMISSION_DENIED)
1. **Cross-Tenant Read**: User B reads `/users/userA/clients/c1`.
2. **Cross-Tenant List**: User B lists `/users/userA/payments` even with matching query filters.
3. **Unverified Email Write**: User A with `email_verified: false` creates `/users/userA`.
4. **Identity Spoofing**: User A creates `/users/userA/clients/c1` with `userId: "userB"`.
5. **Shadow Field Injection**: User A creates `/users/userA` with extra ghost field `isAdmin: true`.
6. **Invalid 10-Digit Mobile**: User A creates client with `mobile: "12345"` or `"987654321a"`.
7. **ID Poisoning**: User A creates `/users/userA/banks/invalid$id!with*chars` or >128-char doc ID.
8. **Client-Forged Timestamp**: User A creates client with client-supplied `createdAt` instead of `serverTimestamp()`.
9. **Terminal State Violation**: User A attempts to update a client whose `status` is already `'settled'`.
10. **Orphaned Payment (Non-Atomic)**: User A creates `/users/userA/payments/p1` without atomically incrementing `clients/{clientId}.totalPaid` in the same batch.
11. **Immutable Field Tampering**: User A updates client `ledgerId` or `principalAmount` or `createdAt` on an active client.
12. **Value Poisoning / Resource Exhaustion**: User A updates `businessName` with a 5,000-character string or non-string boolean.
