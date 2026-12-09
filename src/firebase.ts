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
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { BimElement, BimProject } from './bim/types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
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
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) ?? [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export function subscribeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

const inFlightProfileSync = new Map<string, Promise<void>>();
const syncedProfileUids = new Set<string>();
const inFlightProjectSave = new Map<string, Promise<BimProject>>();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  await result.user.getIdToken();
  await syncUserProfile(result.user);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  syncedProfileUids.clear();
  await signOut(auth);
}

export async function syncUserProfile(user: User): Promise<void> {
  if (syncedProfileUids.has(user.uid)) {
    return;
  }
  const existing = inFlightProfileSync.get(user.uid);
  if (existing) {
    return existing;
  }

  const run = (async () => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    let currentOp: OperationType = OperationType.GET;
    try {
      await user.getIdToken();
      const snap = await getDoc(ref);
      const baseProfile = {
        email: (user.email ?? 'user@buildbim.local').slice(0, 320),
        displayName: (user.displayName ?? user.email?.split('@')[0] ?? 'BIM User').slice(0, 160),
        ...(user.photoURL ? { photoURL: user.photoURL.slice(0, 2048) } : {}),
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        currentOp = OperationType.UPDATE;
        await updateDoc(ref, baseProfile);
      } else {
        currentOp = OperationType.CREATE;
        await setDoc(ref, {
          uid: user.uid,
          ...baseProfile,
          createdAt: serverTimestamp(),
        });
      }
      syncedProfileUids.add(user.uid);
    } catch (error) {
      handleFirestoreError(error, currentOp, path);
    } finally {
      inFlightProfileSync.delete(user.uid);
    }
  })();

  inFlightProfileSync.set(user.uid, run);
  return run;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned.length > 0 ? cleaned : `PRJ-${Date.now().toString(36).toUpperCase()}`;
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

interface CloudRoutePoint {
  x: number;
  y: number;
  z: number;
}

function encodeElementForCloud(el: BimElement): Record<string, unknown> {
  const cleaned = stripUndefined({ ...el }) as Record<string, unknown>;
  if (Array.isArray(el.routePoints)) {
    cleaned.routePoints = el.routePoints.map(([x, y, z]) => ({ x, y, z }));
  }
  return cleaned;
}

function decodeElementFromCloud(raw: Record<string, unknown>): BimElement {
  const next = { ...raw } as Record<string, unknown>;
  const rawPoints = raw.routePoints as Array<[number, number, number] | CloudRoutePoint> | undefined;
  if (Array.isArray(rawPoints)) {
    next.routePoints = rawPoints.map((pt) =>
      Array.isArray(pt) ? pt : [pt.x, pt.y, pt.z]
    ) as [number, number, number][];
  }
  return next as unknown as BimElement;
}

export async function saveUserProject(uid: string, project: BimProject): Promise<BimProject> {
  const projectId = sanitizeId(project.id);
  const lockKey = `${uid}:${projectId}`;
  const prevSave = inFlightProjectSave.get(lockKey);

  let run!: Promise<BimProject>;
  run = (async () => {
    if (prevSave) {
      await prevSave.catch(() => undefined);
    }
    const path = `users/${uid}/projects/${projectId}`;
    const ref = doc(db, 'users', uid, 'projects', projectId);

    const cleanSpec = stripUndefined({
      ...project.spec,
      projectName: (project.spec.projectName || 'Untitled Project').slice(0, 160),
      floorsCount: Math.max(1, Math.min(20, Math.round(project.spec.floorsCount))),
    });
    const cleanElements = project.elements.slice(0, 2500).map(encodeElementForCloud);
    const cleanRooms = stripUndefined(project.rooms.slice(0, 200));
    const cleanHistory = stripUndefined(project.history.slice(-15));
    const safeVersion = Math.max(1, Math.min(100000, Math.round(project.version)));

    let currentOp: OperationType = OperationType.GET;
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        currentOp = OperationType.UPDATE;
        await updateDoc(ref, {
          name: cleanSpec.projectName,
          buildingType: cleanSpec.buildingType,
          version: safeVersion,
          clientUpdatedAt: project.updatedAt,
          spec: cleanSpec,
          elements: cleanElements,
          rooms: cleanRooms,
          history: cleanHistory,
          updatedAt: serverTimestamp(),
        });
      } else {
        currentOp = OperationType.CREATE;
        await setDoc(ref, {
          id: projectId,
          userId: uid,
          name: cleanSpec.projectName,
          buildingType: cleanSpec.buildingType,
          version: safeVersion,
          clientUpdatedAt: project.updatedAt,
          spec: cleanSpec,
          elements: cleanElements,
          rooms: cleanRooms,
          history: cleanHistory,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      return { ...project, id: projectId };
    } catch (error) {
      handleFirestoreError(error, currentOp, path);
    } finally {
      if (inFlightProjectSave.get(lockKey) === run) {
        inFlightProjectSave.delete(lockKey);
      }
    }
  })();

  inFlightProjectSave.set(lockKey, run);
  return run;
}

export async function loadUserProjects(uid: string): Promise<BimProject[]> {
  const path = `users/${uid}/projects`;
  try {
    const q = query(
      collection(db, 'users', uid, 'projects'),
      orderBy('updatedAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updatedIso =
        data.updatedAt instanceof Timestamp
          ? data.updatedAt.toDate().toISOString()
          : typeof data.clientUpdatedAt === 'string'
            ? data.clientUpdatedAt
            : new Date().toISOString();
      return {
        id: typeof data.id === 'string' ? data.id : d.id,
        version: typeof data.version === 'number' ? data.version : 1,
        updatedAt: updatedIso,
        spec: data.spec,
        elements: Array.isArray(data.elements)
          ? data.elements.map((el: Record<string, unknown>) => decodeElementFromCloud(el))
          : [],
        rooms: Array.isArray(data.rooms) ? data.rooms : [],
        history: Array.isArray(data.history) ? data.history : [],
      } as BimProject;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteUserProject(uid: string, projectId: string): Promise<void> {
  const safeId = sanitizeId(projectId);
  const path = `users/${uid}/projects/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'projects', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
