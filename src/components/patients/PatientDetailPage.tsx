import React, { useEffect, useMemo, useState } from 'react';
import {
  Appointment,
  FormSubmission,
  MedicalRecord,
  PatientMatchingProfile,
  QuestionAnswer,
  User,
  isProfessionalRole,
} from '../../types';
import { apiRequest } from '../../services/apiClient';
import { clinicalFormStorage } from '../../services/clinicalFormStorage';
import { storage } from '../../services/storage';
import { formatDateBR, formatDateTimeBR } from '../../utils/dateUtils';
import { maskPhone } from '../../utils/maskUtils';
import { recordSecurity } from '../../services/recordSecurity';
import {
  ArrowLeft,
  User as UserIcon,
  Calendar,
  ClipboardList,
  Phone,
  Mail,
  Building2,
  Home,
  Video,
  Clock,
  CheckCircle2,
  FileText,
  Edit3,
  X,
  ShieldAlert,
  Activity,
} from 'lucide-react';

type DetailTab = 'profile' | 'history' | 'intake';

interface PatientApiDetail {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatar?: string;
  city?: string;
  state?: string;
  joinedAt?: string;
  birthDate?: string;
  cpf?: string;
  clinicUnitId?: string;
  clinicUnitName?: string;
  patientProfile?: PatientMatchingProfile;
  accountStatus?: 'active' | 'suspended';
}

interface LocalPatientOverrides {
  phone?: string;
  birthDate?: string;
  cpf?: string;
  generalNotes?: string;
  updatedAt: string;
}

const getOverridesStorageKey = (professionalId: string, patientId: string): string =>
  `digitalfisio_patient_meta_${professionalId}_${patientId}`;

const loadLocalOverrides = (
  professionalId: string,
  patientId: string
): LocalPatientOverrides | null => {
  try {
    const raw = window.localStorage.getItem(getOverridesStorageKey(professionalId, patientId));
    if (!raw) return null;
    return JSON.parse(raw) as LocalPatientOverrides;
  } catch {
    return null;
  }
};

const saveLocalOverrides = (
  professionalId: string,
  patientId: string,
  data: LocalPatientOverrides
): void => {
  try {
    window.localStorage.setItem(
      getOverridesStorageKey(professionalId, patientId),
      JSON.stringify(data)
    );
  } catch {
    // ignore storage errors
  }
};

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatCpfDisplay = (value?: string): string => {
  if (!value) return 'Não informado';
  const digits = value.replace(/\D/g, '');
  if (digits.length !== 11) return value;
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9, 11)}`;
};

const formatAgeLabel = (
  birthDate?: string,
  profile?: PatientMatchingProfile
): string => {
  if (birthDate) {
    const match = birthDate.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) {
      const y = Number(match[1]);
      const m = Number(match[2]) - 1;
      const d = Number(match[3]);
      const now = new Date();
      let age = now.getFullYear() - y;
      if (now.getMonth() < m || (now.getMonth() === m && now.getDate() < d)) {
        age--;
      }
      return `${formatDateBR(birthDate)} (${age >= 0 && age < 130 ? `${age} anos` : 'idade não informada'})`;
    }
    return formatDateBR(birthDate);
  }
  if (profile?.approximateAge) {
    return `${profile.approximateAge} anos (faixa ${profile.ageGroup})`;
  }
  if (profile?.ageGroup) {
    return `Faixa ${profile.ageGroup} anos`;
  }
  return 'Não informado';
};

const formatAnswerText = (ans: QuestionAnswer): string => {
  if (ans.questionType === 'likert_scale') {
    const val = ans.scaleValue ?? ans.value;
    return `${String(val ?? '—')}`;
  }
  if (ans.questionType === 'yes_no_justification') {
    const base = ans.value === true || ans.value === 'Sim' || ans.value === 'true' ? 'Sim' : 'Não';
    return ans.justification ? `${base} — ${ans.justification}` : base;
  }
  if (Array.isArray(ans.value)) {
    return ans.value.length > 0 ? ans.value.join(', ') : 'Nenhuma opção selecionada';
  }
  if (typeof ans.value === 'boolean') {
    return ans.value ? 'Sim' : 'Não';
  }
  const str = String(ans.value ?? '').trim();
  return str || 'Sem resposta';
};

const DetailAvatar: React.FC<{ name: string; avatar?: string }> = ({ name, avatar }) => {
  const [failed, setFailed] = useState(false);

  if (avatar && !failed) {
    return (
      <img
        src={avatar}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
      />
    );
  }

  return (
    <div
      className="w-16 h-16 rounded-2xl bg-teal-50 dark:bg-teal-950/70 border border-teal-200/80 dark:border-teal-800 text-teal-800 dark:text-teal-300 text-xl font-bold flex items-center justify-center shrink-0"
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
};

interface PatientDetailPageProps {
  patientId: string;
  currentUser: User | null;
  appointments: Appointment[];
  allPatients: User[];
  onBack: () => void;
  onOpenRecord: (patientId: string) => void;
  onOpenJourney: (patientId: string) => void;
  onGoToAgenda: () => void;
}

export const PatientDetailPage: React.FC<PatientDetailPageProps> = ({
  patientId,
  currentUser,
  appointments,
  allPatients,
  onBack,
  onOpenRecord,
  onOpenJourney,
  onGoToAgenda,
}) => {
  const [activeTab, setActiveTab] = useState<DetailTab>('profile');
  const [loading, setLoading] = useState<boolean>(true);
  const [tabSwitching, setTabSwitching] = useState<boolean>(false);
  const [accessDenied, setAccessDenied] = useState<boolean>(false);

  const [remotePatient, setRemotePatient] = useState<PatientApiDetail | null>(null);
  const [remoteAppointments, setRemoteAppointments] = useState<Appointment[] | null>(null);
  const [remoteRecords, setRemoteRecords] = useState<MedicalRecord[] | null>(null);
  const [remoteSubmissions, setRemoteSubmissions] = useState<FormSubmission[] | null>(null);

  const [overrides, setOverrides] = useState<LocalPatientOverrides | null>(null);
  const [editModalOpen, setEditModalOpen] = useState<boolean>(false);
  const [editPhone, setEditPhone] = useState('');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editCpf, setEditCpf] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  const isProf = currentUser ? isProfessionalRole(currentUser.role) : false;
  const isAdmin = Boolean(currentUser?.isAdmin);

  useEffect(() => {
    if (!currentUser || (!isProf && !isAdmin)) {
      setAccessDenied(true);
      setLoading(false);
      return;
    }

    const cleanId = String(patientId || '').trim();
    if (!cleanId) {
      setAccessDenied(true);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setAccessDenied(false);
    setOverrides(loadLocalOverrides(currentUser.id, cleanId));

    const hydrate = async () => {
      // 1. Consulta protegida no backend com validação de vínculo profissional/tenant
      try {
        const res = await apiRequest<{
          patient: PatientApiDetail | null;
          appointments: Appointment[];
          medicalRecords: MedicalRecord[];
          formSubmissions: FormSubmission[];
        }>(`/api/patients/${encodeURIComponent(cleanId)}/detail`);

        if (cancelled) return;

        // Descriptografa respostas clínicas localmente quando houver payload cifrado
        const hydratedSubs = await Promise.all(
          (res.formSubmissions || []).map(async sub => {
            if (Array.isArray(sub.answers) && sub.answers.length > 0) return sub;
            if (!sub.encryptedPayload) return { ...sub, answers: [] };
            try {
              const scopeId = `${sub.formId}:${sub.professionalId}`;
              const jsonStr = await recordSecurity.decryptClinicalText(sub.encryptedPayload, {
                scopeId,
              });
              const parsed = jsonStr ? (JSON.parse(jsonStr) as QuestionAnswer[]) : [];
              return { ...sub, answers: Array.isArray(parsed) ? parsed : [] };
            } catch {
              return { ...sub, answers: [] };
            }
          })
        );

        if (cancelled) return;
        setRemotePatient(res.patient);
        setRemoteAppointments(res.appointments || []);
        setRemoteRecords(res.medicalRecords || []);
        setRemoteSubmissions(hydratedSubs);
        setAccessDenied(false);
        setLoading(false);
        return;
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : '';
        // Se o backend recusou explicitamente por falta de vínculo / permissão, bloqueia imediatamente
        if (
          msg.includes('403') ||
          msg.includes('404') ||
          msg.includes('400') ||
          msg.includes('FORBIDDEN') ||
          msg.includes('INVALID_PATIENT_ID') ||
          msg.includes('Apenas profissionais') ||
          msg.includes('Identificador de paciente') ||
          msg.includes('não vinculado') ||
          msg.includes('PATIENT_NOT_FOUND_OR_FORBIDDEN') ||
          msg.includes('Sem permissão')
        ) {
          setAccessDenied(true);
          setLoading(false);
          return;
        }
      }

      // 2. Fallback seguro sobre o cache autenticado já filtrado pelo profissional logado
      const scopedApts = appointments.filter(
        a =>
          a.patientId === cleanId &&
          (isAdmin || a.psychologistId === currentUser.id)
      );

      if (scopedApts.length === 0) {
        setAccessDenied(true);
        setLoading(false);
        return;
      }

      setRemotePatient(null);
      setRemoteAppointments(null);
      setRemoteRecords(null);
      setRemoteSubmissions(null);
      setAccessDenied(false);
      setLoading(false);
    };

    hydrate();
    return () => {
      cancelled = true;
    };
  }, [patientId, currentUser, isProf, isAdmin, appointments]);

  useEffect(() => {
    if (!editModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setEditModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [editModalOpen]);

  // Dados consolidados estritamente isolados ao profissional logado
  const patientAppointments = useMemo(() => {
    if (!currentUser) return [];
    const source = remoteAppointments
      ? remoteAppointments
      : appointments.filter(
          a =>
            a.patientId === patientId &&
            (isAdmin || a.psychologistId === currentUser.id)
        );
    return [...source].sort((a, b) =>
      `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
    );
  }, [remoteAppointments, appointments, patientId, currentUser, isAdmin]);

  const patientRecords = useMemo(() => {
    if (!currentUser) return [];
    if (remoteRecords) return remoteRecords;
    return storage.getMedicalRecords(currentUser.id, patientId);
  }, [remoteRecords, currentUser, patientId]);

  const recordByAppointmentId = useMemo(() => {
    const map = new Map<string, MedicalRecord>();
    for (const r of patientRecords) {
      map.set(r.appointmentId, r);
    }
    return map;
  }, [patientRecords]);

  const patientSubmissions = useMemo(() => {
    if (!currentUser) return [];
    if (remoteSubmissions) return remoteSubmissions;
    return clinicalFormStorage
      .getSubmissionsByProfessional(currentUser.id)
      .filter(s => s.patientId === patientId)
      .sort(
        (a, b) =>
          new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()
      );
  }, [remoteSubmissions, currentUser, patientId]);

  const localProfile = useMemo(
    () => allPatients.find(p => p.id === patientId),
    [allPatients, patientId]
  );

  const latestApt = patientAppointments[0];
  const earliestApt = patientAppointments[patientAppointments.length - 1];

  const displayName =
    remotePatient?.name || localProfile?.name || latestApt?.patientName || 'Paciente';
  const displayEmail =
    remotePatient?.email ||
    localProfile?.email ||
    patientAppointments.find(a => a.patientEmail)?.patientEmail ||
    '';
  const displayPhone =
    overrides?.phone ||
    remotePatient?.phone ||
    localProfile?.phone ||
    patientAppointments.find(a => a.patientPhone)?.patientPhone ||
    '';
  const displayAvatar = remotePatient?.avatar || localProfile?.avatar;
  const displayBirthDate = overrides?.birthDate || remotePatient?.birthDate;
  const displayCpf = overrides?.cpf || remotePatient?.cpf;
  const displayJoinedAt = remotePatient?.joinedAt || localProfile?.joinedAt || earliestApt?.createdAt;
  const displayClinicUnit =
    remotePatient?.clinicUnitName ||
    localProfile?.clinicUnit?.tradeName ||
    currentUser?.clinicUnit?.tradeName ||
    currentUser?.ministryOrChurch ||
    'Atendimento Individual';
  const matchingProfile = remotePatient?.patientProfile || localProfile?.patientProfile;
  const displayCityState = [
    remotePatient?.city || localProfile?.city,
    remotePatient?.state || localProfile?.state,
  ]
    .filter(Boolean)
    .join(' — ');

  const completedCount = patientAppointments.filter(a => a.status === 'completed').length;
  const scheduledCount = patientAppointments.filter(a => a.status === 'scheduled').length;
  const isActive = completedCount > 0 || scheduledCount > 0;

  const initialDemandNotes = useMemo(() => {
    const notes: string[] = [];
    if (overrides?.generalNotes?.trim()) notes.push(overrides.generalNotes.trim());
    if (matchingProfile?.personalNote?.trim()) {
      notes.push(matchingProfile.personalNote.trim());
    }
    const firstPatientDemand = patientAppointments.find(a => a.notesFromPatient?.trim());
    if (firstPatientDemand?.notesFromPatient) {
      notes.push(firstPatientDemand.notesFromPatient.trim());
    }
    return Array.from(new Set(notes));
  }, [overrides, matchingProfile, patientAppointments]);

  const handleTabChange = (next: DetailTab) => {
    if (next === activeTab) return;
    setTabSwitching(true);
    setActiveTab(next);
    window.setTimeout(() => setTabSwitching(false), 180);
  };

  const handleOpenEdit = () => {
    setEditPhone(displayPhone ? maskPhone(displayPhone) : '');
    setEditBirthDate(displayBirthDate || '');
    setEditCpf(displayCpf || '');
    setEditNotes(overrides?.generalNotes || matchingProfile?.personalNote || '');
    setEditModalOpen(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const payload: LocalPatientOverrides = {
      phone: editPhone.trim() || undefined,
      birthDate: editBirthDate.trim() || undefined,
      cpf: editCpf.trim() || undefined,
      generalNotes: editNotes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    saveLocalOverrides(currentUser.id, patientId, payload);
    setOverrides(payload);
    setEditModalOpen(false);
    setSaveFeedback('Dados atualizados com sucesso.');
    window.setTimeout(() => setSaveFeedback(null), 3000);
  };

  /* -------------------- Estado de Carregamento (Skeleton) ------------------- */
  if (loading) {
    return (
      <div className="space-y-6 animate-pulse" aria-busy="true" aria-label="Carregando dados do paciente">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5">
          <div className="h-4 w-44 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-slate-200 dark:bg-slate-800" />
              <div className="space-y-2">
                <div className="h-6 w-56 rounded bg-slate-200 dark:bg-slate-800" />
                <div className="h-3.5 w-72 rounded bg-slate-100 dark:bg-slate-800/70" />
              </div>
            </div>
            <div className="flex gap-2">
              <div className="h-10 w-28 rounded-xl bg-slate-100 dark:bg-slate-800" />
              <div className="h-10 w-32 rounded-xl bg-slate-200 dark:bg-slate-800" />
            </div>
          </div>
          <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="h-9 w-36 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-9 w-40 rounded-xl bg-slate-100 dark:bg-slate-800" />
            <div className="h-9 w-44 rounded-xl bg-slate-100 dark:bg-slate-800" />
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="space-y-2">
              <div className="h-3 w-24 rounded bg-slate-100 dark:bg-slate-800/80" />
              <div className="h-4 w-44 rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* --------------- Estado: Não encontrado / Sem permissão ------------------- */
  if (accessDenied) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-16 px-6 text-center shadow-xs">
        <div className="w-12 h-12 rounded-2xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800/70 text-amber-700 dark:text-amber-400 flex items-center justify-center mx-auto mb-4">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
          Paciente não encontrado ou sem permissão
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
          O registro solicitado não existe ou não está vinculado ao seu perfil profissional. Por segurança, o acesso é restrito aos seus pacientes cadastrados.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="df-btn-primary mt-6"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para Meus Pacientes
        </button>
      </div>
    );
  }

  const tabs: { id: DetailTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'profile', label: 'Dados Cadastrais', icon: UserIcon },
    { id: 'history', label: 'Histórico de Consultas', icon: Calendar, count: patientAppointments.length },
    {
      id: 'intake',
      label: 'Respostas de Triagem/Acolhimento',
      icon: ClipboardList,
      count: patientSubmissions.length,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Cabeçalho e Ações */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Voltar para Meus Pacientes</span>
          </button>

          {saveFeedback && (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              {saveFeedback}
            </span>
          )}
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <DetailAvatar name={displayName} avatar={displayAvatar} />
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight truncate">
                  {displayName}
                </h1>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold ${
                    isActive
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  {isActive ? 'Ativo' : 'Inativo'}
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                {displayPhone && (
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-slate-400" />
                    {maskPhone(displayPhone)}
                  </span>
                )}
                {displayPhone && displayEmail && <span aria-hidden="true">·</span>}
                {displayEmail && (
                  <span className="inline-flex items-center gap-1 truncate">
                    <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    {displayEmail}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              type="button"
              onClick={handleOpenEdit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Editar dados
            </button>
            <button
              type="button"
              onClick={onGoToAgenda}
              className="df-btn-secondary"
            >
              <Calendar className="w-4 h-4" />
              Agendar
            </button>
            <button
              type="button"
              onClick={() => onOpenRecord(patientId)}
              className="df-btn-primary"
            >
              <FileText className="w-4 h-4" />
              Prontuário (PEP)
            </button>
          </div>
        </div>

        {/* Navegação por Abas */}
        <div
          role="tablist"
          aria-label="Seções do perfil do paciente"
          className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map(tab => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      active
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Skeleton suave durante troca de aba */}
      {tabSwitching ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4 animate-pulse">
          <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
          <div className="h-20 w-full rounded-xl bg-slate-100 dark:bg-slate-800/70" />
          <div className="h-20 w-full rounded-xl bg-slate-100 dark:bg-slate-800/70" />
        </div>
      ) : (
        <>
          {/* Aba 1: Dados Cadastrais */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-6">
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Dados Cadastrais
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Informações principais de identificação e contato
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenJourney(patientId)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer whitespace-nowrap"
                  >
                    <Activity className="w-3.5 h-3.5" />
                    Ver Jornada (D3)
                  </button>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-6 text-sm">
                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Nome completo
                    </dt>
                    <dd className="mt-1 font-semibold text-slate-900 dark:text-white">
                      {displayName}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Telefone / WhatsApp
                    </dt>
                    <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {displayPhone ? maskPhone(displayPhone) : 'Não informado'}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      E-mail
                    </dt>
                    <dd className="mt-1 text-slate-900 dark:text-slate-100 break-all">
                      {displayEmail || 'Não informado'}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Data de nascimento / idade
                    </dt>
                    <dd className="mt-1 text-slate-900 dark:text-slate-100">
                      {formatAgeLabel(displayBirthDate, matchingProfile)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      CPF / documento
                    </dt>
                    <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {formatCpfDisplay(displayCpf)}
                    </dd>
                  </div>

                  <div>
                    <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Data de cadastro
                    </dt>
                    <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-slate-100">
                      {displayJoinedAt ? formatDateBR(displayJoinedAt) : 'Não informado'}
                    </dd>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div>
                      <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Unidade / clínica vinculada
                      </dt>
                      <dd className="mt-1 text-slate-900 dark:text-slate-100 font-medium">
                        {displayClinicUnit}
                      </dd>
                    </div>
                    {displayCityState && (
                      <div>
                        <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Cidade / Estado
                        </dt>
                        <dd className="mt-1 text-slate-900 dark:text-slate-100">
                          {displayCityState}
                        </dd>
                      </div>
                    )}
                  </div>
                </dl>
              </div>

              {/* Observações iniciais / notas gerais */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Observações iniciais / notas gerais
                  </h2>
                  <button
                    type="button"
                    onClick={handleOpenEdit}
                    className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                  >
                    Editar nota
                  </button>
                </div>

                {initialDemandNotes.length > 0 ? (
                  <div className="space-y-2.5">
                    {initialDemandNotes.map((note, idx) => (
                      <p
                        key={idx}
                        className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 rounded-xl p-4"
                      >
                        {note}
                      </p>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-950/50 border border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-4">
                    Nenhuma observação inicial registrada para este paciente. Clique em “Editar nota” para adicionar informações relevantes.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Aba 2: Histórico de Consultas */}
          {activeTab === 'history' && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
              <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 flex-wrap">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Histórico de Consultas
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Atendimentos realizados, agendados e cancelados em ordem cronológica
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  {completedCount} realizadas · {scheduledCount} agendadas
                </span>
              </div>

              {patientAppointments.length === 0 ? (
                <div className="py-16 px-6 text-center">
                  <Calendar className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                  <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Nenhuma consulta registrada ainda
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Quando houver sessões marcadas com este paciente, elas aparecerão aqui.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {patientAppointments.map(apt => {
                    const rec = recordByAppointmentId.get(apt.id);
                    const modalityLabel = apt.isHomeCare
                      ? 'Home Care'
                      : apt.meetingType === 'external' || apt.meetingUrl
                      ? 'Teleconsulta'
                      : 'Presencial na clínica';
                    const statusLabel =
                      apt.status === 'completed'
                        ? 'Realizada'
                        : apt.status === 'scheduled'
                        ? 'Agendada'
                        : 'Cancelada';
                    const sessionNote =
                      rec?.clinicalEvolution || rec?.chiefComplaint || apt.notesFromPatient;

                    return (
                      <div key={apt.id} className="p-5 sm:px-6 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 flex-wrap text-sm">
                            <span className="inline-flex items-center gap-1.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                              <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                              {formatDateBR(apt.date)} · {apt.time} – {apt.endTime}
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                            <span className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400">
                              {apt.isHomeCare ? (
                                <Home className="w-3.5 h-3.5" />
                              ) : modalityLabel === 'Teleconsulta' ? (
                                <Video className="w-3.5 h-3.5" />
                              ) : (
                                <Building2 className="w-3.5 h-3.5" />
                              )}
                              {modalityLabel}
                            </span>
                          </div>

                          <span
                            className={`text-xs font-semibold shrink-0 ${
                              apt.status === 'completed'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : apt.status === 'scheduled'
                                ? 'text-teal-700 dark:text-teal-400'
                                : 'text-slate-400 dark:text-slate-500'
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </div>

                        {sessionNote ? (
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 rounded-xl p-3.5">
                            {sessionNote}
                          </p>
                        ) : (
                          <p className="text-xs text-slate-400 dark:text-slate-500">
                            Sem observações registradas para esta sessão.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Aba 3: Respostas de Triagem / Acolhimento */}
          {activeTab === 'intake' && (
            <div className="space-y-5">
              {/* Resumo de motivos de busca do perfil inicial (se houver) */}
              {matchingProfile &&
                matchingProfile.reasonsForCare &&
                matchingProfile.reasonsForCare.length > 0 && (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h2 className="text-base font-bold text-slate-900 dark:text-white">
                        Acolhimento Inicial do Perfil
                      </h2>
                      {matchingProfile.completedAt && (
                        <span className="text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500">
                          {formatDateBR(matchingProfile.completedAt)}
                        </span>
                      )}
                    </div>
                    <dl className="space-y-3 text-sm pt-2 border-t border-slate-100 dark:border-slate-800">
                      <div>
                        <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          Motivos informados para o atendimento
                        </dt>
                        <dd className="mt-1 text-slate-900 dark:text-slate-100">
                          {matchingProfile.reasonsForCare.join(' · ')}
                        </dd>
                      </div>
                      {matchingProfile.personalNote && (
                        <div>
                          <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Relato pessoal
                          </dt>
                          <dd className="mt-1 text-slate-700 dark:text-slate-300 leading-relaxed">
                            {matchingProfile.personalNote}
                          </dd>
                        </div>
                      )}
                    </dl>
                  </div>
                )}

              {patientSubmissions.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-16 px-6 text-center">
                  <ClipboardList className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
                  <p className="text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-100">
                    Nenhuma ficha de triagem ou acolhimento preenchida até o momento
                  </p>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                    Quando o paciente responder formulários de triagem, anamnese ou acompanhamento enviados por você, as respostas aparecerão organizadas aqui.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {patientSubmissions.map(sub => (
                    <article
                      key={sub.id}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden"
                    >
                      <div className="px-5 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white">
                            {sub.formTitle}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                            Preenchido em {formatDateTimeBR(sub.submittedAt)}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                          {sub.answers?.length || 0}{' '}
                          {(sub.answers?.length || 0) === 1 ? 'resposta' : 'respostas'}
                        </span>
                      </div>

                      {sub.answers && sub.answers.length > 0 ? (
                        <dl className="divide-y divide-slate-100 dark:divide-slate-800">
                          {sub.answers.map(ans => (
                            <div key={ans.questionId} className="px-5 sm:px-6 py-4 space-y-1">
                              <dt className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                                {ans.questionTitle}
                              </dt>
                              <dd className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed whitespace-pre-line">
                                {formatAnswerText(ans)}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      ) : (
                        <p className="px-5 sm:px-6 py-5 text-xs text-slate-500 dark:text-slate-400">
                          As respostas desta ficha estão protegidas e serão exibidas assim que a descriptografia estiver disponível nesta sessão.
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modal: Editar dados básicos */}
      {editModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          onClick={() => setEditModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Editar dados básicos do paciente"
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Editar dados básicos
              </h2>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Telefone / WhatsApp
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={e => setEditPhone(maskPhone(e.target.value))}
                  placeholder="(00) 00000-0000"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 font-mono tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Data de nascimento
                  </label>
                  <input
                    type="date"
                    value={editBirthDate}
                    onChange={e => setEditBirthDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    CPF / documento
                  </label>
                  <input
                    type="text"
                    value={editCpf}
                    onChange={e => setEditCpf(e.target.value)}
                    placeholder="000.000.000-00"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 font-mono tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Observações iniciais / notas gerais
                </label>
                <textarea
                  rows={4}
                  value={editNotes}
                  onChange={e => setEditNotes(e.target.value)}
                  placeholder="Anotações gerais de acompanhamento..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button type="submit" className="df-btn-primary">
                  Salvar alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
