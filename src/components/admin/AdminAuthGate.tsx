import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  Loader2,
  KeyRound,
  LogOut,
} from 'lucide-react';
import { ADMIN_BOOTSTRAP_EMAIL } from '../../types';
import { adminService } from '../../services/adminService';
import { useAuth } from '../../context/AuthContext';
import { AdminAuthStatus } from '../../types/admin';
import { BrandLogo } from '../BrandLogo';

interface AdminAuthGateProps {
  onBackToPlatform: () => void;
}

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({ onBackToPlatform }) => {
  const { user, login, logout, establishAdminSession } = useAuth();
  const [statusLoading, setStatusLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState<AdminAuthStatus>({
    adminEmail: ADMIN_BOOTSTRAP_EMAIL,
    needsBootstrap: false,
    envPasswordConfigured: false,
  });

  const [email, setEmail] = useState(ADMIN_BOOTSTRAP_EMAIL);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    adminService
      .getAuthStatus()
      .then(st => {
        if (active) setAuthStatus(st);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const isNonAdminLoggedIn =
    Boolean(user) &&
    user!.email.trim().toLowerCase() !== ADMIN_BOOTSTRAP_EMAIL.toLowerCase();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedEmail !== ADMIN_BOOTSTRAP_EMAIL.toLowerCase()) {
      setError(`Acesso permitido exclusivamente para ${ADMIN_BOOTSTRAP_EMAIL}.`);
      return;
    }

    if (!password) {
      setError('Informe a senha de acesso administrativo.');
      return;
    }

    setSubmitting(true);
    try {
      if (authStatus.needsBootstrap) {
        if (password.length < 8) {
          setError('A senha inicial deve ter pelo menos 8 caracteres.');
          setSubmitting(false);
          return;
        }
        if (password !== confirmPassword) {
          setError('As senhas digitadas não coincidem.');
          setSubmitting(false);
          return;
        }
        const res = await adminService.bootstrapAdmin(normalizedEmail, password);
        establishAdminSession(res.user, res.token);
        return;
      }

      const result = await login(normalizedEmail, password);
      if (!result.success) {
        setError(result.error || 'Credenciais inválidas.');
        return;
      }
      if (!result.user?.isAdmin) {
        setError('Esta conta não possui autorização administrativa ativa.');
        return;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao autenticar na administração.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <BrandLogo size="md" animated={false} />
          <button
            type="button"
            onClick={onBackToPlatform}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar à plataforma</span>
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-teal-700 dark:text-teal-400">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Console Administrativa · Acesso Restrito</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {authStatus.needsBootstrap
                ? 'Ativar Conta Administradora'
                : 'Autenticação Administrativa'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
              {authStatus.needsBootstrap
                ? `Configure a senha inicial exclusiva de ${ADMIN_BOOTSTRAP_EMAIL} para liberar o gerenciamento da plataforma.`
                : `Acesso exclusivo concedido ao login oficial ${ADMIN_BOOTSTRAP_EMAIL}.`}
            </p>
          </div>

          {isNonAdminLoggedIn && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>
                  Você está conectado como <strong>{user?.email}</strong>. Essa conta não tem acesso à rota{' '}
                  <span className="font-mono">/admin</span>.
                </span>
              </div>
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300 hover:underline cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Encerrar sessão atual</span>
              </button>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {statusLoading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Verificando credenciais no servidor...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-email"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  E-mail Administrador Autorizado
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    autoComplete="username"
                    required
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-teal-600 dark:focus:border-teal-500"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  {authStatus.needsBootstrap ? 'Definir Senha Administrativa' : 'Senha'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="admin-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete={authStatus.needsBootstrap ? 'new-password' : 'current-password'}
                    placeholder="••••••••••"
                    required
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:border-teal-600 dark:focus:border-teal-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(v => !v)}
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {authStatus.needsBootstrap && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="admin-confirm-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    Confirmar Senha Administrativa
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="admin-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      autoComplete="new-password"
                      placeholder="Repita a senha"
                      required
                      className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:border-teal-600 dark:focus:border-teal-500"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {authStatus.needsBootstrap ? 'Ativar e Acessar Painel' : 'Entrar no Painel Administrativo'}
                </span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
