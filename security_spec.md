# PERMITTRON Firestore Security Specification

## 1. Access Control Model
- **Default Deny**: All unmatched paths deny read and write (`allow read, write: if false`).
- **Authenticated Ownership**: Every collection (`users`, `savedProjects`, `chatSessions`) requires an authenticated Firebase user with `email_verified == true`.
- **Single-User Tenant Isolation**:
  - `/users/{userId}`: Only `request.auth.uid == userId` may `get`, `create`, `update`, or `delete`. Listing `/users` is explicitly disabled (`allow list: if false`).
  - `/savedProjects/{projectId}`: Only the owner (`resource.data.userId == request.auth.uid`) may `get`, `list`, `update`, or `delete`. Creation requires `request.resource.data.userId == request.auth.uid` and `request.resource.data.id == projectId`.
  - `/chatSessions/{sessionId}`: Only the owner (`resource.data.userId == request.auth.uid`) may `get`, `list`, `update`, or `delete`. Creation requires `request.resource.data.userId == request.auth.uid` and `request.resource.data.id == sessionId`.

## 2. Field Validation & Immutability
- Every write enforces strict `keys().hasOnly(...)` and `keys().hasAll(...)` allowlists matching `firebase-blueprint.json`.
- `userId` and `createdAt` are immutable across updates.
- `createdAt` and `updatedAt` must match `request.time` (written via Firestore `serverTimestamp()`).
- String lengths, document ID character sets (`^[a-zA-Z0-9_-]+$`), and `messages` array length (`<= 100`) are enforced in rules.

## 3. Dirty Dozen Security Test Matrix
1. **Unauthenticated read/write**: Rejected on all collections.
2. **Cross-user `savedProjects` read**: User B reading User A's project rejected.
3. **Cross-user `savedProjects` overwrite/delete**: User B updating or deleting User A's project rejected.
4. **Ownership spoofing on create**: User B creating `savedProjects` with `userId: "user-a"` rejected.
5. **`userId` reassignment on update**: User A updating `userId` to `"user-b"` rejected.
6. **Arbitrary extra field injection**: Adding `isAdmin: true` rejected by `hasOnly(...)`.
7. **Timestamp backdating**: Passing client `Date` instead of `request.time` rejected.
8. **`users` collection enumeration**: `list` on `/users` rejected.
9. **Path-ID mismatch**: Creating `/savedProjects/abc` with `data.id = "xyz"` rejected.
10. **Invalid ID / path traversal characters**: IDs with `/` or `.` rejected by `isValidId`.
11. **Oversized strings / unbounded `messages` list**: Arrays > 100 or strings > limits rejected.
12. **Unverified email token**: Token with `email_verified: false` rejected.
