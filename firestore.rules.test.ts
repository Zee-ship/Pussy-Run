/**
 * CAT RUN Firestore Security Rules TDD Specification (Dirty Dozen Adversarial Suite)
 * Documents expected PERMISSION_DENIED outcomes for all 12 attack vectors in security_spec.md.
 */

export interface AdversarialCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email_verified: boolean } | null;
  payload: Record<string, unknown>;
  expected: 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: AdversarialCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Create',
    operation: 'create',
    path: 'players/userA',
    auth: null,
    payload: { uid: 'userA', name: 'Pika', nameLower: 'pika', claimId: '70696b61', bestScore: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Create',
    operation: 'create',
    path: 'players/userA',
    auth: { uid: 'userA', email_verified: false },
    payload: { uid: 'userA', name: 'Pika', nameLower: 'pika', claimId: '70696b61', bestScore: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'UID Spoofing',
    operation: 'create',
    path: 'players/userB',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userB', name: 'Pika', nameLower: 'pika', claimId: '70696b61', bestScore: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Shadow Field Injection',
    operation: 'create',
    path: 'players/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', name: 'Pika', nameLower: 'pika', claimId: '70696b61', bestScore: 0, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Short Name Bypass',
    operation: 'create',
    path: 'players/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', name: 'A', nameLower: 'a', claimId: '61', bestScore: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Oversized Name / ID Poisoning',
    operation: 'create',
    path: 'players/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', name: 'TooLongName1234', nameLower: 'toolongname1234', claimId: 'BAD_ID!', bestScore: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Orphaned Profile Without Name Claim',
    operation: 'create',
    path: 'players/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', name: 'Pika', nameLower: 'pika', claimId: '70696b61', bestScore: 0 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Orphaned Name Claim Without Profile',
    operation: 'create',
    path: 'nameClaims/70696b61',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', name: 'Pika', nameLower: 'pika' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Name Hijack / Overwrite',
    operation: 'update',
    path: 'nameClaims/70696b61',
    auth: { uid: 'userB', email_verified: true },
    payload: { uid: 'userB', name: 'Pika', nameLower: 'pika' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Post-Claim Name Rename',
    operation: 'update',
    path: 'players/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { name: 'NewName', nameLower: 'newname' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Score Downgrade / Negative Score',
    operation: 'update',
    path: 'players/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { bestScore: -50 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Client-Spoofed Timestamp',
    operation: 'create',
    path: 'players/userA',
    auth: { uid: 'userA', email_verified: true },
    payload: { uid: 'userA', name: 'Pika', nameLower: 'pika', claimId: '70696b61', bestScore: 0, claimedAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
];
