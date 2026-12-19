import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { isFirebaseConfigured } from '../services/firebase';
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
import { BrandLogo } from './BrandLogo';
import {
  X,
  Lock,
  Mail,
  User as UserIcon,
  Phone,
  FileCheck,
  DollarSign,
  Sparkles,
  AlertCircle,
  Building2,
  Info,
  Tag,
  Plus,
  Check,
  GraduationCap,
  Award,
  Stethoscope,
  Dumbbell,
  Home,
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialRole?: UserRole;
  initialMode?: 'login' | 'register';
  onAuthSuccess?: (user?: User) => void;
  onPatientRegistered?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialRole = 'patient',
  initialMode = 'login',
  onAuthSuccess,
  onPatientRegistered,
}) => {
  const { login, register, signInWithGoogle, sendPasswordReset } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [isResetMode, setIsResetMode] = useState(false);
  const [resetSuccessMsg, setResetSuccessMsg] = useState('');
  const [accountCategory, setAccountCategory] = useState<'patient' | 'professional'>(
    initialRole === 'patient' ? 'patient' : 'professional'
  );
  const [selectedProfessionalType, setSelectedProfessionalType] = useState<ProfessionalType>(
    initialRole === 'patient' ? 'physiotherapist' : resolveProfessionalType(initialRole)
  );

  const CUSTOM_APPROACH_VALUE = '__custom__';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [ministryOrChurch, setMinistryOrChurch] = useState('');
  const [approach, setApproach] = useState(
    PROFESSIONAL_TYPES_CONFIG.physiotherapist.defaultApproaches[0]
  );
  const [customApproach, setCustomApproach] = useState('');
  const [hourlyRate, setHourlyRate] = useState<string>('180,00');
  const [offersHomeCare, setOffersHomeCare] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleHourlyRateChange = (rawValue: string) => {
    const sanitized = rawValue.replace(/[^\d.,]/g, '');
    const match = sanitized.match(/^(\d*)([.,]\d{0,2})?/);
    if (match) {
      setHourlyRate(`${match[1] || ''}${match[2] || ''}`);
    }
  };

  const [formations, setFormations] = useState<string[]>([
    SUGGESTED_FORMATIONS_BY_TYPE.physiotherapist[0],
  ]);
  const [customFormationInput, setCustomFormationInput] = useState('');

  const [specializations, setSpecializations] = useState<string[]>([
    SUGGESTED_SPECIALIZATIONS_BY_TYPE.physiotherapist[0],
  ]);
  const [customSpecializationInput, setCustomSpecializationInput] = useState('');

  const [selectedClinicalTags, setSelectedClinicalTags] = useState<string[]>([
    CLINICAL_EXPERIENCE_TAGS[0],
    CLINICAL_EXPERIENCE_TAGS[1],
    CLINICAL_EXPERIENCE_TAGS[3],
  ]);
  const [customTagInput, setCustomTagInput] = useState('');

  const handleToggleFormation = (item: string) => {
    setFormations(prev =>
      prev.includes(item) ? prev.filter(f => f !== item) : [...prev, item]
    );
  };

  const handleAddCustomFormation = () => {
    const trimmed = customFormationInput.trim();
    if (trimmed && !formations.includes(trimmed)) {
      setFormations(prev => [...prev, trimmed]);
      setCustomFormationInput('');
    }
  };

  const handleRemoveFormation = (item: string) => {
    setFormations(prev => prev.filter(f => f !== item));
  };

  const handleToggleSpecialization = (item: string) => {
    setSpecializations(prev =>
      prev.includes(item) ? prev.filter(s => s !== item) : [...prev, item]
    );
  };

  const handleAddCustomSpecialization = () => {
    const trimmed = customSpecializationInput.trim();
    if (trimmed && !specializations.includes(trimmed)) {
      setSpecializations(prev => [...prev, trimmed]);
      setCustomSpecializationInput('');
    }
  };

  const handleRemoveSpecialization = (item: string) => {
    setSpecializations(prev => prev.filter(s => s !== item));
  };

  const toggleClinicalTag = (tag: string) => {
    setSelectedClinicalTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const handleAddCustomTag = () => {
    const trimmed = customTagInput.trim();
    if (trimmed && !selectedClinicalTags.includes(trimmed)) {
      setSelectedClinicalTags(prev => [...prev, trimmed]);
      setCustomTagInput('');
    }
  };

  React.useEffect(() => {
    const config = PROFESSIONAL_TYPES_CONFIG[selectedProfessionalType];
    setApproach(config.defaultApproaches[0] || MAIN_APPROACH_OPTIONS[0]);
    setCustomApproach('');
    setHourlyRate(config.defaultRate.toFixed(2).replace('.', ','));
    const defaultForm = SUGGESTED_FORMATIONS_BY_TYPE[selectedProfessionalType]?.[0];
    const defaultSpec = SUGGESTED_SPECIALIZATIONS_BY_TYPE[selectedProfessionalType]?.[0];
    if (defaultForm) setFormations([defaultForm]);
    if (defaultSpec) setSpecializations([defaultSpec]);
  }, [selectedProfessionalType]);

  React.useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setAccountCategory(initialRole === 'patient' ? 'patient' : 'professional');
      if (initialRole !== 'patient') {
        setSelectedProfessionalType(resolveProfessionalType(initialRole));
      }
      setErrorMessage('');
      setIsResetMode(false);
      setResetSuccessMsg('');
    }
  }, [isOpen, initialMode, initialRole]);

  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (isOpen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [isOpen, mode, accountCategory, selectedProfessionalType]);

  const currentProfConfig = PROFESSIONAL_TYPES_CONFIG[selectedProfessionalType];

  const availableApproaches = React.useMemo(() => {
    return Array.from(new Set([...currentProfConfig.defaultApproaches, ...MAIN_APPROACH_OPTIONS]));
  }, [currentProfConfig]);

  if (!isOpen) return null;

  const handleGoogleAuth = async () => {
    setErrorMessage('');
    setLoading(true);
    const resolvedRole: UserRole =
      accountCategory === 'patient' ? 'patient' : selectedProfessionalType;
    const res = await signInWithGoogle(resolvedRole);
    setLoading(false);
    if (res.success) {
      onAuthSuccess?.(res.user);
      onClose();
    } else {
      setErrorMessage(res.error || 'Erro ao conectar via Google.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setResetSuccessMsg('');
    setLoading(true);

    if (mode === 'login' && isResetMode) {
      const res = await sendPasswordReset(email);
      setLoading(false);
      if (res.success) {
        setResetSuccessMsg('E-mail de recuperação enviado! Verifique sua caixa de entrada ou spam.');
      } else {
        setErrorMessage(res.error || 'Erro ao enviar e-mail de recuperação.');
      }
      return;
    }

    if (mode === 'login') {
      const res = await login(email, password);
      setLoading(false);
      if (res.success) {
        onAuthSuccess?.(res.user);
        onClose();
      } else {
        setErrorMessage(res.error || 'Erro ao efetuar login.');
      }
      return;
    }

    if (!name.trim()) {
      setErrorMessage('Por favor, informe seu nome completo.');
      setLoading(false);
      return;
    }
    if (password.length < 6) {
      setErrorMessage('A senha deve conter pelo menos 6 caracteres.');
      setLoading(false);
      return;
    }

    if (accountCategory === 'professional') {
      if (currentProfConfig.requiresCredential && !registrationNumber.trim()) {
        setErrorMessage(
          `Por favor, informe seu ${currentProfConfig.credentialLabel} para atuação como ${currentProfConfig.label}.`
        );
        setLoading(false);
        return;
      }

      const careCategory = resolveCareCategory(selectedProfessionalType);
      const cleanedReg = registrationNumber.trim() || undefined;
      const finalApproach =
        approach === CUSTOM_APPROACH_VALUE ? customApproach.trim() : approach.trim();

      if (!finalApproach) {
        setErrorMessage('Por favor, informe sua área ou metodologia principal.');
        setLoading(false);
        return;
      }

      const normalizedRate = hourlyRate.trim().replace(',', '.');
      const parsedHourlyRate = normalizedRate ? Number(normalizedRate) : NaN;
      if (!Number.isFinite(parsedHourlyRate) || parsedHourlyRate < 0 || parsedHourlyRate > 1500) {
        setErrorMessage('Por favor, informe um valor válido para a sessão (entre R$ 0,00 e R$ 1.500,00).');
        setLoading(false);
        return;
      }
      const finalHourlyRate = Math.round(parsedHourlyRate * 100) / 100;

      const combinedApproaches = Array.from(new Set([finalApproach, ...selectedClinicalTags]));

      const res = await register({
        name,
        email,
        password,
        role: selectedProfessionalType,
        professionalType: selectedProfessionalType,
        careCategory,
        phone,
        crp: cleanedReg,
        registrationNumber: cleanedReg,
        ministryOrChurch: ministryOrChurch.trim() || undefined,
        approaches: combinedApproaches,
        clinicalTags: selectedClinicalTags,
        formations:
          formations.length > 0
            ? formations
            : [SUGGESTED_FORMATIONS_BY_TYPE[selectedProfessionalType]?.[0] || 'Graduação'],
        specializations:
          specializations.length > 0
            ? specializations
            : [SUGGESTED_SPECIALIZATIONS_BY_TYPE[selectedProfessionalType]?.[0] || 'Atendimento Clínico'],
        professionalProfile: {
          ageGroup: '36-50',
          approximateAge: 38,
          maritalStatus: 'married',
          hasChildren: false,
          yearsOfExperience: 5,
          affinityTags: selectedClinicalTags.length > 0 ? selectedClinicalTags : [finalApproach],
          formations,
          specializations,
          acceptsNewMatchedPatients: true,
          updatedAt: new Date().toISOString(),
        },
        isAcceptingNewPatients: true,
        offersHomeCare,
        hourlyRate: finalHourlyRate,
        sessionDuration: currentProfConfig.defaultDuration,
        defaultMeetingType: 'native',
      });

      setLoading(false);
      if (res.success) {
        onAuthSuccess?.(res.user);
        onClose();
      } else {
        setErrorMessage(res.error || 'Erro ao realizar cadastro.');
      }
    } else {
      const res = await register({
        name,
        email,
        password,
        role: 'patient',
        phone,
      });

      setLoading(false);
      if (res.success) {
        onPatientRegistered?.();
        onAuthSuccess?.(res.user);
        onClose();
      } else {
        setErrorMessage(res.error || 'Erro ao realizar cadastro.');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 md:p-6 flex items-start sm:items-center justify-center">
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto max-h-[calc(100dvh-2rem)] flex flex-col transition-colors duration-200">
        {/* Modal Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/90 backdrop-blur-xs z-10">
          <div className="flex items-center gap-3">
            <BrandLogo size="sm" showText={false} animated={true} />
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {mode === 'login'
                    ? 'Fazer Login na Digital Fisio'
                    : accountCategory === 'professional'
                    ? `Cadastro de ${currentProfConfig.label}`
                    : 'Cadastro de Paciente'}
                </h3>
                <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-full">
                  {isFirebaseConfigured ? 'Firebase Firestore Ativo' : 'Modo Local Seguro'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {mode === 'login'
                  ? 'Acesse com sua conta para gerenciar consultas, evolução e atendimentos'
                  : accountCategory === 'professional'
                  ? currentProfConfig.category === 'rehabilitation'
                    ? 'Cadastre seu perfil clínico para atendimentos de reabilitação e terapias'
                    : 'Cadastre seu perfil para treinamento físico, fisiologia, nutrição ou yoga'
                  : 'Cadastre-se para agendar fisioterapia, reabilitação, nutrição ou treino'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
            title="Fechar"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Modal Body */}
        <div ref={scrollContainerRef} className="overflow-y-auto flex-1 overscroll-contain">
          {/* Mode Switcher Tabs */}
          <div className="p-6 pb-2">
            <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setIsResetMode(false);
                  setErrorMessage('');
                  setResetSuccessMsg('');
                }}
                className={`py-1.5 rounded-md transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Entrar (Já Tenho Conta)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setIsResetMode(false);
                  setErrorMessage('');
                  setResetSuccessMsg('');
                }}
                className={`py-1.5 rounded-md transition-all cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Criar Nova Conta
              </button>
            </div>
          </div>

          {/* Google Login Button */}
          <div className="px-6 py-2">
            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleAuth}
              className="w-full flex items-center justify-center gap-3 py-2.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700 rounded-lg shadow-xs transition-colors disabled:opacity-50 cursor-pointer"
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

            <div className="relative my-3.5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200 dark:border-slate-800"></div>
              </div>
              <div className="relative flex justify-center text-[11px] uppercase tracking-wider text-slate-400">
                <span className="bg-white dark:bg-slate-900 px-2">
                  {mode === 'login'
                    ? isResetMode
                      ? 'ou recupere sua senha por e-mail'
                      : 'ou acesse com e-mail e senha'
                    : 'ou preencha os dados do formulário'}
                </span>
              </div>
            </div>
          </div>

          {/* Form Body */}
          <form onSubmit={handleSubmit} className="px-6 pb-6 space-y-4">
            {errorMessage && (
              <div className="flex items-start gap-2 p-3 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 rounded-lg">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMessage}</span>
              </div>
            )}
            {resetSuccessMsg && (
              <div className="flex items-start gap-2 p-3 text-xs text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                <Check className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                <span>{resetSuccessMsg}</span>
              </div>
            )}

            {/* Category Selector on Register */}
            {mode === 'register' && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Qual é o seu objetivo?
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAccountCategory('patient')}
                      className={`py-2 px-3 text-xs font-medium rounded-xl border text-left transition-all cursor-pointer ${
                        accountCategory === 'patient'
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-100 ring-1 ring-teal-600 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="block font-semibold">Sou Paciente</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        Buscar fisioterapia, movimento ou nutrição
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAccountCategory('professional')}
                      className={`py-2 px-3 text-xs font-medium rounded-xl border text-left transition-all cursor-pointer ${
                        accountCategory === 'professional'
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-100 ring-1 ring-teal-600 font-semibold'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <span className="block font-semibold">Sou Profissional</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        13 segmentos de saúde e movimento
                      </span>
                    </button>
                  </div>
                </div>

                {/* Sub-Selector for all 13 Professional Types */}
                {accountCategory === 'professional' && (
                  <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-bold text-slate-800 dark:text-slate-100">
                        Área de Atuação Profissional (13 Especialidades):
                      </label>
                      <span className="text-[10px] font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-950/60 px-2 py-0.5 rounded-full">
                        {currentProfConfig.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-56 overflow-y-auto pr-1 text-xs">
                      {PROFESSIONAL_TYPES_ORDER.map(typeKey => {
                        const cfg = PROFESSIONAL_TYPES_CONFIG[typeKey];
                        const isSelected = selectedProfessionalType === typeKey;
                        const isRehab = cfg.category === 'rehabilitation';

                        return (
                          <button
                            key={typeKey}
                            type="button"
                            onClick={() => setSelectedProfessionalType(typeKey)}
                            className={`p-2 rounded-lg border text-left transition-all flex items-start gap-2 cursor-pointer ${
                              isSelected
                                ? isRehab
                                  ? 'border-teal-600 bg-teal-50/90 dark:bg-teal-950/60 text-teal-950 dark:text-teal-100 ring-1 ring-teal-600'
                                  : 'border-teal-600 bg-teal-50/90 dark:bg-teal-950/60 text-teal-950 dark:text-teal-100 ring-1 ring-teal-600'
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-slate-300'
                            }`}
                          >
                            {isRehab ? (
                              <Stethoscope className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                            ) : (
                              <Dumbbell className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <span className="block font-bold truncate">{cfg.label}</span>
                              <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight block truncate">
                                {cfg.shortDesc}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 flex items-start gap-2">
                      <Info className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>{currentProfConfig.categoryLabel}:</strong> {currentProfConfig.description}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Name */}
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nome Completo
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder={
                      accountCategory === 'professional'
                        ? 'Dr(a). / Prof. Seu Nome Sobrenome'
                        : 'Seu Nome Completo'
                    }
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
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
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            {/* Password */}
            {!(mode === 'login' && isResetMode) && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Senha
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsResetMode(true);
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
                    minLength={6}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>
            )}
            {mode === 'login' && isResetMode && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setIsResetMode(false);
                    setErrorMessage('');
                    setResetSuccessMsg('');
                  }}
                  className="text-[11px] font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                >
                  Voltar para login com senha
                </button>
              </div>
            )}

            {/* Phone */}
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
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
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600 font-mono"
                  />
                </div>
              </div>
            )}

            {/* Professional Credentials */}
            {mode === 'register' && accountCategory === 'professional' && (
              <>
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
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Clínica, Estúdio ou Instituição (Opcional)
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      value={ministryOrChurch}
                      onChange={e => setMinistryOrChurch(e.target.value)}
                      placeholder="Ex: Clínica FisioAtiva / Estúdio Movimento"
                      className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>

                <div className="space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Abordagem / Método Principal
                      </label>
                      <select
                        value={approach}
                        onChange={e => setApproach(e.target.value)}
                        className="w-full px-2.5 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        {availableApproaches.map((ap, i) => (
                          <option key={i} value={ap}>
                            {ap}
                          </option>
                        ))}
                        <option value={CUSTOM_APPROACH_VALUE}>
                          Outra (adicionar por escrito)...
                        </option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (approach === CUSTOM_APPROACH_VALUE) {
                            setApproach(availableApproaches[0]);
                            setCustomApproach('');
                          } else {
                            setApproach(CUSTOM_APPROACH_VALUE);
                          }
                        }}
                        className="mt-1 text-[11px] font-medium text-teal-700 dark:text-teal-400 hover:underline text-left cursor-pointer"
                      >
                        {approach === CUSTOM_APPROACH_VALUE
                          ? '← Voltar para a lista de metodologias'
                          : 'Não encontrou na lista? Adicione por escrito'}
                      </button>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                        Valor da Sessão (R$)
                      </label>
                      <div className="relative">
                        <DollarSign className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                        <input
                          type="text"
                          inputMode="decimal"
                          required
                          value={hourlyRate}
                          onChange={e => handleHourlyRateChange(e.target.value)}
                          placeholder="Ex: 180,00"
                          className="w-full pl-8 pr-2 py-2 text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600 tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {approach === CUSTOM_APPROACH_VALUE && (
                    <div className="p-3 bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800 rounded-xl space-y-1.5">
                      <label className="block text-xs font-semibold text-teal-900 dark:text-teal-200">
                        Escreva sua metodologia principal <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={customApproach}
                        onChange={e => setCustomApproach(e.target.value)}
                        placeholder="Ex: Método McKenzie, Dry Needling, Pilates Solo..."
                        className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-800 border border-teal-300 dark:border-teal-700 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                  )}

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

                {/* 1. Formações Acadêmicas */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <GraduationCap className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Formações & Certificações (+ de 1)
                      </label>
                    </div>
                    <span className="text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-100/80 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-2 py-0.5 rounded-full">
                      {formations.length} informada(s)
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Adicione graduações, pós-graduações e certificações técnicas para potencializar seu matching com pacientes e alunos.
                  </p>

                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Sugestões rápidas (clique para selecionar):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {(SUGGESTED_FORMATIONS_BY_TYPE[selectedProfessionalType] || []).map(f => {
                        const isSelected = formations.includes(f);
                        return (
                          <button
                            key={f}
                            type="button"
                            onClick={() => handleToggleFormation(f)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-teal-700 text-white border-teal-700 shadow-2xs font-semibold'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <span>{f}</span>
                            {isSelected ? (
                              <Check className="w-3 h-3 text-teal-200 shrink-0" />
                            ) : (
                              <Plus className="w-3 h-3 text-slate-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {formations.length > 0 && (
                    <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                        Suas formações ativas ({formations.length}):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {formations.map(f => (
                          <span
                            key={f}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 border border-teal-200 dark:border-teal-800 rounded-lg"
                          >
                            <GraduationCap className="w-3 h-3 text-teal-600 shrink-0" />
                            <span className="truncate max-w-[280px]">{f}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFormation(f)}
                              className="text-teal-400 hover:text-teal-700 rounded p-0.5 transition-colors cursor-pointer"
                              title="Remover formação"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-1 flex items-center gap-2">
                    <div className="relative flex-1">
                      <GraduationCap className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={customFormationInput}
                        onChange={e => setCustomFormationInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomFormation();
                          }
                        }}
                        placeholder="Adicionar formação (ex: Mestrado em Reabilitação - USP)..."
                        className="w-full pl-8 pr-2 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddCustomFormation}
                      disabled={!customFormationInput.trim()}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>

                {/* 2. Especializações Clínicas */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Award className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Especializações & Áreas de Atuação (+ de 1)
                      </label>
                    </div>
                    <span className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                      {specializations.length} selecionada(s)
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Selecione ou adicione suas áreas de atuação (ex: <strong>Dor Lombar</strong>, <strong>Pós-Operatório</strong>, <strong>Nutrição Esportiva</strong>).
                  </p>

                  <div className="space-y-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                      Sugestões para {currentProfConfig.label} (clique para selecionar):
                    </span>
                    <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                      {(SUGGESTED_SPECIALIZATIONS_BY_TYPE[selectedProfessionalType] || []).map(s => {
                        const isSelected = specializations.includes(s);
                        return (
                          <button
                            key={s}
                            type="button"
                            onClick={() => handleToggleSpecialization(s)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border transition-all cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-700 text-white border-emerald-700 shadow-2xs font-semibold'
                                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <span>{s}</span>
                            {isSelected ? (
                              <Check className="w-3 h-3 text-emerald-200 shrink-0" />
                            ) : (
                              <Plus className="w-3 h-3 text-slate-400 shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {specializations.length > 0 && (
                    <div className="p-2.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-700 space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                        Suas especializações ativas ({specializations.length}):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {specializations.map(s => (
                          <span
                            key={s}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 rounded-lg"
                          >
                            <Award className="w-3 h-3 text-emerald-600 shrink-0" />
                            <span className="truncate max-w-[280px]">{s}</span>
                            <button
                              type="button"
                              onClick={() => handleRemoveSpecialization(s)}
                              className="text-emerald-400 hover:text-emerald-700 rounded p-0.5 transition-colors cursor-pointer"
                              title="Remover especialização"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="pt-1 flex items-center gap-2">
                    <div className="relative flex-1">
                      <Award className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={customSpecializationInput}
                        onChange={e => setCustomSpecializationInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomSpecialization();
                          }
                        }}
                        placeholder="Adicionar outra especialização (ex: Pilates Clínico, DTM)..."
                        className="w-full pl-8 pr-2 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddCustomSpecialization}
                      disabled={!customSpecializationInput.trim()}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>

                {/* 3. Tags de Experiência Clínica (Matching) */}
                <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      <label className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        Foco de Atendimento & Demandas (Matching)
                      </label>
                    </div>
                    <span className="text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-teal-100/80 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 px-2 py-0.5 rounded-full">
                      {selectedClinicalTags.length} selecionada(s)
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Selecione as demandas em que você atua (ex: <strong>Dor Lombar & Coluna</strong>, <strong>Reabilitação Ortopédica</strong>, <strong>Nutrição Esportiva</strong>).
                  </p>

                  <div className="flex flex-wrap gap-1.5 pt-0.5 max-h-36 overflow-y-auto pr-1">
                    {Array.from(new Set([...CLINICAL_EXPERIENCE_TAGS, ...selectedClinicalTags])).map(tag => {
                      const isSelected = selectedClinicalTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleClinicalTag(tag)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-lg border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-teal-700 text-white border-teal-700 shadow-2xs font-semibold'
                              : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <span>{tag}</span>
                          {isSelected ? (
                            <Check className="w-3 h-3 text-teal-200 shrink-0" />
                          ) : (
                            <Plus className="w-3 h-3 text-slate-400 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-1 flex items-center gap-2">
                    <div className="relative flex-1">
                      <Tag className="absolute left-2.5 top-2.5 w-3.5 h-3.5 text-slate-400" />
                      <input
                        type="text"
                        value={customTagInput}
                        onChange={e => setCustomTagInput(e.target.value)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddCustomTag();
                          }
                        }}
                        placeholder="Adicionar outra tag (ex: Corrida, Fascite Plantar, LER/DORT)..."
                        className="w-full pl-8 pr-2 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddCustomTag}
                      disabled={!customTagInput.trim()}
                      className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 disabled:opacity-40 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Adicionar
                    </button>
                  </div>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-2.5 px-4 text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg shadow-xs transition-colors cursor-pointer"
            >
              {loading
                ? 'Processando...'
                : mode === 'login'
                ? isResetMode
                  ? 'Enviar Link de Recuperação'
                  : 'Entrar com Senha'
                : 'Concluir Cadastro'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
