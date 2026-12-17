import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Building2,
  MessageSquare,
  Settings,
  RefreshCw,
  ArrowLeft,
  LogOut,
  Menu,
  X,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ADMIN_BOOTSTRAP_EMAIL, User } from '../types';
import {
  AdminModuleId,
  AdminOverviewResponse,
  PlatformSettings,
  SaasPlan,
} from '../types/admin';
import { ClinicUnit } from '../types/clinicUnit';
import { ContactInquiry } from '../types/contact';
import { adminService, DEFAULT_PLATFORM_SETTINGS } from '../services/adminService';
import { getApiAuthToken } from '../services/apiClient';
import { BrandLogo } from './BrandLogo';
import { ThemeToggle } from './ThemeToggle';
import { AdminAuthGate } from './admin/AdminAuthGate';
import { AdminOverviewSection } from './admin/AdminOverviewSection';
import { AdminUsersSection } from './admin/AdminUsersSection';
import { AdminPlansSection } from './admin/AdminPlansSection';
import { AdminUnitsSection } from './admin/AdminUnitsSection';
import { AdminSupportSection } from './admin/AdminSupportSection';
import { AdminSettingsSection } from './admin/AdminSettingsSection';

interface AdminConsoleProps {
  onBackToPlatform: () => void;
}

const MODULE_META: Record<
  AdminModuleId,
  { label: string; title: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }
> = {
  overview: {
    label: 'Visão Geral',
    title: 'Visão Geral da Plataforma',
    subtitle: 'Indicadores operacionais, receita SaaS e integridade do banco MySQL.',
    icon: LayoutDashboard,
  },
  users: {
    label: 'Usuários',
    title: 'Gestão de Usuários & Homologações',
    subtitle: 'Aprovação de credenciais profissionais, papéis, planos vinculados e moderação de contas.',
    icon: Users,
  },
  plans: {
    label: 'Planos de Contratação',
    title: 'Planos de Contratação SaaS',
    subtitle: 'Precificação mensal/anual, limites operacionais e recursos contratáveis.',
    icon: CreditCard,
  },
  units: {
    label: 'Unidades',
    title: 'Unidades Clínicas Parceiras',
    subtitle: 'Auditoria de CNPJ/CNES, responsável técnico e visibilidade pública.',
    icon: Building2,
  },
  support: {
    label: 'Suporte de Atendimento',
    title: 'Suporte & Canais do Fale Conosco',
    subtitle: 'Caixa de entrada de chamados e edição em tempo real dos canais oficiais de contato.',
    icon: MessageSquare,
  },
  settings: {
    label: 'Configurações Gerais',
    title: 'Configurações Gerais da Plataforma',
    subtitle: 'Identidade institucional, LGPD, regras de cadastro e modo de manutenção.',
    icon: Settings,
  },
};

export const AdminConsole: React.FC<AdminConsoleProps> = ({ onBackToPlatform }) => {
  const { user, isAdmin, logout } = useAuth();
  const hasMemoryToken = Boolean(getApiAuthToken());
  const isStrictAuthorized = Boolean(
    user &&
      isAdmin &&
      hasMemoryToken &&
      user.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()
  );

  const [activeModule, setActiveModule] = useState<AdminModuleId>('overview');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  const [overview, setOverview] = useState<AdminOverviewResponse | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [plans, setPlans] = useState<SaasPlan[]>([]);
  const [units, setUnits] = useState<ClinicUnit[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);

  const notify = useCallback((type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const loadAllAdminData = useCallback(async () => {
    if (!isStrictAuthorized) return;
    setLoading(true);
    try {
      const [ov, usr, pln, unt, inq, cfg] = await Promise.all([
        adminService.fetchOverview(),
        adminService.fetchUsers(),
        adminService.fetchPlans(),
        adminService.fetchUnits(),
        adminService.fetchInquiries(),
        adminService.fetchSettings(),
      ]);
      setOverview(ov);
      setUsers(usr);
      setPlans(pln);
      setUnits(unt);
      setInquiries(inq);
      setSettings(cfg);
    } catch (err) {
      notify(
        'error',
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar os dados administrativos do MySQL.'
      );
    } finally {
      setLoading(false);
    }
  }, [isStrictAuthorized, notify]);

  useEffect(() => {
    if (isStrictAuthorized) {
      loadAllAdminData();
    }
  }, [isStrictAuthorized, loadAllAdminData]);

  const badgeCounts = useMemo(() => {
    const pendingVerifications = users.filter(u => u.verificationStatus === 'pending').length;
    const pendingInquiries = inquiries.filter(i => i.status === 'pending').length;
    return {
      users: pendingVerifications,
      support: pendingInquiries,
    };
  }, [users, inquiries]);

  if (!isStrictAuthorized) {
    return <AdminAuthGate onBackToPlatform={onBackToPlatform} />;
  }

  const currentMeta = MODULE_META[activeModule];
  const moduleIds: AdminModuleId[] = [
    'overview',
    'users',
    'plans',
    'units',
    'support',
    'settings',
  ];

  const handleSelectModule = (mod: AdminModuleId) => {
    setActiveModule(mod);
    setMobileDrawerOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full justify-between">
      <div className="space-y-6">
        <div className="px-4 pt-5 pb-4 border-b border-slate-200 dark:border-slate-800">
          <BrandLogo size="sm" subtitle="Console Administrativa" animated={false} />
        </div>

        <nav className="px-3 space-y-1" aria-label="Módulos administrativos">
          {moduleIds.map(id => {
            const meta = MODULE_META[id];
            const Icon = meta.icon;
            const active = activeModule === id;
            const count =
              id === 'users'
                ? badgeCounts.users
                : id === 'support'
                ? badgeCounts.support
                : 0;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectModule(id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400'
                    }`}
                  />
                  <span className="truncate">{meta.label}</span>
                </span>
                {count > 0 && (
                  <span className="font-mono tabular-nums text-[11px] font-bold text-amber-700 dark:text-amber-400 shrink-0">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
        <div className="px-2 py-1.5 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-700 dark:text-teal-400">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Administrador Master</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate font-mono">
            {user?.email}
          </p>
        </div>

        <div className="flex items-center justify-between px-2">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            Tema
          </span>
          <ThemeToggle />
        </div>

        <div className="space-y-1">
          <button
            type="button"
            onClick={onBackToPlatform}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar à Plataforma</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await logout();
            }}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Encerrar Sessão</span>
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Fixed Sidebar (256px) */}
      <aside className="hidden lg:block w-64 fixed inset-y-0 left-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 z-30">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(false)}
              className="absolute top-3.5 right-3 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              aria-label="Fechar menu"
            >
              <X className="w-4 h-4" />
            </button>
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Breadcrumb Bar */}
        <header className="sticky top-0 z-20 h-16 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
              aria-label="Abrir navegação administrativa"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <span>{settings.platformName || 'Digital Fisio'}</span>
                <span>/</span>
                <span className="font-mono">/admin</span>
                <span>/</span>
                <span className="text-slate-800 dark:text-slate-200 font-semibold truncate">
                  {currentMeta.label}
                </span>
              </div>
              <h1 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                {currentMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadAllAdminData}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Atualizar Dados</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">{currentMeta.subtitle}</p>

          {feedback && (
            <div
              role="status"
              className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.message}</span>
            </div>
          )}

          {activeModule === 'overview' && (
            <AdminOverviewSection
              overview={overview}
              loading={loading}
              onNavigateModule={setActiveModule}
            />
          )}

          {activeModule === 'users' && (
            <AdminUsersSection
              users={users}
              plans={plans}
              onUsersUpdated={setUsers}
              onNotify={notify}
            />
          )}

          {activeModule === 'plans' && (
            <AdminPlansSection
              plans={plans}
              onPlansUpdated={setPlans}
              onNotify={notify}
            />
          )}

          {activeModule === 'units' && (
            <AdminUnitsSection
              units={units}
              onUnitsUpdated={setUnits}
              onNotify={notify}
            />
          )}

          {activeModule === 'support' && (
            <AdminSupportSection
              inquiries={inquiries}
              settings={settings}
              onInquiriesUpdated={setInquiries}
              onSettingsSaved={setSettings}
              onNotify={notify}
            />
          )}

          {activeModule === 'settings' && (
            <AdminSettingsSection
              settings={settings}
              onSettingsSaved={setSettings}
              onNotify={notify}
            />
          )}
        </main>
      </div>
    </div>
  );
};
