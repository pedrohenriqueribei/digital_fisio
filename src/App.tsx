import React, { useState, Suspense, lazy } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Navbar } from './components/Navbar';
import { AuthModal } from './components/AuthModal';
import { LandingHero } from './components/LandingHero';
import { PatientMatchingModal } from './components/PatientMatchingModal';
import { Appointment, isProfessionalRole, UserRole, User, ADMIN_BOOTSTRAP_EMAIL } from './types';
import { CheckCircle2, MailCheck, AlertCircle, RefreshCw, Wrench } from 'lucide-react';
import { adminService } from './services/adminService';
import { clinicalFormStorage } from './services/clinicalFormStorage';
import { ClinicalForm, FormDispatch } from './types/clinicalForm';
import { FormFillModal } from './components/clinicalForms/FormFillModal';
import { ContactUs } from './components/ContactUs';
import { BrandLogo } from './components/BrandLogo';
import { clinicUnitStorage } from './services/clinicUnitStorage';
import { ClinicUnit } from './types/clinicUnit';
import { PublicClinicModal } from './components/clinicUnit/PublicClinicModal';
import { ArticleModal } from './components/ArticleModal';
import { KNOWLEDGE_ARTICLES, KnowledgeArticle } from './data/knowledgeArticles';
import type { AuthRedirectContext } from './components/LoginPage';
import { storage } from './services/storage';

const PsychologistDashboard = lazy(() =>
  import('./components/PsychologistDashboard').then(m => ({ default: m.PsychologistDashboard }))
);
const PatientDashboard = lazy(() =>
  import('./components/PatientDashboard').then(m => ({ default: m.PatientDashboard }))
);
const VirtualRoom = lazy(() =>
  import('./components/VirtualRoom').then(m => ({ default: m.VirtualRoom }))
);
const UserProfileView = lazy(() =>
  import('./components/UserProfileView').then(m => ({ default: m.UserProfileView }))
);
const PublicProfessionalProfile = lazy(() =>
  import('./components/PublicProfessionalProfile').then(m => ({ default: m.PublicProfessionalProfile }))
);
const LoginPage = lazy(() =>
  import('./components/LoginPage').then(m => ({ default: m.LoginPage }))
);
const AdminConsole = lazy(() =>
  import('./components/AdminConsole').then(m => ({ default: m.AdminConsole }))
);

const PENDING_REDIRECT_STORAGE_KEY = 'digitalfisio_pending_redirect';

const PROF_TABS = new Set([
  'dashboard',
  'agenda',
  'matching',
  'patients',
  'patient-detail',
  'availability',
  'records',
  'forms',
  'journey',
  'profile',
  'clinic-unit',
  'public-profile',
  'contact',
]);

const PATIENT_TABS = new Set([
  'catalog',
  'appointments',
  'patient_forms',
  'patient_records',
  'mood_tracker',
  'profile',
  'public-profile',
  'contact',
]);

const PUBLIC_TABS = new Set(['home', 'catalog', 'contact', 'public-profile', 'login', 'admin']);

const extractProfessionalIdFromPath = (pathname: string): string | null => {
  const match = pathname.match(/^\/profissional\/([^/?#]+)/i);
  if (!match || !match[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
};

const extractPatientIdFromPath = (pathname: string): string | null => {
  const match = pathname.match(/^\/(?:meus-pacientes|pacientes)\/([^/?#]+)/i);
  if (!match || !match[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
};

const readAuthRedirectFromLocationOrStorage = (): AuthRedirectContext | null => {
  try {
    const params = new URLSearchParams(window.location.search);
    const redirectParam = params.get('redirect');
    if (redirectParam && redirectParam.startsWith('/')) {
      const profId = extractProfessionalIdFromPath(redirectParam) || undefined;
      const profUser = profId ? storage.getUserById(profId) : undefined;
      const actionParam = params.get('action');
      return {
        returnTo: redirectParam,
        action:
          actionParam === 'testimonial'
            ? 'testimonial'
            : actionParam === 'book'
            ? 'book'
            : undefined,
        professionalId: profId,
        professionalName: profUser?.name,
        professionalAvatar: profUser?.avatar,
        date: params.get('date') || undefined,
        time: params.get('time') || undefined,
      };
    }

    const raw = window.sessionStorage.getItem(PENDING_REDIRECT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AuthRedirectContext;
      if (parsed && typeof parsed.returnTo === 'string' && parsed.returnTo.startsWith('/')) {
        return parsed;
      }
    }
  } catch {
    // ignore storage/URL errors
  }
  return null;
};

const getDefaultDashboardTab = (isProf: boolean): string => (isProf ? 'agenda' : 'catalog');

const resolveTabForAuthState = (
  tab: string,
  currentUser: User | null
): string => {
  if (tab === 'admin') {
    return 'admin';
  }
  if (currentUser) {
    const prof = isProfessionalRole(currentUser.role);
    if (tab === 'home' || tab === 'login') {
      return getDefaultDashboardTab(prof);
    }
    if (prof && !PROF_TABS.has(tab)) {
      return 'agenda';
    }
    if (!prof && !PATIENT_TABS.has(tab)) {
      return 'catalog';
    }
    return tab;
  }

  if (!currentUser && tab === 'agenda') {
    return 'login';
  }

  return PUBLIC_TABS.has(tab) ? tab : 'home';
};

const resolveTabFromPathname = (
  pathname: string,
  currentUser: User | null
): string => {
  if (extractProfessionalIdFromPath(pathname)) {
    return resolveTabForAuthState('public-profile', currentUser);
  }
  if (extractPatientIdFromPath(pathname)) {
    return resolveTabForAuthState('patient-detail', currentUser);
  }

  const clean = pathname.replace(/\/+$/, '').toLowerCase() || '/';
  let mapped = 'home';

  switch (clean) {
    case '/':
    case '/home':
    case '/inicio':
      mapped = 'home';
      break;
    case '/login':
    case '/cadastro':
    case '/register':
      mapped = 'login';
      break;
    case '/admin':
    case '/admin-verificacao':
      mapped = 'admin';
      break;
    case '/painel':
    case '/dashboard':
      mapped = currentUser
        ? isProfessionalRole(currentUser.role)
          ? 'dashboard'
          : 'catalog'
        : 'home';
      break;
    case '/especialistas':
    case '/catalog':
    case '/catalogo':
      mapped = 'catalog';
      break;
    case '/agenda':
      mapped = 'agenda';
      break;
    case '/pacientes-sugeridos':
    case '/matching':
      mapped = 'matching';
      break;
    case '/meus-pacientes':
    case '/pacientes':
    case '/patients':
      mapped = 'patients';
      break;
    case '/disponibilidade':
    case '/availability':
      mapped = 'availability';
      break;
    case '/prontuarios':
    case '/records':
      mapped = 'records';
      break;
    case '/formularios':
    case '/forms':
      mapped = 'forms';
      break;
    case '/jornada':
    case '/journey':
      mapped = 'journey';
      break;
    case '/consultas':
    case '/appointments':
      mapped = 'appointments';
      break;
    case '/questionarios':
    case '/patient_forms':
      mapped = 'patient_forms';
      break;
    case '/orientacoes':
    case '/patient_records':
      mapped = 'patient_records';
      break;
    case '/diario-de-humor':
    case '/mood_tracker':
      mapped = 'mood_tracker';
      break;
    case '/perfil':
    case '/profile':
      mapped = 'profile';
      break;
    case '/unidade-clinica':
    case '/clinic-unit':
      mapped = 'clinic-unit';
      break;
    case '/contato':
    case '/contact':
    case '/fale-conosco':
      mapped = 'contact';
      break;
    default:
      mapped = 'home';
      break;
  }

  return resolveTabForAuthState(mapped, currentUser);
};

const getPathForTab = (
  tab: string,
  currentUser: User | null,
  publicProfileId?: string | null,
  patientDetailId?: string | null
): string => {
  if (tab === 'public-profile') {
    return publicProfileId
      ? `/profissional/${encodeURIComponent(publicProfileId)}`
      : '/especialistas';
  }
  if (tab === 'patient-detail') {
    return patientDetailId
      ? `/meus-pacientes/${encodeURIComponent(patientDetailId)}`
      : '/meus-pacientes';
  }
  if (tab === 'login') {
    return '/login';
  }
  if (tab === 'admin') {
    return '/admin';
  }

  if (currentUser) {
    const prof = isProfessionalRole(currentUser.role);
    if (!prof && tab === 'catalog') {
      return '/painel';
    }
  }

  switch (tab) {
    case 'home':
      return '/';
    case 'catalog':
      return '/especialistas';
    case 'dashboard':
      return '/dashboard';
    case 'agenda':
      return '/agenda';
    case 'matching':
      return '/pacientes-sugeridos';
    case 'patients':
      return '/meus-pacientes';
    case 'availability':
      return '/disponibilidade';
    case 'records':
      return '/prontuarios';
    case 'forms':
      return '/formularios';
    case 'journey':
      return '/jornada';
    case 'appointments':
      return '/consultas';
    case 'patient_forms':
      return '/questionarios';
    case 'patient_records':
      return '/orientacoes';
    case 'mood_tracker':
      return '/diario-de-humor';
    case 'profile':
      return '/perfil';
    case 'clinic-unit':
      return '/unidade-clinica';
    case 'contact':
      return '/contato';
    default:
      return currentUser ? '/painel' : '/';
  }
};

const MainApp: React.FC = () => {
  const { user, role, isAdmin, authLoading, emailVerified, resendVerificationEmail, refreshEmailVerification } = useAuth();
  const isProf = isProfessionalRole(role);
  const didRestoreRouteRef = React.useRef(false);
  const [verifyBannerMsg, setVerifyBannerMsg] = useState<string | null>(null);
  const [verifyBannerLoading, setVerifyBannerLoading] = useState(false);

  // Tab state: redirects to dashboard panel when logged in, or 'home' when logged out
  const [publicProfileId, setPublicProfileId] = useState<string | null>(() =>
    extractProfessionalIdFromPath(window.location.pathname)
  );
  const [selectedPatientDetailId, setSelectedPatientDetailId] = useState<string | null>(() =>
    extractPatientIdFromPath(window.location.pathname)
  );
  const [pendingAuthRedirect, setPendingAuthRedirect] = useState<AuthRedirectContext | null>(() =>
    readAuthRedirectFromLocationOrStorage()
  );
  const [autoOpenProfileBooking, setAutoOpenProfileBooking] = useState<boolean>(false);
  const [preselectedProfileSlot, setPreselectedProfileSlot] = useState<{
    date?: string;
    time?: string;
  } | null>(null);
  const [loginPageMode, setLoginPageMode] = useState<'login' | 'register'>(() => {
    const lower = window.location.pathname.toLowerCase();
    return lower.startsWith('/cadastro') || lower.startsWith('/register') ? 'register' : 'login';
  });
  const [loginPageRole, setLoginPageRole] = useState<UserRole>('patient');

  const [activeTab, setActiveTab] = useState<string>(() =>
    resolveTabFromPathname(window.location.pathname, user)
  );
  const [navNonce, setNavNonce] = useState<number>(0);
  const [selectedArticle, setSelectedArticle] = useState<KnowledgeArticle | null>(null);
  const [publicConfig, setPublicConfig] = useState(() => adminService.getPublicConfigSnapshot());

  React.useEffect(() => {
    return adminService.subscribePublicConfig(() => {
      setPublicConfig(adminService.getPublicConfigSnapshot());
    });
  }, []);

  // Direct share link form modal
  const [sharedFormToFill, setSharedFormToFill] = useState<{
    form: ClinicalForm;
    dispatch?: FormDispatch;
  } | null>(null);

  // Direct QR code / check-in modal
  const [publicClinicModal, setPublicClinicModal] = useState<{
    unit: ClinicUnit;
    mode: 'checkin' | 'profile';
  } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    const handleHash = async () => {
      const hash = window.location.hash;
      if (hash.startsWith('#form-')) {
        const token = hash.replace('#form-', '');
        const resolved = await clinicalFormStorage.fetchDispatchByTokenAsync(token);
        if (!cancelled && resolved?.form) {
          setSharedFormToFill({ form: resolved.form, dispatch: resolved.dispatch });
        }
      } else if (hash.startsWith('#checkin-')) {
        const unitId = hash.replace('#checkin-', '');
        const unit = await clinicUnitStorage.fetchClinicUnitByIdFromFirestore(unitId);
        if (!cancelled && unit) {
          setPublicClinicModal({ unit, mode: 'checkin' });
        }
      } else if (hash.startsWith('#clinica-')) {
        const unitId = hash.replace('#clinica-', '');
        const unit = await clinicUnitStorage.fetchClinicUnitByIdFromFirestore(unitId);
        if (!cancelled && unit) {
          setPublicClinicModal({ unit, mode: 'profile' });
        }
      }
    };
    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', handleHash);
    };
  }, []);

  // Modal Auth state
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [initialAuthRole, setInitialAuthRole] = useState<UserRole>('patient');
  const [initialAuthMode, setInitialAuthMode] = useState<'login' | 'register'>('login');
  const [patientMatchingModalOpen, setPatientMatchingModalOpen] = useState(false);

  // Active Virtual Room
  const [activeRoomAppointment, setActiveRoomAppointment] = useState<Appointment | null>(null);

  const savePendingRedirect = (ctx: AuthRedirectContext | null) => {
    setPendingAuthRedirect(ctx);
    try {
      if (ctx) {
        window.sessionStorage.setItem(PENDING_REDIRECT_STORAGE_KEY, JSON.stringify(ctx));
      } else {
        window.sessionStorage.removeItem(PENDING_REDIRECT_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const navigateToProfessionalProfile = (
    profId: string,
    options?: { autoOpenBooking?: boolean; date?: string; time?: string }
  ) => {
    const targetPath = `/profissional/${encodeURIComponent(profId)}`;
    setPublicProfileId(profId);
    setAutoOpenProfileBooking(Boolean(options?.autoOpenBooking));
    setPreselectedProfileSlot(
      options?.date || options?.time ? { date: options.date, time: options.time } : null
    );
    if (window.location.pathname !== targetPath || window.location.search) {
      window.history.pushState(
        { tab: 'public-profile', professionalId: profId },
        '',
        targetPath
      );
    }
    setActiveTab('public-profile');
    setNavNonce(n => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToPatientDetail = (patientId: string) => {
    const cleanId = patientId.trim();
    if (!cleanId) return;
    const targetPath = `/meus-pacientes/${encodeURIComponent(cleanId)}`;
    setSelectedPatientDetailId(cleanId);
    if (window.location.pathname !== targetPath || window.location.search) {
      window.history.pushState(
        { tab: 'patient-detail', patientId: cleanId },
        '',
        targetPath
      );
    }
    setActiveTab('patient-detail');
    setNavNonce(n => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToLogin = (
    redirectCtx?: AuthRedirectContext | null,
    mode: 'login' | 'register' = 'login',
    defaultRole: UserRole = 'patient'
  ) => {
    savePendingRedirect(redirectCtx || null);
    setLoginPageMode(mode);
    setLoginPageRole(defaultRole);
    const params = new URLSearchParams();
    if (redirectCtx?.returnTo) params.set('redirect', redirectCtx.returnTo);
    if (redirectCtx?.action) params.set('action', redirectCtx.action);
    if (redirectCtx?.date) params.set('date', redirectCtx.date);
    if (redirectCtx?.time) params.set('time', redirectCtx.time);
    const qs = params.toString();
    const targetUrl = qs ? `/login?${qs}` : '/login';
    window.history.pushState({ tab: 'login' }, '', targetUrl);
    setActiveTab('login');
    setNavNonce(n => n + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAuthSuccessReturn = (loggedUser: User) => {
    const activeRedirect = pendingAuthRedirect || readAuthRedirectFromLocationOrStorage();
    savePendingRedirect(null);

    if (activeRedirect?.returnTo) {
      const profId =
        activeRedirect.professionalId ||
        extractProfessionalIdFromPath(activeRedirect.returnTo);
      if (profId) {
        navigateToProfessionalProfile(profId, {
          autoOpenBooking: activeRedirect.action === 'book',
          date: activeRedirect.date,
          time: activeRedirect.time,
        });
        return;
      }

      const fallbackTab = resolveTabFromPathname(activeRedirect.returnTo, loggedUser);
      handleNavigateTab(fallbackTab, loggedUser);
      return;
    }

    if (
      loggedUser.isAdmin &&
      loggedUser.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()
    ) {
      handleNavigateTab('admin', loggedUser);
      return;
    }

    const targetIsProf = isProfessionalRole(loggedUser.role);
    handleNavigateTab(getDefaultDashboardTab(targetIsProf), loggedUser);
  };

  const handleOpenLogin = () => {
    setInitialAuthMode('login');
    setInitialAuthRole('patient');
    setAuthModalOpen(true);
  };

  const handleOpenRegister = (defaultRole: UserRole = 'patient') => {
    setInitialAuthMode('register');
    setInitialAuthRole(defaultRole);
    setAuthModalOpen(true);
  };

  // Enforce route guards & redirect logged-in users from '/' or '/login' cleanly
  React.useEffect(() => {
    if (authLoading) return;

    if (!didRestoreRouteRef.current) {
      didRestoreRouteRef.current = true;
      const requestedCleanPath = window.location.pathname.replace(/\/+$/, '').toLowerCase();
      const initialTab = resolveTabFromPathname(window.location.pathname, user);
      if (!user && requestedCleanPath === '/agenda') {
        savePendingRedirect({ returnTo: '/agenda' });
        setActiveTab('login');
        window.history.replaceState(
          { tab: 'login' },
          '',
          `/login?redirect=${encodeURIComponent('/agenda')}${window.location.hash}`
        );
        return;
      }
      if (initialTab !== activeTab) {
        setActiveTab(initialTab);
      }
      const initialPath = getPathForTab(initialTab, user, publicProfileId, selectedPatientDetailId);
      if (window.location.pathname !== initialPath) {
        const keepSearch = initialTab === 'login' ? window.location.search : '';
        window.history.replaceState(
          { tab: initialTab, professionalId: publicProfileId, patientId: selectedPatientDetailId },
          '',
          `${initialPath}${keepSearch}${window.location.hash}`
        );
      }
      return;
    }

    if (user && activeTab === 'login') {
      const pending = pendingAuthRedirect || readAuthRedirectFromLocationOrStorage();
      if (pending?.returnTo) {
        handleAuthSuccessReturn(user);
        return;
      }
    }

    const resolvedTab = resolveTabForAuthState(activeTab, user);
    if (resolvedTab !== activeTab) {
      setActiveTab(resolvedTab);
    }
    const targetPath = getPathForTab(resolvedTab, user, publicProfileId, selectedPatientDetailId);
    if (window.location.pathname !== targetPath) {
      const keepSearch = resolvedTab === 'login' ? window.location.search : '';
      window.history.replaceState(
        { tab: resolvedTab, professionalId: publicProfileId, patientId: selectedPatientDetailId },
        '',
        `${targetPath}${keepSearch}${window.location.hash}`
      );
    }
  }, [authLoading, user, activeTab, publicProfileId, selectedPatientDetailId, isAdmin]);

  // Sync browser Back/Forward navigation
  React.useEffect(() => {
    const handlePopState = () => {
      const nextProfId = extractProfessionalIdFromPath(window.location.pathname);
      const nextPatientId = extractPatientIdFromPath(window.location.pathname);
      setPublicProfileId(nextProfId);
      setSelectedPatientDetailId(nextPatientId);
      if (window.location.pathname.toLowerCase().startsWith('/login')) {
        setPendingAuthRedirect(readAuthRedirectFromLocationOrStorage());
      }
      const nextTab = resolveTabFromPathname(window.location.pathname, user);
      setActiveTab(nextTab);
      setNavNonce(n => n + 1);
      const targetPath = getPathForTab(nextTab, user, nextProfId, nextPatientId);
      if (window.location.pathname !== targetPath) {
        const keepSearch = nextTab === 'login' ? window.location.search : '';
        window.history.replaceState(
          { tab: nextTab, professionalId: nextProfId, patientId: nextPatientId },
          '',
          `${targetPath}${keepSearch}${window.location.hash}`
        );
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [user, isAdmin]);

  const handleNavigateTab = (tab: string, overrideUser?: User | null) => {
    if (tab === 'ethics') {
      const ethicsArticle =
        KNOWLEDGE_ARTICLES.find(a => a.id === 'art-etica-cfp-lgpd') || KNOWLEDGE_ARTICLES[1];
      setSelectedArticle(ethicsArticle);
      return;
    }
    const effectiveUser = overrideUser !== undefined ? overrideUser : user;
    if (!effectiveUser && tab === 'agenda') {
      navigateToLogin({ returnTo: '/agenda' }, 'login', 'physiotherapist');
      return;
    }
    const resolvedTab = resolveTabForAuthState(tab, effectiveUser);
    const targetPath = getPathForTab(resolvedTab, effectiveUser, publicProfileId, selectedPatientDetailId);
    if (window.location.pathname !== targetPath || window.location.search) {
      window.history.pushState(
        { tab: resolvedTab, professionalId: publicProfileId, patientId: selectedPatientDetailId },
        '',
        `${targetPath}${window.location.hash}`
      );
    }
    setActiveTab(resolvedTab);
    setNavNonce(n => n + 1);
  };

  const handleSelectProfessionalFromSearch = (professional: User) => {
    navigateToProfessionalProfile(professional.id);
  };

  const handleArticleAction = (targetTab: string) => {
    if (targetTab === 'records') {
      if (user && isProf) {
        handleNavigateTab('records');
      } else if (user) {
        handleNavigateTab('patient_records');
      } else {
        handleNavigateTab('catalog');
      }
      return;
    }
    if (targetTab === 'mood_tracker' || targetTab === 'patient_records') {
      if (user && !isProf) {
        handleNavigateTab(targetTab);
      } else if (!user) {
        handleOpenLogin();
      } else {
        handleNavigateTab('agenda');
      }
      return;
    }
    if (targetTab === 'catalog' && user && isProf) {
      handleNavigateTab('matching');
      return;
    }
    handleNavigateTab(targetTab);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 dark:bg-slate-950 text-slate-500 dark:text-slate-400">
        <BrandLogo size="md" animated={false} />
        <div className="flex items-center gap-2 text-xs font-medium">
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-teal-600" />
          <span>Restaurando sua sessão...</span>
        </div>
      </div>
    );
  }

  // If in an active video consultation
  if (activeRoomAppointment) {
    return (
      <Suspense fallback={<div className="min-h-screen flex items-center justify-center text-xs text-slate-500">Conectando à sala segura...</div>}>
        <VirtualRoom
          appointment={activeRoomAppointment}
          onLeave={() => setActiveRoomAppointment(null)}
        />
      </Suspense>
    );
  }

  if (activeTab === 'admin') {
    return (
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-xs text-slate-500">
            Carregando console administrativa...
          </div>
        }
      >
        <AdminConsole
          onBackToPlatform={() => handleNavigateTab(user ? getDefaultDashboardTab(isProf) : 'home')}
        />
      </Suspense>
    );
  }

  const platformSettings = publicConfig.settings;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors duration-200 overflow-x-clip">
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={handleNavigateTab}
        onOpenLogin={handleOpenLogin}
        onOpenRegister={handleOpenRegister}
        onSelectArticle={article => setSelectedArticle(article)}
        onSelectProfessional={handleSelectProfessionalFromSearch}
        onViewPublicProfile={
          user && isProf ? () => navigateToProfessionalProfile(user.id) : undefined
        }
      />

      {/* Main View Router */}
      <main className="flex-1">
        {platformSettings.maintenanceMode && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            <div className="max-w-7xl mx-auto flex items-center gap-2">
              <Wrench className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                <strong>Aviso de Manutenção:</strong>{' '}
                {platformSettings.maintenanceMessage ||
                  'Estamos realizando melhorias técnicas programadas na plataforma.'}
              </span>
            </div>
          </div>
        )}
        {user && !emailVerified && (
          <div className="bg-amber-50 dark:bg-amber-950/50 border-b border-amber-200 dark:border-amber-800 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  Verifique seu endereço de e-mail (<strong>{user.email}</strong>) para liberar agendamentos, prontuários e formulários clínicos.
                  {verifyBannerMsg && <span className="ml-2 font-semibold text-emerald-700 dark:text-emerald-300">{verifyBannerMsg}</span>}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={verifyBannerLoading}
                  onClick={async () => {
                    setVerifyBannerLoading(true);
                    const res = await resendVerificationEmail();
                    setVerifyBannerMsg(res.success ? 'E-mail reenviado!' : res.error || 'Erro ao reenviar.');
                    setVerifyBannerLoading(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold disabled:opacity-50"
                >
                  <MailCheck className="w-3.5 h-3.5" />
                  <span>Reenviar Verificação</span>
                </button>
                <button
                  type="button"
                  disabled={verifyBannerLoading}
                  onClick={async () => {
                    setVerifyBannerLoading(true);
                    const ok = await refreshEmailVerification();
                    setVerifyBannerMsg(ok ? 'E-mail verificado com sucesso!' : 'Ainda pendente. Clique no link enviado.');
                    setVerifyBannerLoading(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-semibold"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Já Verifiquei</span>
                </button>
              </div>
            </div>
          </div>
        )}

        <Suspense fallback={<div className="min-h-[45vh] flex items-center justify-center text-xs text-slate-500">Carregando módulo...</div>}>
          {activeTab === 'login' && !user ? (
            <LoginPage
              redirectContext={pendingAuthRedirect}
              initialMode={loginPageMode}
              initialRole={loginPageRole}
              onLoginSuccess={loggedUser => handleAuthSuccessReturn(loggedUser)}
              onPatientRegistered={() => setPatientMatchingModalOpen(true)}
              onCancel={() => {
                const returnTo = pendingAuthRedirect?.returnTo;
                savePendingRedirect(null);
                if (returnTo) {
                  const backProfId = extractProfessionalIdFromPath(returnTo);
                  if (backProfId) {
                    navigateToProfessionalProfile(backProfId);
                    return;
                  }
                }
                handleNavigateTab('home');
              }}
            />
          ) : activeTab === 'public-profile' && publicProfileId ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12">
              <PublicProfessionalProfile
                professionalId={publicProfileId}
                currentUser={user}
                autoOpenBooking={autoOpenProfileBooking}
                preselectedSlot={preselectedProfileSlot}
                onConsumeAutoOpenBooking={() => setAutoOpenProfileBooking(false)}
                onBackToCatalog={() => handleNavigateTab('catalog')}
                onRequireLogin={(action, slot) => {
                  const profObj = storage.getUserById(publicProfileId);
                  navigateToLogin(
                    {
                      returnTo: `/profissional/${encodeURIComponent(publicProfileId)}`,
                      action,
                      professionalId: publicProfileId,
                      professionalName: profObj?.name,
                      professionalAvatar: profObj?.avatar,
                      date: slot?.date,
                      time: slot?.time,
                    },
                    'login',
                    'patient'
                  );
                }}
                onEditOwnProfile={
                  user && user.id === publicProfileId
                    ? () => handleNavigateTab('profile')
                    : undefined
                }
                onBookingCompleted={() => {
                  if (user && !isProf) {
                    handleNavigateTab('appointments');
                  }
                }}
              />
            </div>
          ) : activeTab === 'contact' ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12">
              <ContactUs
                isStandalonePage={true}
                onNavigateHome={() => handleNavigateTab(user ? getDefaultDashboardTab(isProf) : 'home')}
              />
            </div>
          ) : (activeTab === 'profile' || activeTab === 'clinic-unit') && user ? (
            <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-12">
              <UserProfileView
                initialTab={activeTab === 'clinic-unit' ? 'clinicUnit' : undefined}
                onBack={() => handleNavigateTab(getDefaultDashboardTab(isProf))}
                onViewPublicProfile={profId => navigateToProfessionalProfile(profId)}
              />
            </div>
          ) : user ? (
            isProf ? (
              <PsychologistDashboard
                onJoinRoom={apt => setActiveRoomAppointment(apt)}
                onViewPublicProfile={() => navigateToProfessionalProfile(user.id)}
                onNavigateTab={tab => handleNavigateTab(tab)}
                selectedPatientDetailId={selectedPatientDetailId}
                onOpenPatientDetail={patientId => navigateToPatientDetail(patientId)}
                activeSubTab={activeTab === 'home' ? 'agenda' : activeTab}
                navNonce={navNonce}
              />
            ) : (
              <PatientDashboard
                onJoinRoom={apt => setActiveRoomAppointment(apt)}
                onOpenAuth={handleOpenLogin}
                onViewProfessionalProfile={prof => navigateToProfessionalProfile(prof.id)}
                activeSubTab={activeTab === 'home' ? 'catalog' : activeTab}
                navNonce={navNonce}
              />
            )
          ) : (
            <>
              {activeTab === 'catalog' ? (
                <PatientDashboard
                  onJoinRoom={apt => setActiveRoomAppointment(apt)}
                  onOpenAuth={handleOpenLogin}
                  onViewProfessionalProfile={prof => navigateToProfessionalProfile(prof.id)}
                  onRequireAuthForBooking={prof =>
                    navigateToLogin(
                      {
                        returnTo: `/profissional/${encodeURIComponent(prof.id)}`,
                        action: 'book',
                        professionalId: prof.id,
                        professionalName: prof.name,
                        professionalAvatar: prof.avatar,
                      },
                      'login',
                      'patient'
                    )
                  }
                  activeSubTab="catalog"
                  navNonce={navNonce}
                />
              ) : (
                <LandingHero
                  onFindPsychologist={() => handleNavigateTab('catalog')}
                  onRegisterPsychologist={() => handleOpenRegister('physiotherapist')}
                  onRegisterPatient={() => handleOpenRegister('patient')}
                  onOpenLogin={handleOpenLogin}
                />
              )}
            </>
          )}
        </Suspense>
      </main>

      {/* Footer */}
      <footer className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 mt-16 py-10 text-xs text-slate-500 dark:text-slate-400 transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-6 grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
          <div className="space-y-3 md:col-span-2">
            <BrandLogo
              size="md"
              subtitle={platformSettings.platformTagline || 'Fisioterapia, Reabilitação, Movimento & Nutrição'}
              animated={true}
            />
            <p className="max-w-md text-slate-500 dark:text-slate-400 leading-relaxed">
              Plataforma integrada de reabilitação física, terapias manuais, treinamento, fisiologia e nutrição que conecta especialistas e pacientes com segurança técnica e conformidade com os conselhos profissionais e a LGPD.
            </p>
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 font-semibold pt-1">
              <CheckCircle2 className="w-4 h-4" />
              <span>Ambiente seguro com criptografia e prontuário sigiloso</span>
            </div>
            {(platformSettings.institutionalCnpj || platformSettings.dpoEmail) && (
              <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                {platformSettings.institutionalCnpj ? `CNPJ ${platformSettings.institutionalCnpj}` : ''}
                {platformSettings.institutionalCnpj && platformSettings.dpoEmail ? ' · ' : ''}
                {platformSettings.dpoEmail ? `DPO: ${platformSettings.dpoEmail}` : ''}
              </p>
            )}
          </div>

          <div>
            <span className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block mb-2">
              Atendimento & Ética
            </span>
            <ul className="space-y-1.5 text-slate-500 dark:text-slate-400">
              <li>
                <button
                  onClick={() => handleNavigateTab('contact')}
                  className="hover:text-teal-700 dark:hover:text-teal-400 font-semibold text-slate-700 dark:text-slate-300 transition-colors text-left"
                >
                  Fale Conosco ({platformSettings.contactEmail || 'Suporte & Contato'})
                </button>
              </li>
              <li>Prontuário (Res. COFFITO nº 414/2012)</li>
              <li>Teleconsultoria & Conselhos (CREFITO/CREF/CRN/CRFa)</li>
              <li>Proteção de Dados & Sigilo (LGPD Art. 11)</li>
            </ul>
          </div>

          <div>
            <span className="font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider block mb-2">
              Urgência & Emergência
            </span>
            <p className="text-slate-500 dark:text-slate-400 mb-2 leading-relaxed">
              {platformSettings.emergencyNotice ||
                'Em caso de trauma grave, perda súbita de força ou emergência clínica:'}
            </p>
            <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-lg border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-medium flex items-center justify-between">
              <span>SAMU / CVV</span>
              <span className="font-bold">Ligue 192 / 188</span>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-6 pt-6 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p>
            © {new Date().getFullYear()} {platformSettings.platformName || 'Digital Fisio'}. Todos os direitos reservados.
          </p>
          <div className="flex items-center gap-4 text-slate-400 dark:text-slate-500">
            <button
              onClick={() => handleNavigateTab('contact')}
              className="hover:text-teal-700 dark:hover:text-teal-400 text-slate-600 dark:text-slate-300 transition-colors"
            >
              Fale Conosco
            </button>
            <span>·</span>
            <span>Privacidade (v{platformSettings.privacyVersion || '2026.1'})</span>
            <span>·</span>
            <span>Termos de Uso (v{platformSettings.termsVersion || '2026.1'})</span>
            <span>·</span>
            <span>Ética & LGPD</span>
          </div>
        </div>
      </footer>

      {/* Auth Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        initialRole={initialAuthRole}
        initialMode={initialAuthMode}
        onPatientRegistered={() => {
          setPatientMatchingModalOpen(true);
        }}
        onAuthSuccess={(loggedUser) => {
          const effectiveUser = loggedUser ?? user;
          if (pendingAuthRedirect?.returnTo && effectiveUser) {
            handleAuthSuccessReturn(effectiveUser);
            return;
          }
          if (activeTab === 'public-profile' && publicProfileId) {
            return;
          }
          if (
            effectiveUser &&
            effectiveUser.isAdmin &&
            effectiveUser.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()
          ) {
            handleNavigateTab('admin', effectiveUser);
            return;
          }
          const targetIsProf = effectiveUser
            ? isProfessionalRole(effectiveUser.role)
            : initialAuthRole !== 'patient';
          handleNavigateTab(getDefaultDashboardTab(targetIsProf), effectiveUser);
        }}
      />

      {/* Patient Intake Onboarding Modal after registration */}
      <PatientMatchingModal
        isOpen={patientMatchingModalOpen}
        isInitialOnboarding={true}
        onClose={() => setPatientMatchingModalOpen(false)}
      />

      {/* Direct Link Form Fill Modal */}
      {sharedFormToFill && (
        <FormFillModal
          isOpen={!!sharedFormToFill}
          onClose={() => {
            setSharedFormToFill(null);
            window.location.hash = '';
          }}
          form={sharedFormToFill.form}
          dispatch={sharedFormToFill.dispatch}
          patientId={user?.id || sharedFormToFill.dispatch?.patientId || 'anonimo'}
          patientName={user?.name || sharedFormToFill.dispatch?.patientName || 'Paciente'}
          patientEmail={user?.email || sharedFormToFill.dispatch?.patientEmail}
        />
      )}

      {/* Public Clinic QR Code Check-in / Profile Modal */}
      {publicClinicModal && (
        <PublicClinicModal
          isOpen={!!publicClinicModal}
          onClose={() => {
            setPublicClinicModal(null);
            window.location.hash = '';
          }}
          unit={publicClinicModal.unit}
          initialMode={publicClinicModal.mode}
        />
      )}

      {/* Article Reader Modal (from Global Search / Ethics) */}
      <ArticleModal
        article={selectedArticle}
        onClose={() => setSelectedArticle(null)}
        onNavigateAction={handleArticleAction}
      />
    </div>
  );
};


export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <MainApp />
      </AuthProvider>
    </ThemeProvider>
  );
}
