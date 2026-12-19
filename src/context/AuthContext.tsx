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
import { recordTemplateStorage } from '../services/recordTemplateStorage';
import { moodTrackerStorage } from '../services/moodTrackerStorage';
import { apiRequest, setApiAuthToken } from '../services/apiClient';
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
  authLoading: boolean;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  register: (data: RegisterInput) => Promise<{ success: boolean; error?: string; user?: User }>;
  sendPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  resendVerificationEmail: () => Promise<{ success: boolean; error?: string }>;
  refreshEmailVerification: () => Promise<boolean>;
  signInWithGoogle: (preferredRole?: UserRole) => Promise<{ success: boolean; error?: string; user?: User }>;
  logout: () => Promise<void>;
  updateProfile: (updatedData: Partial<User>) => Promise<User | void>;
  establishAdminSession: (adminUser: User, token: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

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
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    const current = storage.getCurrentUser();
    return Boolean(
      current?.isAdmin &&
        current.email?.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()
    );
  });
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const pendingGoogleRoleRef = React.useRef<UserRole | null>(null);

  const syncAllServicesForUser = (resolvedUser: User, adminFlag: boolean) => {
    storage.startAuthSync(resolvedUser.id, resolvedUser.role, adminFlag);
    clinicalFormStorage.startAuthSync(resolvedUser.id, resolvedUser.role, adminFlag);
    psychologicalRecordStorage.startAuthSync(resolvedUser.id, resolvedUser.role, adminFlag);
    recordTemplateStorage.startAuthSync(
      resolvedUser.id,
      resolvedUser.role,
      resolvedUser.clinicUnitId || resolvedUser.id,
      adminFlag
    );
    moodTrackerStorage.startAuthSync(resolvedUser.id);
  };

  const stopAllServices = () => {
    storage.stopAuthSync();
    clinicalFormStorage.stopAuthSync();
    psychologicalRecordStorage.stopAuthSync();
    recordTemplateStorage.stopAuthSync();
    moodTrackerStorage.stopAuthSync();
  };

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      let active = true;

      apiRequest<{ user: User }>('/api/auth/me')
        .then(res => {
          if (!active || !res?.user) return;
          const adminFlag =
            Boolean(res.user.isAdmin) &&
            res.user.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
          const normalizedUser = { ...res.user, isAdmin: adminFlag };
          setIsAdmin(adminFlag);
          storage.setCurrentUser(normalizedUser);
          setUser(normalizedUser);
          syncAllServicesForUser(normalizedUser, adminFlag);
        })
        .catch(() => {
          // No active session cookie or expired session — stay logged out quietly
        })
        .finally(() => {
          if (active) setAuthLoading(false);
        });

      const unsubscribeMysqlStorage = storage.subscribe(() => {
        const activeUser = storage.getCurrentUser();
        if (!activeUser) return;
        const latest = storage.getUsers().find(u => u.id === activeUser.id);
        if (latest) {
          setUser(prev => {
            if (!prev || prev.id !== latest.id) return prev;
            storage.setCurrentUser(latest);
            return latest;
          });
        }
      });

      return () => {
        active = false;
        unsubscribeMysqlStorage();
      };
    }

    const unsubscribe = onAuthStateChanged(auth, async fbUser => {
      setFirebaseUser(fbUser);
      if (!fbUser) {
        setIsAdmin(false);
        stopAllServices();
        storage.setCurrentUser(null);
        setUser(null);
        setAuthLoading(false);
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
      setAuthLoading(false);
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
          'O login com Google exige configuração OAuth Firebase. Utilize e-mail e senha conectados ao banco MySQL.',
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
      try {
        const res = await apiRequest<{ user: User; token: string }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
        });
        setApiAuthToken(res.token);
        const adminFlag =
          Boolean(res.user.isAdmin) &&
          res.user.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
        const normalizedUser = { ...res.user, isAdmin: adminFlag };
        setIsAdmin(adminFlag);
        storage.setCurrentUser(normalizedUser);
        setUser(normalizedUser);
        syncAllServicesForUser(normalizedUser, adminFlag);
        return { success: true, user: normalizedUser };
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'E-mail ou senha incorretos.',
        };
      }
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
      try {
        const res = await apiRequest<{ user: User; token: string }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            ...rest,
            email: normalizedEmail,
            password,
            role: desiredRole,
            professionalType: mappedProfType,
          }),
        });
        setApiAuthToken(res.token);
        const adminFlag =
          Boolean(res.user.isAdmin) &&
          res.user.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
        const normalizedUser = { ...res.user, isAdmin: adminFlag };
        setIsAdmin(adminFlag);
        storage.setCurrentUser(normalizedUser);
        setUser(normalizedUser);
        syncAllServicesForUser(normalizedUser, adminFlag);
        return { success: true, user: normalizedUser };
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Erro ao realizar cadastro no MySQL.',
        };
      }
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
        error: 'Recuperação por e-mail requer serviço SMTP configurado.',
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
    } else {
      try {
        await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
      } catch {
        // ignore network errors during logout
      }
    }
    setApiAuthToken(null);
    stopAllServices();
    storage.setCurrentUser(null);
    setUser(null);
    setFirebaseUser(null);
    setIsAdmin(false);
  };

  const updateProfile = async (updatedData: Partial<User>): Promise<User | void> => {
    if (!user) return;
    const previousUser = user;
    const safeUpdate = { ...updatedData };
    delete safeUpdate.role;
    delete safeUpdate.isAdmin;
    delete safeUpdate.verificationStatus;
    delete safeUpdate.verifiedAt;
    delete safeUpdate.verifiedBy;

    const updated: User = { ...user, ...safeUpdate };
    setUser(updated);
    try {
      const persisted = await storage.updateUser(updated);
      setUser(persisted);
      return persisted;
    } catch (err) {
      setUser(previousUser);
      throw err;
    }
  };

  const establishAdminSession = (adminUser: User, token: string) => {
    const strictFlag =
      Boolean(adminUser.isAdmin) &&
      adminUser.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
    const normalized = { ...adminUser, isAdmin: strictFlag };
    setApiAuthToken(token);
    setIsAdmin(strictFlag);
    storage.setCurrentUser(normalized);
    setUser(normalized);
    syncAllServicesForUser(normalized, strictFlag);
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
        authLoading,
        login,
        register,
        sendPasswordReset,
        resendVerificationEmail,
        refreshEmailVerification,
        signInWithGoogle,
        logout,
        updateProfile,
        establishAdminSession,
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
