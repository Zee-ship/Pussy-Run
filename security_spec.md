# CAT RUN Firestore Security Specification

## 1. Data Invariants
1. **One Profile Per Signed-In User**: A `players/{uid}` document may only be created or updated by the authenticated, email-verified user whose `request.auth.uid == uid`, and `data.uid` must equal `uid`.
2. **Immutable Unique Name Claim**: Every `players/{uid}` document must atomically correspond to a `nameClaims/{claimId}` document (`existsAfter` / `getAfter`) with matching `uid` and `nameLower`. Once claimed, `name`, `nameLower`, `claimId`, `uid`, and `claimedAt` are immutable.
3. **First-Claim Wins**: `nameClaims/{claimId}` is create-only (`allow update, delete: if false`). Two concurrent transactions claiming the same `claimId` cannot both succeed; the earliest commit wins.
4. **Monotonic Best Score & Strict Bounds**: `name` and `nameLower` must be 2–12 characters (`data.nameLower == data.name.lower()`). `bestScore` must be an integer between `0` and `10000000` and cannot decrease on update (`incoming().bestScore >= existing().bestScore`).
5. **Temporal Integrity**: `claimedAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
6. **Zero PII**: Neither `players` nor `nameClaims` stores emails, phone numbers, or addresses.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Create** (`auth: null`) on `players/userA` -> `PERMISSION_DENIED`
2. **Unverified Email Create** (`auth.token.email_verified: false`) on `players/userA` -> `PERMISSION_DENIED`
3. **UID Spoofing** (`auth.uid: "userA"` creating `players/userB` or `data.uid: "userB"`) -> `PERMISSION_DENIED`
4. **Shadow Field Injection** (`isAdmin: true` or `extra: 1` on `players/userA`) -> `PERMISSION_DENIED`
5. **Short Name Bypass** (`name: "A"`, length 1 < 2) -> `PERMISSION_DENIED`
6. **Oversized Name / ID Poisoning** (`name` > 12 chars or `claimId` > 96 chars / invalid chars) -> `PERMISSION_DENIED`
7. **Orphaned Profile Without Name Claim** (creating `players/userA` without creating `nameClaims/{claimId}` in the same transaction) -> `PERMISSION_DENIED`
8. **Orphaned Name Claim Without Profile** (creating `nameClaims/{claimId}` without creating `players/userA`) -> `PERMISSION_DENIED`
9. **Name Hijack / Overwrite** (updating or deleting an existing `nameClaims/{claimId}`) -> `PERMISSION_DENIED`
10. **Post-Claim Name Rename** (updating `name` or `nameLower` on `players/userA`) -> `PERMISSION_DENIED`
11. **Score Downgrade / Negative Score** (updating `bestScore` to `< existing().bestScore` or `< 0`) -> `PERMISSION_DENIED`
12. **Client-Spoofed Timestamp** (`claimedAt` or `updatedAt` != `request.time`) -> `PERMISSION_DENIED`
