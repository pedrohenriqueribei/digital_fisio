import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  User,
  UserRole,
  ProfessionalType,
  ADMIN_BOOTSTRAP_EMAIL,
  isProfessionalRole,
  resolveProfessionalType,
  resolveCareCategory,
} from '../types';
import { storage } from '../services/storage';
import { clinicalFormStorage } from '../services/clinicalFormStorage';
import { psychologicalRecordStorage } from '../services/psychologicalRecordStorage';
import { moodTrackerStorage } from '../services/moodTrackerStorage';
import {
  auth,
  db,
  isFirebaseConfigured,
  googleProvider,
  signInWithPopup,
  fbSignOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  reload,
  FirebaseUser,
} from '../services/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

export type RegisterInput = Omit<User, 'id' | 'joinedAt'> & {
  password: string;
};

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  isAdmin: boolean;
  emailVerified: boolean;
  firebaseUser: FirebaseUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  register: (data: RegisterInput) => Promise<{ success: boolean; error?: string; user?: User }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  resendVerificationEmail: () => Promise<{ success: boolean; error?: string }>;
  refreshEmailVerification: () => Promise<boolean>;
  signInWithGoogle: (preferredRole?: UserRole) => Promise<{ success: boolean; error?: string; user?: User }>;
  logout: () => Promise<void>;
  updateProfile: (updatedData: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const LOCAL_AUTH_STORAGE_KEY = 'digitalfisio_local_auth_v1';

interface LocalCredentialEntry {
  uid: string;
  digest: string;
}

async function computeCredentialDigest(email: string, password: string): Promise<string> {
  const normalized = `${email.trim().toLowerCase()}::${password}`;
  if (typeof globalThis.crypto?.subtle !== 'undefined') {
    const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(normalized));
    return Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return btoa(unescape(encodeURIComponent(normalized)));
}

function readLocalCredentials(): Record<string, LocalCredentialEntry> {
  try {
    const raw = localStorage.getItem(LOCAL_AUTH_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, LocalCredentialEntry>) : {};
  } catch {
    return {};
  }
}

function saveLocalCredentials(map: Record<string, LocalCredentialEntry>): void {
  try {
    localStorage.setItem(LOCAL_AUTH_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function translateFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code || '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Este e-mail já está cadastrado. Tente fazer login ou recuperar sua senha.';
    case 'auth/invalid-email':
      return 'Formato de e-mail inválido.';
    case 'auth/weak-password':
      return 'A senha deve conter no mínimo 6 caracteres.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'E-mail ou senha incorretos. Verifique seus dados ou recupere sua senha.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.';
    case 'auth/popup-closed-by-user':
      return 'A janela de login com Google foi fechada antes da conclusão.';
    case 'auth/network-request-failed':
      return 'Falha de conexão com a rede. Verifique sua internet.';
    default:
      return error instanceof Error ? error.message : 'Erro ao autenticar. Tente novamente.';
  }
}

async function resolveAdminStatus(fbUser: FirebaseUser): Promise<boolean> {
  if (!isFirebaseConfigured || !db) return false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
    if (adminSnap.exists()) return true;

    if (
      fbUser.emailVerified &&
      fbUser.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()
    ) {
      await setDoc(doc(db, 'admins', fbUser.uid), {
        uid: fbUser.uid,
        email: fbUser.email.toLowerCase(),
        grantedAt: new Date().toISOString(),
      });
      return true;
    }
  } catch {
    // non-admin user
  }
  return false;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => storage.getCurrentUser());
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [isAdmin, setIsAdmin] = useState<boolean>(() => Boolean(storage.getCurrentUser()?.isAdmin));
  const pendingGoogleRoleRef = React.useRef<UserRole | null>(null);

  const syncAllServicesForUser = (resolvedUser: User, adminFlag: boolean) => {
    storage.startAuthSync(resolvedUser.id, resolvedUser.role, adminFlag);
    clinicalFormStorage.startAuthSync(resolvedUser.id, resolvedUser.role, adminFlag);
    psychologicalRecordStorage.startAuthSync(resolvedUser.id, resolvedUser.role, adminFlag);
    moodTrackerStorage.startAuthSync(resolvedUser.id);
  };

  const stopAllServices = () => {
    storage.stopAuthSync();
    clinicalFormStorage.stopAuthSync();
    psychologicalRecordStorage.stopAuthSync();
    moodTrackerStorage.stopAuthSync();
  };

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      const restored = storage.getCurrentUser();
      if (restored) {
        const adminFlag =
          Boolean(restored.isAdmin) ||
          restored.email?.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
        setIsAdmin(adminFlag);
        syncAllServicesForUser(restored, adminFlag);
      }

      const unsubscribeLocalStorage = storage.subscribe(() => {
        const active = storage.getCurrentUser();
        if (!active) return;
        const latest = storage.getUsers().find(u => u.id === active.id);
        if (latest) {
          setUser(prev => {
            if (!prev || prev.id !== latest.id) return prev;
            storage.setCurrentUser(latest);
            return latest;
          });
        }
      });

      return () => {
        unsubscribeLocalStorage();
      };
    }

    const unsubscribe = onAuthStateChanged(auth, async fbUser => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setIsAdmin(false);
        stopAllServices();
        storage.setCurrentUser(null);
        setUser(null);
        return;
      }

      const adminFlag = await resolveAdminStatus(fbUser);
      setIsAdmin(adminFlag);

      let resolvedUser = await storage.fetchUserByIdFromFirestore(fbUser.uid);

      if (!resolvedUser) {
        const requested = pendingGoogleRoleRef.current || 'patient';
        const isProfReq = requested !== 'patient';
        const mappedProfType: ProfessionalType = resolveProfessionalType(requested);

        resolvedUser = {
          id: fbUser.uid,
          name: fbUser.displayName || 'Usuário Digital Fisio',
          email: fbUser.email || '',
          role: 'patient',
          isAdmin: adminFlag,
          emailVerified: fbUser.emailVerified,
          verificationStatus: isProfReq ? 'pending' : 'none',
          ...(isProfReq
            ? {
                requestedRole: mappedProfType,
                professionalType: mappedProfType,
                careCategory: resolveCareCategory(mappedProfType),
              }
            : {}),
          avatar: fbUser.photoURL || undefined,
          joinedAt: new Date().toISOString(),
        };
        await storage.saveUserToFirestore(resolvedUser);
      } else {
        resolvedUser = {
          ...resolvedUser,
          emailVerified: fbUser.emailVerified,
          isAdmin: adminFlag || resolvedUser.isAdmin,
        };
      }

      storage.setCurrentUser(resolvedUser);
      setUser(resolvedUser);
      syncAllServicesForUser(resolvedUser, adminFlag);
    });

    const unsubscribeStorage = storage.subscribe(() => {
      const currentFb = auth.currentUser;
      if (!currentFb) return;
      const latest = storage.getUsers().find(u => u.id === currentFb.uid);
      if (latest) {
        setUser(prev => {
          if (!prev || prev.id !== latest.id) return prev;
          const merged = { ...latest, emailVerified: currentFb.emailVerified };
          storage.setCurrentUser(merged);
          return merged;
        });
      }
    });

    return () => {
      unsubscribe();
      unsubscribeStorage();
    };
  }, []);

  const signInWithGoogle = async (
    preferredRole: UserRole = 'patient'
  ): Promise<{ success: boolean; error?: string; user?: User }> => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      return {
        success: false,
        error:
          'O login com Google exige a conexão com um projeto Firebase próprio do Digital Fisio. Utilize e-mail e senha no modo local.',
      };
    }
    pendingGoogleRoleRef.current = preferredRole;
    try {
      const res = await signInWithPopup(auth, googleProvider);
      const fbUser = res.user;
      const adminFlag = await resolveAdminStatus(fbUser);
      setIsAdmin(adminFlag);

      let resolvedUser = await storage.fetchUserByIdFromFirestore(fbUser.uid);
      if (!resolvedUser) {
        const isProfReq = preferredRole !== 'patient';
        const mappedProfType: ProfessionalType = resolveProfessionalType(preferredRole);

        resolvedUser = {
          id: fbUser.uid,
          name: fbUser.displayName || 'Usuário Digital Fisio',
          email: fbUser.email || '',
          role: 'patient',
          isAdmin: adminFlag,
          emailVerified: fbUser.emailVerified,
          verificationStatus: isProfReq ? 'pending' : 'none',
          ...(isProfReq
            ? {
                requestedRole: mappedProfType,
                professionalType: mappedProfType,
                careCategory: resolveCareCategory(mappedProfType),
              }
            : {}),
          avatar: fbUser.photoURL || undefined,
          joinedAt: new Date().toISOString(),
        };
        await storage.saveUserToFirestore(resolvedUser);
      } else {
        resolvedUser = {
          ...resolvedUser,
          emailVerified: fbUser.emailVerified,
          isAdmin: adminFlag || resolvedUser.isAdmin,
        };
      }

      storage.setCurrentUser(resolvedUser);
      setUser(resolvedUser);
      syncAllServicesForUser(resolvedUser, adminFlag);
      return { success: true, user: resolvedUser };
    } catch (err) {
      return { success: false, error: translateFirebaseAuthError(err) };
    } finally {
      pendingGoogleRoleRef.current = null;
    }
  };

  const login = async (
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string; user?: User }> => {
    if (!isFirebaseConfigured || !auth) {
      const normalizedEmail = email.trim().toLowerCase();
      const creds = readLocalCredentials();
      const entry = creds[normalizedEmail];
      const digest = await computeCredentialDigest(normalizedEmail, password);
      if (!entry || entry.digest !== digest) {
        return {
          success: false,
          error: 'E-mail ou senha incorretos no ambiente local. Caso ainda não tenha conta, crie seu cadastro.',
        };
      }
      const existing =
        storage.getUserById(entry.uid) || storage.getLocalUserByEmail(normalizedEmail);
      if (!existing) {
        return {
          success: false,
          error: 'Conta não encontrada no armazenamento local.',
        };
      }
      const adminFlag =
        Boolean(existing.isAdmin) || normalizedEmail === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
      const resolvedUser: User = { ...existing, isAdmin: adminFlag, emailVerified: true };
      setIsAdmin(adminFlag);
      storage.setCurrentUser(resolvedUser);
      setUser(resolvedUser);
      syncAllServicesForUser(resolvedUser, adminFlag);
      return { success: true, user: resolvedUser };
    }

    try {
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const fbUser = cred.user;
      const adminFlag = await resolveAdminStatus(fbUser);
      setIsAdmin(adminFlag);

      let resolvedUser = await storage.fetchUserByIdFromFirestore(fbUser.uid);
      if (!resolvedUser) {
        resolvedUser = {
          id: fbUser.uid,
          name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Usuário Digital Fisio',
          email: fbUser.email || email.trim(),
          role: 'patient',
          isAdmin: adminFlag,
          emailVerified: fbUser.emailVerified,
          verificationStatus: 'none',
          joinedAt: new Date().toISOString(),
        };
        await storage.saveUserToFirestore(resolvedUser);
      } else {
        resolvedUser = {
          ...resolvedUser,
          emailVerified: fbUser.emailVerified,
          isAdmin: adminFlag || resolvedUser.isAdmin,
        };
      }

      storage.setCurrentUser(resolvedUser);
      setUser(resolvedUser);
      syncAllServicesForUser(resolvedUser, adminFlag);
      return { success: true, user: resolvedUser };
    } catch (err) {
      return { success: false, error: translateFirebaseAuthError(err) };
    }
  };

  const register = async (
    data: RegisterInput
  ): Promise<{ success: boolean; error?: string; user?: User }> => {
    const { password, role: desiredRole, ...rest } = data;
    const normalizedEmail = data.email.trim().toLowerCase();
    const requestedProf = isProfessionalRole(desiredRole);
    const mappedProfType: ProfessionalType | undefined = requestedProf
      ? resolveProfessionalType(data.professionalType || desiredRole)
      : undefined;

    if (!isFirebaseConfigured || !auth) {
      const creds = readLocalCredentials();
      if (creds[normalizedEmail]) {
        return {
          success: false,
          error: 'Este e-mail já está cadastrado neste navegador. Faça login para continuar.',
        };
      }

      const localUid = 'df_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 7);
      const adminFlag = normalizedEmail === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
      const digest = await computeCredentialDigest(normalizedEmail, password);
      creds[normalizedEmail] = { uid: localUid, digest };
      saveLocalCredentials(creds);

      const createdUser: User = {
        ...rest,
        id: localUid,
        email: normalizedEmail,
        role: requestedProf && mappedProfType ? mappedProfType : 'patient',
        isAdmin: adminFlag,
        emailVerified: true,
        verificationStatus: requestedProf ? 'approved' : 'none',
        ...(requestedProf && mappedProfType
          ? {
              requestedRole: mappedProfType,
              professionalType: mappedProfType,
              careCategory: resolveCareCategory(mappedProfType),
              verifiedAt: new Date().toISOString(),
            }
          : {}),
        joinedAt: new Date().toISOString(),
      };

      await storage.saveUserToFirestore(createdUser);
      storage.setCurrentUser(createdUser);
      setIsAdmin(adminFlag);
      setUser(createdUser);
      syncAllServicesForUser(createdUser, adminFlag);
      return { success: true, user: createdUser };
    }

    try {
      const cred = await createUserWithEmailAndPassword(auth, data.email.trim(), password);
      const fbUser = cred.user;

      try {
        await sendEmailVerification(fbUser);
      } catch {
        // Non-fatal if verification email dispatch throttles
      }

      const createdUser: User = {
        ...rest,
        id: fbUser.uid,
        email: fbUser.email || normalizedEmail,
        role: 'patient',
        emailVerified: fbUser.emailVerified,
        verificationStatus: requestedProf ? 'pending' : 'none',
        ...(requestedProf && mappedProfType
          ? {
              requestedRole: mappedProfType,
              professionalType: mappedProfType,
              careCategory: resolveCareCategory(mappedProfType),
            }
          : {}),
        joinedAt: new Date().toISOString(),
      };

      await storage.saveUserToFirestore(createdUser);
      storage.setCurrentUser(createdUser);
      setUser(createdUser);
      syncAllServicesForUser(createdUser, false);
      return { success: true, user: createdUser };
    } catch (err) {
      return { success: false, error: translateFirebaseAuthError(err) };
    }
  };

  const sendPasswordReset = async (email: string): Promise<{ success: boolean; error?: string }> => {
    if (!email.trim()) {
      return { success: false, error: 'Informe seu e-mail cadastrado para recuperar a senha.' };
    }
    if (!isFirebaseConfigured || !auth) {
      return {
        success: false,
        error: 'Recuperação por e-mail requer conexão ativa com um servidor de autenticação.',
      };
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      return { success: true };
    } catch (err) {
      return { success: false, error: translateFirebaseAuthError(err) };
    }
  };

  const resendVerificationEmail = async (): Promise<{ success: boolean; error?: string }> => {
    if (!isFirebaseConfigured || !auth?.currentUser) {
      return { success: false, error: 'Faça login para reenviar o e-mail de verificação.' };
    }
    try {
      await sendEmailVerification(auth.currentUser);
      return { success: true };
    } catch (err) {
      return { success: false, error: translateFirebaseAuthError(err) };
    }
  };

  const refreshEmailVerification = async (): Promise<boolean> => {
    if (!isFirebaseConfigured || !auth?.currentUser) return Boolean(user?.emailVerified);
    try {
      await reload(auth.currentUser);
      const verified = auth.currentUser.emailVerified;
      setFirebaseUser({ ...auth.currentUser } as FirebaseUser);
      if (user) {
        const updated: User = { ...user, emailVerified: verified };
        setUser(updated);
        storage.setCurrentUser(updated);
        if (verified) {
          const adminFlag = await resolveAdminStatus(auth.currentUser);
          setIsAdmin(adminFlag);
        }
      }
      return verified;
    } catch {
      return false;
    }
  };

  const logout = async () => {
    if (isFirebaseConfigured && auth) {
      try {
        await fbSignOut(auth);
      } catch {
        // ignore
      }
    }
    stopAllServices();
    storage.setCurrentUser(null);
    setUser(null);
    setFirebaseUser(null);
    setIsAdmin(false);
  };

  const updateProfile = (updatedData: Partial<User>) => {
    if (!user) return;
    const safeUpdate = { ...updatedData };
    delete safeUpdate.role;
    delete safeUpdate.isAdmin;
    delete safeUpdate.verificationStatus;
    delete safeUpdate.verifiedAt;
    delete safeUpdate.verifiedBy;

    const updated: User = { ...user, ...safeUpdate };
    storage.updateUser(updated);
    setUser(updated);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user ? user.role : null,
        isAdmin,
        emailVerified: Boolean(firebaseUser?.emailVerified ?? user?.emailVerified),
        firebaseUser,
        isAuthenticated: !!user,
        login,
        register,
        sendPasswordReset,
        resendVerificationEmail,
        refreshEmailVerification,
        signInWithGoogle,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  }
  return context;
};
