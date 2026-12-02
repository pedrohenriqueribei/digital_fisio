import { initializeApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updatePassword,
  reload,
  User as FirebaseUser,
} from 'firebase/auth';
import { getFirestore, Firestore, doc, getDocFromServer } from 'firebase/firestore';
import { getStorage, FirebaseStorage, ref, uploadBytes, uploadString, getDownloadURL } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

const LEGACY_PSICONNECT_DB_ID = 'ai-studio-psiconnect-230ab3cb-014d-48bc-9bc7-a63bde403618';

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.firestoreDatabaseId &&
    !firebaseConfig.projectId.includes('unconfigured') &&
    firebaseConfig.firestoreDatabaseId !== LEGACY_PSICONNECT_DB_ID
);

let app: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let googleProviderInstance: GoogleAuthProvider | null = null;
let storageInstance: FirebaseStorage | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(firebaseConfig);
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
  authInstance = getAuth(app);
  googleProviderInstance = new GoogleAuthProvider();
  storageInstance = getStorage(app);
}

export const db = dbInstance as Firestore;
export const auth = authInstance as Auth;
export const googleProvider = googleProviderInstance as GoogleAuthProvider;
export const firebaseStorage = storageInstance as FirebaseStorage;

// Error handler types conforming to Firebase skill specifications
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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo:
        auth?.currentUser?.providerData?.map(provider => ({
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

export async function testConnection(): Promise<boolean> {
  if (!isFirebaseConfigured || !dbInstance) {
    return false;
  }
  try {
    await getDocFromServer(doc(dbInstance, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline or connecting. Check network configuration.');
    }
    return false;
  }
}

if (isFirebaseConfigured) {
  testConnection();
}

function readFileAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(reader.error || new Error('Erro ao ler arquivo de mídia.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Uploads an image/media File, Blob, or data: URL to Firebase Storage when configured,
 * or returns a safe local data URL when running in local decoupled mode.
 */
export async function uploadMediaToStorage(storagePath: string, input: File | Blob | string): Promise<string> {
  if (typeof input === 'string') {
    if (input.startsWith('https://') || (!isFirebaseConfigured && input.startsWith('data:'))) {
      return input;
    }
    if (!input.startsWith('data:')) {
      throw new Error('Formato de mídia inválido para upload.');
    }
  }

  if (!isFirebaseConfigured || !storageInstance) {
    if (typeof input === 'string') return input;
    return readFileAsDataUrl(input);
  }

  const safePath = storagePath.replace(/[^a-zA-Z0-9/_.-]/g, '_');
  const storageRef = ref(storageInstance, safePath);

  if (typeof input === 'string') {
    await uploadString(storageRef, input, 'data_url');
  } else {
    await uploadBytes(storageRef, input);
  }

  return getDownloadURL(storageRef);
}

/**
 * Recursively strips `undefined` properties and array entries from plain objects
 * so Firestore setDoc/updateDoc/addDoc calls never fail with "Unsupported field value: undefined".
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter(item => item !== undefined)
      .map(item => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return value;
    }
    const result: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        result[k] = stripUndefinedDeep(v);
      }
    });
    return result as T;
  }
  return value;
}

export {
  fbSignOut,
  onAuthStateChanged,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updatePassword,
  reload,
};
export type { FirebaseUser };
