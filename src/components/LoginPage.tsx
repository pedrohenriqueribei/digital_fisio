import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  User,
  UserRole,
  ProfessionalType,
  PROFESSIONAL_TYPES_ORDER,
  PROFESSIONAL_TYPES_CONFIG,
  MAIN_APPROACH_OPTIONS,
  CLINICAL_EXPERIENCE_TAGS,
  SUGGESTED_FORMATIONS_BY_TYPE,
  SUGGESTED_SPECIALIZATIONS_BY_TYPE,
  resolveProfessionalType,
  resolveCareCategory,
} from '../types';
import { maskPhone } from '../utils/maskUtils';
import { formatDateBR } from '../utils/dateUtils';
import { BrandLogo } from './BrandLogo';
import {
  ArrowLeft,
  Lock,
  Mail,
  User as UserIcon,
  Phone,
  AlertCircle,
  Calendar,
  Clock,
  ShieldCheck,
  FileCheck,
  Building2,
  DollarSign,
  Home,
} from 'lucide-react';

export interface AuthRedirectContext {
  returnTo: string;
  action?: 'book' | 'testimonial';
  professionalId?: string;
  professionalName?: string;
  professionalAvatar?: string;
  date?: string;
  time?: string;
}

interface LoginPageProps {
  redirectContext?: AuthRedirectContext | null;
  initialMode?: 'login' | 'register';
  initialRole?: UserRole;
  onLoginSuccess: (loggedUser: User) => void;
  onCancel: () => void;
  onPatientRegistered?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  redirectContext,
  initialMode = 'login',
  initialRole = 'patient',
  onLoginSuccess,
  onCancel,
  onPatientRegistered,
}) => {
  const { login, register, signInWithGoogle, sendPasswordReset } = useAuth();
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>(initialMode);
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');
  const [accountCategory, setAccountCategory] = useState<'patient' | 'professional'>(
    initialRole === 'patient' ? 'patient' : 'professional'
  );
  const [selectedProfessionalType, setSelectedProfessionalType] = useState<ProfessionalType>(
    initialRole === 'patient' ? 'physiotherapist' : resolveProfessionalType(initialRole)
  );

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [ministryOrChurch, setMinistryOrChurch] = useState('');
  const [approach, setApproach] = useState(
    PROFESSIONAL_TYPES_CONFIG.physiotherapist.defaultApproaches[0]
  );
  const [hourlyRate, setHourlyRate] = useState<string>('180,00');
  const [offersHomeCare, setOffersHomeCare] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const currentProfConfig = PROFESSIONAL_TYPES_CONFIG[selectedProfessionalType];

  const availableApproaches = React.useMemo(() => {
    return Array.from(new Set([...currentProfConfig.defaultApproaches, ...MAIN_APPROACH_OPTIONS]));
  }, [currentProfConfig]);

  React.useEffect(() => {
    setApproach(currentProfConfig.defaultApproaches[0] || MAIN_APPROACH_OPTIONS[0]);
    setHourlyRate(currentProfConfig.defaultRate.toFixed(2).replace('.', ','));
  }, [selectedProfessionalType, currentProfConfig]);

  const handleGoogleAuth = async () => {
    setErrorMessage('');
    setLoading(true);
    const resolvedRole: UserRole =
      accountCategory === 'patient' ? 'patient' : selectedProfessionalType;
    const res = await signInWithGoogle(resolvedRole);
    setLoading(false);
    if (res.success && res.user) {
      onLoginSuccess(res.user);
    } else {
      setErrorMessage(res.error || 'Não foi possível concluir a autenticação com Google.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setResetSuccessMsg('');
    setLoading(true);

    if (mode === 'reset') {
      const res = await sendPasswordReset(email);
      setLoading(false);
      if (res.success) {
        setResetSuccessMsg('Se houver uma conta associada a este e-mail, enviamos o link de redefinição de senha.');
      } else {
        setErrorMessage(res.error || 'Não foi possível enviar o e-mail de redefinição.');
      }
      return;
    }

    if (mode === 'login') {
      const res = await login(email, password);
      setLoading(false);
      if (res.success && res.user) {
        onLoginSuccess(res.user);
      } else {
        setErrorMessage(res.error || 'E-mail ou senha inválidos.');
      }
      return;
    }

    if (!name.trim()) {
      setErrorMessage('Por favor, informe seu nome completo.');
      setLoading(false);
      return;
    }

    if (password.length < 6) {
      setErrorMessage('A senha deve ter no mínimo 6 caracteres.');
      setLoading(false);
      return;
    }

    if (accountCategory === 'patient') {
      const res = await register({
        name: name.trim(),
        email: email.trim(),
        password,
        role: 'patient',
        phone: phone.trim(),
      });
      setLoading(false);
      if (res.success && res.user) {
        onPatientRegistered?.();
        onLoginSuccess(res.user);
      } else {
        setErrorMessage(res.error || 'Erro ao concluir cadastro.');
      }
      return;
    }

    if (currentProfConfig.requiresCredential && !registrationNumber.trim()) {
      setErrorMessage(
        `Informe seu ${currentProfConfig.credentialLabel} para atuação como ${currentProfConfig.label}.`
      );
      setLoading(false);
      return;
    }

    const parsedRate = Number(hourlyRate.replace(',', '.'));
    const finalHourlyRate =
      Number.isFinite(parsedRate) && parsedRate >= 0
        ? Math.round(parsedRate * 100) / 100
        : currentProfConfig.defaultRate;

    const careCategory = resolveCareCategory(selectedProfessionalType);
    const cleanedReg = registrationNumber.trim() || undefined;

    const res = await register({
      name: name.trim(),
      email: email.trim(),
      password,
      role: selectedProfessionalType,
      professionalType: selectedProfessionalType,
      careCategory,
      phone: phone.trim(),
      crp: cleanedReg,
      registrationNumber: cleanedReg,
      ministryOrChurch: ministryOrChurch.trim() || undefined,
      approaches: [approach],
      clinicalTags: [CLINICAL_EXPERIENCE_TAGS[0], CLINICAL_EXPERIENCE_TAGS[1]],
      formations: [SUGGESTED_FORMATIONS_BY_TYPE[selectedProfessionalType]?.[0] || 'Graduação'],
      specializations: [
        SUGGESTED_SPECIALIZATIONS_BY_TYPE[selectedProfessionalType]?.[0] || 'Atendimento Clínico',
      ],
      isAcceptingNewPatients: true,
      offersHomeCare,
      hourlyRate: finalHourlyRate,
      sessionDuration: currentProfConfig.defaultDuration,
      defaultMeetingType: 'native',
    });

    setLoading(false);
    if (res.success && res.user) {
      onLoginSuccess(res.user);
    } else {
      setErrorMessage(res.error || 'Erro ao realizar cadastro.');
    }
  };

  return (
    <div className="max-w-xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div className="mb-5">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>
            {redirectContext?.professionalName
              ? `Voltar para o perfil de ${redirectContext.professionalName}`
              : 'Voltar para a página anterior'}
          </span>
        </button>
      </div>

      {/* Contextual Return Banner */}
      {redirectContext && (
        <div className="mb-5 p-4 rounded-2xl bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800/80 flex items-start gap-3.5">
          {redirectContext.professionalAvatar ? (
            <img
              src={redirectContext.professionalAvatar}
              alt={redirectContext.professionalName || 'Profissional'}
              referrerPolicy="no-referrer"
              className="w-14 h-16 rounded-xl object-cover object-top border border-teal-200 dark:border-teal-800 shrink-0 shadow-2xs"
            />
          ) : (
            <div className="w-14 h-16 rounded-xl bg-teal-700 text-white font-['Outfit',sans-serif] font-bold text-lg flex items-center justify-center shrink-0">
              {redirectContext.professionalName?.charAt(0) || 'P'}
            </div>
          )}
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-bold text-teal-950 dark:text-teal-100">
              {redirectContext.action === 'testimonial'
                ? `Acesse sua conta para enviar um depoimento para ${redirectContext.professionalName || 'este especialista'}`
                : `Acesse sua conta para concluir seu agendamento com ${redirectContext.professionalName || 'este especialista'}`}
            </p>
            <p className="text-[11px] text-teal-800 dark:text-teal-300 leading-relaxed">
              Após fazer login ou criar sua conta, você será redirecionado automaticamente de volta para o perfil anterior.
            </p>
            {redirectContext.date && (
              <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] font-semibold text-teal-900 dark:text-teal-200 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                  {formatDateBR(redirectContext.date)}
                </span>
                {redirectContext.time && (
                  <span className="inline-flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                    {redirectContext.time}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 shadow-lg overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" showText={false} animated={false} />
            <div>
              <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                {mode === 'login' ? 'Entrar na Digital Fisio' : 'Criar Nova Conta'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {mode === 'login'
                  ? 'Autenticação segura para gerenciar consultas, evolução e movimento'
                  : 'Preencha seus dados para acessar imediatamente'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setErrorMessage('');
                setResetSuccessMsg('');
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                mode === 'login' || mode === 'reset'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Já tenho conta
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setErrorMessage('');
                setResetSuccessMsg('');
              }}
              className={`py-2 rounded-lg transition-all cursor-pointer ${
                mode === 'register'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Criar conta rápida
            </button>
          </div>

          {mode !== 'reset' && (
            <>
              <button
                type="button"
                disabled={loading}
                onClick={handleGoogleAuth}
                className="w-full flex items-center justify-center gap-3 py-2.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-xl shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>
                  {mode === 'login' ? 'Continuar com o Google' : 'Cadastrar com o Google'}
                </span>
              </button>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200 dark:border-slate-800" />
                </div>
                <div className="relative flex justify-center text-[11px] uppercase tracking-wider text-slate-400">
                  <span className="bg-white dark:bg-slate-900 px-2.5">
                    {mode === 'login' ? 'ou entre com e-mail e senha' : 'ou preencha seus dados'}
                  </span>
                </div>
              </div>
            </>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {errorMessage && (
              <div className="flex items-start gap-2 p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-xl">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}

            {resetSuccessMsg && (
              <div className="flex items-start gap-2 p-3 text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-xl">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{resetSuccessMsg}</span>
              </div>
            )}

            {mode === 'register' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setAccountCategory('patient')}
                    className={`py-2.5 px-3 text-xs rounded-xl border text-left transition-all cursor-pointer ${
                      accountCategory === 'patient'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-950 dark:text-teal-100 ring-1 ring-teal-600 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span className="block font-bold">Sou Paciente</span>
                    <span className="text-[10px] opacity-80">Agendar reabilitação ou treino</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccountCategory('professional')}
                    className={`py-2.5 px-3 text-xs rounded-xl border text-left transition-all cursor-pointer ${
                      accountCategory === 'professional'
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-950 dark:text-teal-100 ring-1 ring-teal-600 font-semibold'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span className="block font-bold">Sou Profissional</span>
                    <span className="text-[10px] opacity-80">13 especialidades disponíveis</span>
                  </button>
                </div>

                {accountCategory === 'professional' && (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                      <span>Selecione sua especialidade:</span>
                      <span className="text-teal-700 dark:text-teal-400">{currentProfConfig.label}</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto pr-1">
                      {PROFESSIONAL_TYPES_ORDER.map(typeKey => {
                        const cfg = PROFESSIONAL_TYPES_CONFIG[typeKey];
                        const active = selectedProfessionalType === typeKey;
                        return (
                          <button
                            key={typeKey}
                            type="button"
                            onClick={() => setSelectedProfessionalType(typeKey)}
                            className={`p-2 rounded-xl border text-left transition-all cursor-pointer ${
                              active
                                ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-100 ring-1 ring-teal-600'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                            }`}
                          >
                            <span className="block text-xs font-bold leading-tight">{cfg.label}</span>
                            <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                              {cfg.shortDesc}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome Completo
                  </label>
                  <div className="relative">
                    <UserIcon className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={e => setName(e.target.value)}
                      placeholder="Seu nome completo"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                E-mail
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="seu.email@exemplo.com"
                  className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            {mode !== 'reset' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Senha
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setErrorMessage('');
                        setResetSuccessMsg('');
                      }}
                      className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      Esqueci minha senha
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    minLength={mode === 'register' ? 6 : undefined}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            )}

            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Telefone / WhatsApp
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={phone}
                      onChange={e => setPhone(maskPhone(e.target.value))}
                      placeholder="(11) 98765-4321"
                      maxLength={15}
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-600 font-mono"
                    />
                  </div>
                </div>

                {accountCategory === 'professional' && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {currentProfConfig.credentialLabel}{' '}
                        {currentProfConfig.requiresCredential ? (
                          <span className="text-red-500">*</span>
                        ) : (
                          <span className="text-slate-400 font-normal">(Opcional)</span>
                        )}
                      </label>
                      <div className="relative">
                        <FileCheck className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          required={currentProfConfig.requiresCredential}
                          value={registrationNumber}
                          onChange={e => setRegistrationNumber(e.target.value)}
                          placeholder={currentProfConfig.credentialPlaceholder}
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Clínica, Estúdio ou Consultório (Opcional)
                      </label>
                      <div className="relative">
                        <Building2 className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                        <input
                          type="text"
                          value={ministryOrChurch}
                          onChange={e => setMinistryOrChurch(e.target.value)}
                          placeholder="Ex: Instituto Movimento & Coluna"
                          className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Especialidade / Método Principal
                        </label>
                        <select
                          value={approach}
                          onChange={e => setApproach(e.target.value)}
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                        >
                          {availableApproaches.map(ap => (
                            <option key={ap} value={ap}>
                              {ap}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Valor da Sessão (R$)
                        </label>
                        <div className="relative">
                          <DollarSign className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                          <input
                            type="text"
                            inputMode="decimal"
                            value={hourlyRate}
                            onChange={e => setHourlyRate(e.target.value)}
                            className="w-full pl-8 pr-3 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white tabular-nums"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Opção Home Care */}
                    <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer">
                      <input
                        type="checkbox"
                        checked={offersHomeCare}
                        onChange={e => setOffersHomeCare(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600 cursor-pointer shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                          <Home className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                          <span>Home Care</span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug mt-0.5">
                          Ative esta opção se você realiza atendimentos na casa do paciente.
                        </p>
                      </div>
                    </label>
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 text-sm font-bold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 rounded-xl shadow-sm transition-colors cursor-pointer"
            >
              {loading
                ? 'Processando...'
                : mode === 'reset'
                ? 'Enviar Link de Redefinição'
                : mode === 'login'
                ? redirectContext
                  ? 'Entrar e Continuar'
                  : 'Entrar na Digital Fisio'
                : redirectContext
                ? 'Criar Conta e Continuar'
                : 'Concluir Cadastro'}
            </button>

            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMessage('');
                  setResetSuccessMsg('');
                }}
                className="w-full py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 cursor-pointer"
              >
                Voltar para o login
              </button>
            )}
          </form>

          <div className="pt-2 flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Acesso protegido sob sigilo clínico e conformidade com a LGPD</span>
          </div>
        </div>
      </div>
    </div>
  );
};
