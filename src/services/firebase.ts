import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db =
  typeof window !== 'undefined'
    ? initializeFirestore(
        app,
        { experimentalForceLongPolling: true },
        firebaseConfig.firestoreDatabaseId
      )
    : getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export class NameTakenError extends Error {
  constructor(message = 'Name already taken - try another') {
    super(message);
    this.name = 'NameTakenError';
  }
}

export interface PlayerProfile {
  uid: string;
  name: string;
  nameLower: string;
  claimId: string;
  bestScore: number;
}

export interface LeaderboardEntry {
  id: string;
  name: string;
  bestScore: number;
  isCurrentUser?: boolean;
}

export function normalizePlayerName(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ');
}

export function validatePlayerName(raw: string): string | null {
  const trimmed = normalizePlayerName(raw);
  if (trimmed.length < 2 || trimmed.length > 12) {
    return 'Name must be 2 to 12 characters.';
  }
  return null;
}

export function encodeNameClaimId(nameLower: string): string {
  const bytes = new TextEncoder().encode(nameLower);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

export function subscribeToAuth(
  callback: (user: User | null) => void
): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export async function fetchPlayerProfile(
  uid: string
): Promise<PlayerProfile | null> {
  const path = `players/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'players', uid));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      uid: String(data.uid ?? uid),
      name: String(data.name ?? ''),
      nameLower: String(data.nameLower ?? ''),
      claimId: String(data.claimId ?? ''),
      bestScore: Number(data.bestScore ?? 0),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function claimPlayerName(
  uid: string,
  rawName: string,
  initialBestScore: number
): Promise<PlayerProfile> {
  const cleanName = normalizePlayerName(rawName);
  const validationErr = validatePlayerName(cleanName);
  if (validationErr) {
    throw new Error(validationErr);
  }

  const nameLower = cleanName.toLowerCase();
  const claimId = encodeNameClaimId(nameLower);
  const safeBest = Math.max(0, Math.min(10000000, Math.floor(initialBestScore)));

  const playerRef = doc(db, 'players', uid);
  const claimRef = doc(db, 'nameClaims', claimId);

  try {
    const result = await runTransaction(db, async (tx) => {
      const existingPlayer = await tx.get(playerRef);
      if (existingPlayer.exists()) {
        const d = existingPlayer.data();
        return {
          uid: String(d.uid),
          name: String(d.name),
          nameLower: String(d.nameLower),
          claimId: String(d.claimId),
          bestScore: Number(d.bestScore ?? 0),
        } satisfies PlayerProfile;
      }

      const existingClaim = await tx.get(claimRef);
      if (existingClaim.exists()) {
        throw new NameTakenError('Name already taken - try another');
      }

      tx.set(claimRef, {
        uid,
        name: cleanName,
        nameLower,
        claimedAt: serverTimestamp(),
      });

      tx.set(playerRef, {
        uid,
        name: cleanName,
        nameLower,
        claimId,
        bestScore: safeBest,
        claimedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      return {
        uid,
        name: cleanName,
        nameLower,
        claimId,
        bestScore: safeBest,
      } satisfies PlayerProfile;
    });

    return result;
  } catch (error) {
    if (error instanceof NameTakenError) {
      throw error;
    }
    const msg = error instanceof Error ? error.message.toLowerCase() : '';
    if (
      msg.includes('already-exists') ||
      msg.includes('aborted') ||
      msg.includes('failed-precondition')
    ) {
      throw new NameTakenError('Name already taken - try another');
    }
    // Check if another user claimed the name concurrently causing rule rejection on overwrite
    try {
      const checkSnap = await getDoc(claimRef);
      if (checkSnap.exists() && checkSnap.data()?.uid !== uid) {
        throw new NameTakenError('Name already taken - try another');
      }
    } catch (innerErr) {
      if (innerErr instanceof NameTakenError) throw innerErr;
    }
    handleFirestoreError(error, OperationType.WRITE, `players/${uid}`);
  }
}

export async function updatePlayerBestScore(
  uid: string,
  newScore: number
): Promise<void> {
  const safeScore = Math.max(0, Math.min(10000000, Math.floor(newScore)));
  const path = `players/${uid}`;
  try {
    await updateDoc(doc(db, 'players', uid), {
      bestScore: safeScore,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchTopThreeLeaderboard(
  currentUid?: string | null
): Promise<LeaderboardEntry[]> {
  const path = 'players';
  try {
    const q = query(
      collection(db, 'players'),
      where('bestScore', '>=', 0),
      orderBy('bestScore', 'desc'),
      limit(3)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? 'Player'),
        bestScore: Number(data.bestScore ?? 0),
        isCurrentUser: Boolean(currentUid && d.id === currentUid),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// Local Storage Fallback Helpers (all wrapped in try/catch)
const LS_NAME_KEY = 'catrun_player_name_v1';
const LS_BEST_KEY = 'catrun_best_score_v1';
const LS_BOARD_KEY = 'catrun_local_leaderboard_v1';

export function readLocalBestScore(): number {
  try {
    const raw = window.localStorage.getItem(LS_BEST_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

export function writeLocalBestScore(score: number): number {
  const safeScore = Math.max(0, Math.floor(score));
  const current = readLocalBestScore();
  const next = Math.max(current, safeScore);
  try {
    window.localStorage.setItem(LS_BEST_KEY, String(next));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return next;
}

export function readLocalPlayerName(): string {
  try {
    const raw = window.localStorage.getItem(LS_NAME_KEY);
    return raw ? normalizePlayerName(raw).slice(0, 12) : '';
  } catch {
    return '';
  }
}

export function writeLocalPlayerName(name: string): void {
  try {
    window.localStorage.setItem(LS_NAME_KEY, normalizePlayerName(name).slice(0, 12));
  } catch {
    // Ignore storage errors
  }
}

export function readLocalLeaderboard(currentName?: string): LeaderboardEntry[] {
  try {
    const raw = window.localStorage.getItem(LS_BOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item) =>
          item &&
          typeof item.name === 'string' &&
          typeof item.bestScore === 'number'
      )
      .sort((a, b) => b.bestScore - a.bestScore)
      .slice(0, 3)
      .map((item, idx) => ({
        id: `local-${idx}-${item.name.toLowerCase()}`,
        name: item.name,
        bestScore: Math.floor(item.bestScore),
        isCurrentUser: Boolean(
          currentName &&
            item.name.toLowerCase() === currentName.trim().toLowerCase()
        ),
      }));
  } catch {
    return [];
  }
}

export function upsertLocalLeaderboard(
  name: string,
  score: number
): LeaderboardEntry[] {
  const clean = normalizePlayerName(name);
  if (!clean) return readLocalLeaderboard();
  const safeScore = Math.max(0, Math.floor(score));
  const lower = clean.toLowerCase();

  let list: { name: string; bestScore: number }[] = [];
  try {
    const raw = window.localStorage.getItem(LS_BOARD_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        list = parsed.filter(
          (x) => x && typeof x.name === 'string' && typeof x.bestScore === 'number'
        );
      }
    }
  } catch {
    list = [];
  }

  const existingIdx = list.findIndex((x) => x.name.toLowerCase() === lower);
  if (existingIdx >= 0) {
    if (safeScore > list[existingIdx].bestScore) {
      list[existingIdx].bestScore = safeScore;
    }
  } else {
    list.push({ name: clean, bestScore: safeScore });
  }

  list.sort((a, b) => b.bestScore - a.bestScore);
  const top3 = list.slice(0, 3);

  try {
    window.localStorage.setItem(LS_BOARD_KEY, JSON.stringify(top3));
  } catch {
    // Ignore storage errors
  }

  return top3.map((item, idx) => ({
    id: `local-${idx}-${item.name.toLowerCase()}`,
    name: item.name,
    bestScore: item.bestScore,
    isCurrentUser: item.name.toLowerCase() === lower,
  }));
}
