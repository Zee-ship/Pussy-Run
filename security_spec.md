# PUSSY RUN Firestore Security Specification

## 1. Data Invariants
1. **Path-Payload Identity Integrity**: A `players/{uid}` document must have `isValidId(uid)` (`1..128` chars matching `^[a-zA-Z0-9_\-]+$`) and `data.uid == uid`.
2. **Immutable Unique Name Claim**: Every `players/{uid}` document must atomically correspond to a `nameClaims/{claimId}` document (`existsAfter` / `getAfter`) with matching `uid` and `nameLower`. Once claimed, `name`, `nameLower`, `claimId`, `uid`, and `claimedAt` are immutable.
3. **First-Claim Wins**: `nameClaims/{claimId}` is create-only (`allow update, delete: if false`). Two concurrent transactions claiming the same `claimId` cannot both succeed; the earliest commit wins.
4. **Monotonic Best Score & Strict Bounds**: `name` and `nameLower` must be 2–12 characters (`data.nameLower == data.name.lower()`). `bestScore` must be an integer between `0` and `10000000` and cannot decrease on update (`incoming().bestScore >= existing().bestScore`).
5. **Temporal Integrity**: `claimedAt` on create and `updatedAt` on create/update must strictly equal `request.time`.
6. **Zero PII**: Neither `players` nor `nameClaims` stores emails, phone numbers, or addresses.

## 2. Adversarial Payloads
1. **Path-UID Mismatch** (`players/playerB` with `data.uid: "playerA"`) -> `PERMISSION_DENIED`
2. **Invalid Document ID Poisoning** (`players/bad!id` or `>128` chars) -> `PERMISSION_DENIED`
3. **Shadow Field Injection** (`isAdmin: true` or `extra: 1` on `players/playerA`) -> `PERMISSION_DENIED`
4. **Short Name Bypass** (`name: "A"`, length 1 < 2) -> `PERMISSION_DENIED`
5. **Oversized Name / Invalid Claim ID** (`name` > 12 chars or `claimId` non-hex / > 96 chars) -> `PERMISSION_DENIED`
6. **Orphaned Profile Without Name Claim** (creating `players/playerA` without creating `nameClaims/{claimId}` in the same transaction) -> `PERMISSION_DENIED`
7. **Orphaned Name Claim Without Profile** (creating `nameClaims/{claimId}` without creating `players/playerA`) -> `PERMISSION_DENIED`
8. **Name Hijack / Overwrite** (updating or deleting an existing `nameClaims/{claimId}`) -> `PERMISSION_DENIED`
9. **Post-Claim Name Rename** (updating `name` or `nameLower` on `players/playerA`) -> `PERMISSION_DENIED`
10. **Score Downgrade / Negative Score** (updating `bestScore` to `< existing().bestScore` or `< 0` or `> 10000000`) -> `PERMISSION_DENIED`
11. **Client-Spoofed Timestamp** (`claimedAt` or `updatedAt` != `request.time`) -> `PERMISSION_DENIED`
12. **Profile Deletion** (deleting `players/playerA` or `nameClaims/{claimId}`) -> `PERMISSION_DENIED`
