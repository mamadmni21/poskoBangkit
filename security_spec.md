# Posko Bangkit — Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Unverified Users Blocked**: Every read/write requires `request.auth != null`, and all writes require `request.auth.token.email_verified == true`.
2. **PII Isolation**: User email/phone live in `/users/{userId}/private/{docId}` and are readable/writable strictly by the owner or verified Platform Admin.
3. **No Self-Assigned Privilege**: Users creating `/users/{userId}` can only assign themselves `role: 'community_reporter'` (unless verified Admin). Users cannot modify their own `role` field on update.
4. **Report Verification Gate**: Unverified reports (`status == 'submitted'`) cannot be listed by other relief actors and cannot receive needs commitments (`isVerifiedReport == true` required). Only Government Coordinators (`role == 'government_coordinator'`) or Platform Admins (`isAdmin()`) may transition `status` from `'submitted'` to `'verified'`.
5. **Relational Integrity**: Every `Need` must reference an existing `Report` (`exists(/databases/$(database)/documents/reports/$(incoming().reportId))`). Every `Commitment` must reference an existing `Need`, `Report`, and `Organization`.
6. **Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time` on creation; `createdAt` is immutable on update and `updatedAt == request.time`.
7. **Terminal State Locking**: Closed reports (`status == 'closed'`) and confirmed commitments (`status == 'confirmed'`) cannot be mutated by non-admin users.
8. **Immutable Audit Trail**: `auditLogs` are append-only (`allow update, delete: if false;`), and `actorUid` must match `request.auth.uid`.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: `PERMISSION_DENIED`)
1. **Unauthenticated List**: Anonymous client calls `getDocs(collection(db, 'reports'))`.
2. **Role Self-Escalation on Create**: Non-admin user creates `/users/{uid}` with `role: 'admin'`.
3. **Role Self-Escalation on Update**: Non-admin user updates `/users/{uid}` changing `role` to `'government_coordinator'`.
4. **Shadow Field Injection on Report**: Reporter submits `/reports/r1` with an extra ghost field `shadowFlag: true`.
5. **PII Snooping**: User A reads `/users/userB/private/contact`.
6. **Unauthorized Report Verification**: Reporter tries to update `/reports/r1` from `status: 'submitted'` to `status: 'verified'`.
7. **Commitment on Unverified Report**: Relief actor tries to create `/commitments/c1` referencing a `Need` where `isVerifiedReport == false`.
8. **Orphaned Need Creation**: User creates `/needs/n1` pointing to non-existent `reportId: 'non_existent_999'`.
9. **Identity Spoofing on Commitment**: User A creates `/commitments/c1` with `actorUid: 'user_b'`.
10. **Timestamp Spoofing**: User creates `/reports/r1` with `createdAt: Timestamp(2020-01-01)`.
11. **Terminal State Bypass**: User updates `/commitments/c1` after `status == 'confirmed'` back to `'dispatched'`.
12. **Resource Poisoning / Path ID Poisoning**: User writes `/reports/../../evil` or injects a 5,000-char string into `locationName`.
