import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { storage } from '../services/storage';
import {
  User,
  Appointment,
  CareCategory,
  ProfessionalType,
  PROFESSIONAL_TYPES_CONFIG,
  PROFESSIONAL_TYPES_ORDER,
  resolveProfessionalType,
  resolveCareCategory,
  isProfessionalAcceptingPatients,
  PatientInvite,
} from '../types';
import { calculateMatchScore } from '../services/matchingEngine';
import { BookingModal } from './BookingModal';
import { ProfessionalSearchCard } from './ProfessionalSearchCard';
import { PatientMatchingModal } from './PatientMatchingModal';
import { PatientFormList } from './clinicalForms/PatientFormList';
import { clinicalFormStorage } from '../services/clinicalFormStorage';
import { PatientMoodTrackerView } from './moodTracker/PatientMoodTrackerView';
import { DailyMoodQuickCheck } from './moodTracker/DailyMoodQuickCheck';
import { formatDateBR, getLocalDateYYYYMMDD } from '../utils/dateUtils';
import {
  Search,
  Calendar,
  Clock,
  Video,
  Shield,
  FileText,
  CheckCircle2,
  ExternalLink,
  PhoneCall,
  UserCheck,
  Activity,
  Dumbbell,
  Heart,
  HeartHandshake,
  Sparkles,
  Edit3,
  Smile,
  Home,
  MapPin,
  Building2,
} from 'lucide-react';

interface PatientDashboardProps {
  onJoinRoom: (appointment: Appointment) => void;
  onOpenAuth: () => void;
  onViewProfessionalProfile?: (professional: User) => void;
  onRequireAuthForBooking?: (professional: User) => void;
  activeSubTab?: string;
  navNonce?: number;
  externalSearch?: { query: string; nonce: number } | null;
}

export const PatientDashboard: React.FC<PatientDashboardProps> = ({
  onJoinRoom,
  onOpenAuth,
  onViewProfessionalProfile,
  onRequireAuthForBooking,
  activeSubTab = 'catalog',
  navNonce = 0,
  externalSearch = null,
}) => {
  const { user } = useAuth();
  const [currentTab, setCurrentTab] = useState<
    'catalog' | 'appointments' | 'patient_forms' | 'patient_records' | 'mood_tracker'
  >((activeSubTab as any) || 'catalog');
  const catalogListRef = React.useRef<HTMLDivElement>(null);

  const [pendingFormsCount, setPendingFormsCount] = useState<number>(() =>
    user
      ? clinicalFormStorage.getDispatchesByPatient(user.id).filter(d => d.status === 'pending').length
      : 0
  );

  React.useEffect(() => {
    const validTabs = ['catalog', 'appointments', 'patient_forms', 'patient_records', 'mood_tracker'];
    if (activeSubTab && validTabs.includes(activeSubTab)) {
      setCurrentTab(activeSubTab as any);
    }
  }, [activeSubTab, navNonce]);

  React.useEffect(() => {
    if (!user) return;
    const unsub = clinicalFormStorage.subscribe(() => {
      setPendingFormsCount(
        clinicalFormStorage.getDispatchesByPatient(user.id).filter(d => d.status === 'pending').length
      );
    });
    return () => unsub();
  }, [user]);

  // All Professionals from storage with real-time Firestore sync
  const [professionals, setProfessionals] = useState<User[]>(() =>
    storage.getProfessionals()
  );

  // Appointments & Invites with real-time Firestore sync
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    user ? storage.getAppointments(user.id, 'patient') : []
  );
  const [invites, setInvites] = useState<PatientInvite[]>(() =>
    user ? storage.getPatientInvitesForPatient(user.id) : []
  );

  React.useEffect(() => {
    const unsubscribe = storage.subscribe(() => {
      setProfessionals(storage.getProfessionals());
      if (user) {
        setAppointments(storage.getAppointments(user.id, 'patient'));
        setInvites(storage.getPatientInvitesForPatient(user.id));
      }
    });
    return () => unsubscribe();
  }, [user]);
  // Care category filter: 'all' | 'rehabilitation' | 'wellness'
  const [categoryFilter, setCategoryFilter] = useState<'all' | CareCategory>('all');
  // Specific professional type filter: 'all' | ProfessionalType
  const [profTypeFilter, setProfTypeFilter] = useState<'all' | ProfessionalType>('all');
  // Search & Price
  const [searchTerm, setSearchTerm] = useState('');
  const [maxPrice, setMaxPrice] = useState<number>(300);
  // Social care & availability filters
  const [onlySocialFilter, setOnlySocialFilter] = useState<boolean>(false);
  const [onlyAcceptingFilter, setOnlyAcceptingFilter] = useState<boolean>(false);

  React.useEffect(() => {
    if (!externalSearch || !externalSearch.query) return;
    setCurrentTab('catalog');
    setCategoryFilter('all');
    setProfTypeFilter('all');
    setMaxPrice(350);
    setOnlySocialFilter(false);
    setOnlyAcceptingFilter(false);
    setSearchTerm(externalSearch.query);

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const el = catalogListRef.current;
        if (!el) return;
        const header = document.querySelector('header');
        const headerOffset = header ? header.getBoundingClientRect().height + 16 : 84;
        const targetY = Math.max(0, el.getBoundingClientRect().top + window.scrollY - headerOffset);
        window.scrollTo({ top: targetY, behavior: 'smooth' });
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [externalSearch]);

  // Booking Modal
  const [selectedProfessionalForBooking, setSelectedProfessionalForBooking] = useState<User | null>(null);
  const [bookingSuccessMsg, setBookingSuccessMsg] = useState('');

  // Matching Profile Modal
  const [isMatchingModalOpen, setIsMatchingModalOpen] = useState(false);

  const refreshAppointments = () => {
    if (user) {
      setAppointments(storage.getAppointments(user.id, 'patient'));
    }
  };

  const handleBookingSuccess = (newApt: Appointment) => {
    refreshAppointments();
    setBookingSuccessMsg(`Sessão com ${newApt.psychologistName} agendada para ${formatDateBR(newApt.date)} às ${newApt.time}!`);
    setCurrentTab('appointments');
    setTimeout(() => setBookingSuccessMsg(''), 6000);
  };

  // Filter professionals according to category, type, price, and search keywords
  const filteredProfessionals = professionals.filter(p => {
    const resolvedType = resolveProfessionalType(p.professionalType || p.role);
    const resolvedCategory = p.careCategory || resolveCareCategory(resolvedType);

    if (categoryFilter !== 'all' && resolvedCategory !== categoryFilter) {
      return false;
    }

    // Specific professional type filter
    if (profTypeFilter !== 'all' && resolvedType !== profTypeFilter) {
      return false;
    }

    // Social Care filter
    if (onlySocialFilter) {
      const hasSocialSlot = storage.getAvailabilitySlots(p.id).some(s => s.isSocial && s.isActive);
      if (!hasSocialSlot) return false;
    }

    // Availability status filter
    if (onlyAcceptingFilter && !isProfessionalAcceptingPatients(p)) {
      return false;
    }

    // Price
    if (p.hourlyRate && p.hourlyRate > maxPrice) {
      return false;
    }

    // Keyword search
    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      const typeMeta = PROFESSIONAL_TYPES_CONFIG[resolvedType];
      const matchesTypeLabel = typeMeta.label.toLowerCase().includes(term) || typeMeta.pluralLabel.toLowerCase().includes(term);
      const matchesName = p.name.toLowerCase().includes(term);
      const matchesBio = p.bio?.toLowerCase().includes(term);
      const matchesClinic = p.ministryOrChurch?.toLowerCase().includes(term);
      const matchesReg = p.registrationNumber?.toLowerCase().includes(term) || p.crp?.toLowerCase().includes(term);
      const matchesApproach = p.approaches?.some(a => a.toLowerCase().includes(term));
      const matchesClinicalTag = p.clinicalTags?.some(t => t.toLowerCase().includes(term));
      if (!matchesTypeLabel && !matchesName && !matchesBio && !matchesClinic && !matchesReg && !matchesApproach && !matchesClinicalTag) {
        return false;
      }
    }

    return true;
  }).sort((a, b) => {
    const aAccepting = isProfessionalAcceptingPatients(a);
    const bAccepting = isProfessionalAcceptingPatients(b);
    if (aAccepting !== bAccepting) {
      return aAccepting ? -1 : 1;
    }
    if (user && user.patientProfile) {
      return calculateMatchScore(b, user).score - calculateMatchScore(a, user).score;
    }
    return 0;
  });

  const acceptingProfessionalsCount = filteredProfessionals.filter(p => isProfessionalAcceptingPatients(p)).length;

  const todayStr = getLocalDateYYYYMMDD();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
      {/* Top Banner */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 md:p-8 shadow-xs flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 transition-colors duration-200 min-w-0 max-w-full overflow-hidden">
        <div className="min-w-0">
          <span className="text-xs font-bold text-teal-800 dark:text-teal-400 uppercase tracking-wider block mb-1">
            Reabilitação Física, Movimento & Saúde Integrada
          </span>
          <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            Olá, {user ? user.name.split(' ')[0] : 'Visitante'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xl">
            Encontre especialistas em <strong>fisioterapia, quiropraxia, osteopatia, terapia ocupacional, acupuntura, podologia, fonoaudiologia e massoterapia</strong> ou programas de <strong>personal training, fisiologia, nutrição, avaliação física e yoga</strong>.
          </p>
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-semibold self-stretch lg:self-auto overflow-x-auto min-w-0 max-w-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <button
            onClick={() => setCurrentTab('catalog')}
            className={`px-4 py-2 rounded-lg transition-all whitespace-nowrap ${
              currentTab === 'catalog' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Encontrar Especialista
          </button>
          <button
            onClick={() => setCurrentTab('appointments')}
            className={`px-4 py-2 rounded-lg transition-all whitespace-nowrap ${
              currentTab === 'appointments' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Minhas Sessões ({appointments.length})
          </button>
          <button
            onClick={() => setCurrentTab('patient_forms')}
            className={`px-4 py-2 rounded-lg transition-all whitespace-nowrap flex items-center gap-1.5 ${
              currentTab === 'patient_forms' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>Meus Questionários</span>
            {pendingFormsCount > 0 && (
              <span className="px-1.5 py-0.2 bg-amber-400 text-slate-900 rounded-full text-[10px] font-black">
                {pendingFormsCount}
              </span>
            )}
          </button>
          <button
            onClick={() => setCurrentTab('patient_records')}
            className={`px-4 py-2 rounded-lg transition-all whitespace-nowrap ${
              currentTab === 'patient_records' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Orientações de Cuidado
          </button>
          <button
            onClick={() => setCurrentTab('mood_tracker')}
            className={`px-4 py-2 rounded-lg transition-all whitespace-nowrap flex items-center gap-1.5 ${
              currentTab === 'mood_tracker' ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs font-bold' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Smile className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>Diário de Recuperação</span>
          </button>
        </div>
      </div>


      {/* Daily Mood Quick Check for logged in patient */}
      {user && currentTab === 'catalog' && (
        <DailyMoodQuickCheck
          patientId={user.id}
          patientName={user.name.split(' ')[0]}
          onOpenLogModal={() => setCurrentTab('mood_tracker')}
        />
      )}

      {/* Patient Matching Profile Banner */}
      {user && (
        <div className="bg-gradient-to-r from-teal-50 to-slate-50 dark:from-teal-950/40 dark:to-slate-900 border border-teal-200/80 dark:border-teal-800/60 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-700 dark:bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-2xs">
              <Sparkles className="w-5 h-5 text-teal-200" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm font-bold text-teal-950 dark:text-teal-200">
                  {user.patientProfile ? 'Perfil de Acolhimento & Matching Ativo' : 'Complete seu Perfil de Acolhimento'}
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 dark:bg-teal-900/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-700">
                  {user.patientProfile ? 'Compatibilidade Ativa' : 'Recomendado'}
                </span>
              </div>
              <p className="text-xs text-teal-900/80 dark:text-teal-300/80 mt-0.5 max-w-2xl leading-relaxed">
                {user.patientProfile
                  ? `Seu contexto (${user.patientProfile.reasonsForCare.length} queixa(s) informadas) está sendo utilizado para sugerir seu perfil aos profissionais com vivência pessoal e abordagem compatíveis.`
                  : 'Informe os motivos da sua busca, sua faixa etária e vivência familiar para ser sugerido aos profissionais que têm o perfil exato para acolher sua história.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMatchingModalOpen(true)}
            className="px-4 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-xl shadow-xs transition-colors whitespace-nowrap self-stretch sm:self-auto flex items-center justify-center gap-2"
          >
            {user.patientProfile ? (
              <>
                <Edit3 className="w-3.5 h-3.5" />
                <span>Atualizar Meu Perfil</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Preencher Agora</span>
              </>
            )}
          </button>
        </div>
      )}

      {bookingSuccessMsg && (
        <div className="flex items-center gap-2 p-4 text-sm text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl shadow-xs">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-medium">{bookingSuccessMsg}</span>
        </div>
      )}

      {/* Tab 1: Catálogo de Profissionais */}
      {currentTab === 'catalog' && (
        <div className="space-y-6">
          {/* Main Category Segmentation */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4 transition-colors duration-200">
            <div>
              <span className="text-xs font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider block mb-2">
                O que você está buscando hoje?
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Option 1: Todos */}
                <button
                  onClick={() => {
                    setCategoryFilter('all');
                    setProfTypeFilter('all');
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    categoryFilter === 'all'
                      ? 'border-teal-700 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/60 text-teal-950 dark:text-teal-200 ring-1 ring-teal-700 dark:ring-teal-500 font-semibold shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Heart className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <span className="font-bold text-xs sm:text-sm">Todos os Especialistas</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Ver todos os profissionais cadastrados na plataforma.
                  </p>
                </button>

                {/* Option 2: Reabilitação & Terapias Clínicas */}
                <button
                  onClick={() => {
                    setCategoryFilter('rehabilitation');
                    if (profTypeFilter !== 'all' && resolveCareCategory(profTypeFilter) !== 'rehabilitation') {
                      setProfTypeFilter('all');
                    }
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    categoryFilter === 'rehabilitation'
                      ? 'border-teal-700 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/60 text-teal-950 dark:text-teal-200 ring-1 ring-teal-700 dark:ring-teal-500 font-semibold shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Activity className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <span className="font-bold text-xs sm:text-sm">Reabilitação & Terapias Clínicas</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Fisioterapeutas, Quiropraxistas, Osteopatas, T.O., Massoterapeutas, Acupunturistas, Podólogos e Fonoaudiólogos.
                  </p>
                </button>

                {/* Option 3: Movimento, Nutrição & Performance */}
                <button
                  onClick={() => {
                    setCategoryFilter('wellness');
                    if (profTypeFilter !== 'all' && resolveCareCategory(profTypeFilter) !== 'wellness') {
                      setProfTypeFilter('all');
                    }
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    categoryFilter === 'wellness'
                      ? 'border-teal-700 dark:border-teal-500 bg-teal-50/70 dark:bg-teal-950/60 text-teal-950 dark:text-teal-200 ring-1 ring-teal-700 dark:ring-teal-500 font-semibold shadow-xs'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Dumbbell className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    <span className="font-bold text-xs sm:text-sm">Movimento, Nutrição & Yoga</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    Personal Trainers, Fisiologistas, Nutricionistas, Avaliadores Físicos e Instrutores de Yoga.
                  </p>
                </button>
              </div>
            </div>

            {/* Sub-Filters: Type of Professional, Keyword Search, Max Price */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
              {/* Search input */}
              <div className="md:col-span-5 relative">
                <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-400 dark:text-slate-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nome, especialidade, clínica ou queixa (ex: lombar, pilates, nutrição)..."
                  className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-hidden focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
                />
              </div>

              {/* Sub-Type Filter Dropdown */}
              <div className="md:col-span-4">
                <select
                  value={profTypeFilter}
                  onChange={e => setProfTypeFilter(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-600 dark:focus:ring-teal-400"
                >
                  <option value="all" className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    Todas as 13 Especialidades
                  </option>
                  {PROFESSIONAL_TYPES_ORDER.filter(
                    t => categoryFilter === 'all' || PROFESSIONAL_TYPES_CONFIG[t].category === categoryFilter
                  ).map(t => {
                    const cfg = PROFESSIONAL_TYPES_CONFIG[t];
                    return (
                      <option
                        key={t}
                        value={t}
                        className="bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                      >
                        {cfg.pluralLabel} ({cfg.credentialShort})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Price Filter Slider & Social Toggle */}
              <div className="md:col-span-3 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 mb-1">
                  <span>Até R$ {maxPrice},00</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={350}
                  step={10}
                  value={maxPrice}
                  onChange={e => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-teal-700 dark:accent-teal-500 cursor-pointer"
                />
              </div>
            </div>

            {/* Social Care & Accepting New Patients Filter Toggles */}
            <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setOnlyAcceptingFilter(!onlyAcceptingFilter)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    onlyAcceptingFilter
                      ? 'bg-teal-700 text-white border-teal-800 shadow-2xs'
                      : 'bg-teal-50/70 dark:bg-teal-950/60 text-teal-900 dark:text-teal-300 border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Somente aceitando novos pacientes</span>
                  {onlyAcceptingFilter && <CheckCircle2 className="w-3.5 h-3.5 ml-1" />}
                </button>

                <button
                  type="button"
                  onClick={() => setOnlySocialFilter(!onlySocialFilter)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border ${
                    onlySocialFilter
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-2xs'
                      : 'bg-emerald-50/70 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                  }`}
                >
                  <HeartHandshake className="w-3.5 h-3.5" />
                  <span>Filtrar vagas de Atendimento Social</span>
                  {onlySocialFilter && <CheckCircle2 className="w-3.5 h-3.5 ml-1" />}
                </button>
              </div>

              <span className="text-[11px] text-slate-400 dark:text-slate-500">
                Atendimento social voltado ao acolhimento acessível de pessoas em vulnerabilidade.
              </span>
            </div>
          </div>

          {/* Active filter count banner */}
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 px-1 flex-wrap gap-2">
            <span>
              Exibindo <strong>{filteredProfessionals.length}</strong> {filteredProfessionals.length === 1 ? 'profissional' : 'profissionais'}
              {' '}({acceptingProfessionalsCount} aceitando novos pacientes)
              {onlySocialFilter && ' · com vagas sociais ativas'}
            </span>
            {(categoryFilter !== 'all' || profTypeFilter !== 'all' || searchTerm || maxPrice < 300 || onlySocialFilter || onlyAcceptingFilter) && (
              <button
                onClick={() => {
                  setCategoryFilter('all');
                  setProfTypeFilter('all');
                  setSearchTerm('');
                  setMaxPrice(300);
                  setOnlySocialFilter(false);
                  setOnlyAcceptingFilter(false);
                }}
                className="text-teal-700 dark:text-teal-400 hover:underline font-semibold"
              >
                Limpar filtros
              </button>
            )}
          </div>

          {/* List of Professional Cards */}
          <div ref={catalogListRef} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProfessionals.map(prof => (
              <ProfessionalSearchCard
                key={prof.id}
                professional={prof}
                patientUser={user}
                onViewProfile={onViewProfessionalProfile}
                onBook={selectedProf => {
                  if (!user) {
                    if (onRequireAuthForBooking) {
                      onRequireAuthForBooking(selectedProf);
                    } else {
                      onOpenAuth();
                    }
                  } else {
                    setSelectedProfessionalForBooking(selectedProf);
                  }
                }}
              />
            ))}
          </div>

          {filteredProfessionals.length === 0 && (
            <div className="py-16 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
              <Search className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Nenhum profissional encontrado com os filtros atuais</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1">Tente alternar para outra categoria ou redefinir a busca.</p>
              <button
                onClick={() => {
                  setCategoryFilter('all');
                  setProfTypeFilter('all');
                  setSearchTerm('');
                  setMaxPrice(300);
                  setOnlySocialFilter(false);
                  setOnlyAcceptingFilter(false);
                }}
                className="mt-3 px-4 py-2 text-xs font-semibold text-teal-700 hover:underline"
              >
                Limpar todos os filtros
              </button>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Minhas Consultas */}
      {currentTab === 'appointments' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-6 transition-colors duration-200">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Minhas Sessões e Avaliações Agendadas
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Acompanhe suas sessões presenciais na clínica ou em Home Care e visualize seu histórico de reabilitação, nutrição e movimento.
              </p>
            </div>
          </div>

          {user && invites.filter(i => i.status === 'pending').length > 0 && (
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-800 dark:text-teal-300 flex items-center gap-1.5">
                <HeartHandshake className="w-4 h-4" />
                Convites de Acompanhamento Recebidos ({invites.filter(i => i.status === 'pending').length})
              </h3>
              {invites
                .filter(i => i.status === 'pending')
                .map(inv => (
                  <div
                    key={inv.id}
                    className="p-4 rounded-xl border border-teal-200 dark:border-teal-800 bg-teal-50/70 dark:bg-teal-950/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {inv.professionalName}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        "{inv.message}"
                      </p>
                      {(inv.proposedDate || inv.proposedTime) && (
                        <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-300">
                          Sugestão de horário: {inv.proposedDate ? formatDateBR(inv.proposedDate) : ''}{' '}
                          {inv.proposedTime || ''}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          await storage.updatePatientInviteStatus(inv.id, 'accepted');
                          const prof = professionals.find(p => p.id === inv.professionalId);
                          if (prof) setSelectedProfessionalForBooking(prof);
                        }}
                        className="px-3.5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors"
                      >
                        Aceitar e Agendar
                      </button>
                      <button
                        type="button"
                        onClick={() => storage.updatePatientInviteStatus(inv.id, 'declined')}
                        className="px-3 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-lg transition-colors"
                      >
                        Recusar
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}

          {!user ? (
            <div className="py-12 text-center">
              <UserCheck className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Acesse sua conta para ver suas sessões</p>
              <button
                onClick={onOpenAuth}
                className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg shadow-xs"
              >
                Fazer Login
              </button>
            </div>
          ) : appointments.length === 0 ? (
            <div className="py-16 text-center">
              <Calendar className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Você ainda não tem sessões agendadas</p>
              <p className="text-xs text-slate-400 dark:text-slate-500 mt-1 max-w-sm mx-auto mb-4">
                Encontre o profissional ideal para a sua necessidade (fisioterapeuta, quiropraxista, personal trainer, nutricionista e mais) e agende seu horário com segurança.
              </p>
              <button
                onClick={() => setCurrentTab('catalog')}
                className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg shadow-xs"
              >
                Ver Especialistas Disponíveis
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {appointments.map(apt => {
                const isToday = apt.date === todayStr;

                return (
                  <div
                    key={apt.id}
                    className={`p-5 rounded-xl border transition-all ${
                      isToday && apt.status === 'scheduled'
                        ? 'bg-teal-50/50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-800 shadow-xs'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-4">
                        {apt.psychologistAvatar ? (
                          <img
                            src={apt.psychologistAvatar}
                            alt={apt.psychologistName}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-xl object-cover border border-slate-200 dark:border-slate-700"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-xl bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 font-bold flex items-center justify-center text-sm">
                            {apt.psychologistName.charAt(0)}
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-bold text-slate-900 dark:text-white">
                              {apt.psychologistName}
                            </span>
                            {apt.psychologistCrp && (
                              <span className="text-xs text-teal-800 dark:text-teal-300 font-medium">
                                {apt.psychologistCrp}
                              </span>
                            )}
                            <span
                              className={`text-[10px] font-semibold px-2 py-0.5 rounded ${
                                apt.status === 'scheduled'
                                  ? 'bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300'
                                  : 'bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300'
                              }`}
                            >
                              {apt.status === 'scheduled' ? 'Agendada' : 'Realizada'}
                            </span>
                            {apt.isSocial && (
                              <span className="text-[10px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded inline-flex items-center gap-1 shadow-2xs">
                                <HeartHandshake className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>
                                  Atendimento Social{apt.socialRate !== undefined ? ` (R$ ${apt.socialRate})` : ''}
                                </span>
                              </span>
                            )}
                            {apt.isHomeCare ? (
                              <span className="text-[10px] font-bold bg-sky-50 dark:bg-sky-950/60 text-sky-900 dark:text-sky-300 border border-sky-200 dark:border-sky-800 px-2 py-0.5 rounded inline-flex items-center gap-1 shadow-2xs">
                                <Home className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                                <span>Home Care</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 px-2 py-0.5 rounded inline-flex items-center gap-1">
                                <Building2 className="w-3 h-3 text-teal-700 dark:text-teal-400" />
                                <span>Na clínica</span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
                            <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                              <Calendar className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                              {formatDateBR(apt.date)}
                            </span>
                            <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-200">
                              <Clock className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                              {apt.time} às {apt.endTime}
                            </span>
                          </div>

                          {apt.isHomeCare && apt.homeCareAddress && (
                            <div className="flex items-start gap-1.5 text-xs text-sky-900 dark:text-sky-200 bg-sky-50 dark:bg-sky-950/40 p-2 rounded-lg border border-sky-200 dark:border-sky-800 mt-2">
                              <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                              <span>
                                <strong>Endereço Home Care:</strong> {apt.homeCareAddress}
                              </span>
                            </div>
                          )}

                          {apt.notesFromPatient && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                              Sua demanda inicial: "{apt.notesFromPatient}"
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Modality indicator */}
                      <div className="flex items-center gap-2 flex-wrap self-end sm:self-center">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border ${
                            apt.isHomeCare
                              ? 'bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-800'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {apt.isHomeCare ? (
                            <>
                              <Home className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                              Atendimento em Domicílio
                            </>
                          ) : (
                            <>
                              <Building2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                              Na clínica do profissional
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab: Meus Questionários e Acompanhamento */}
      {currentTab === 'patient_forms' && (
        !user ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center shadow-xs">
            <UserCheck className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Acesse sua conta para responder e acompanhar seus formulários clínicos
            </p>
            <button
              onClick={onOpenAuth}
              className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg shadow-xs"
            >
              Fazer Login
            </button>
          </div>
        ) : (
          <PatientFormList
            patientId={user.id}
            patientName={user.name}
            patientEmail={user.email}
          />
        )
      )}

      {/* Tab 3: Orientações & Apoio */}
      {currentTab === 'patient_records' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card: Como escolher entre Reabilitação Clínica e Movimento & Nutrição */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <Shield className="w-5 h-5 text-teal-700 dark:text-teal-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Qual Área de Cuidado Escolher?
              </h3>
            </div>
            <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              <div className="p-3 bg-teal-50/60 dark:bg-teal-950/50 rounded-xl border border-teal-100 dark:border-teal-800/80">
                <strong className="text-teal-950 dark:text-teal-200 font-bold block mb-1">
                  Reabilitação & Terapias Clínicas:
                </strong>
                <p>
                  Indicada para tratamento de dores na coluna, lesões ortopédicas, pós-operatório, ergonomia, acupuntura, podologia clínica, motricidade orofacial e terapia manual com fisioterapeutas (CREFITO), quiropraxistas, osteopatas, terapeutas ocupacionais, fonoaudiólogos (CRFa), massoterapeutas e podólogos.
                </p>
              </div>

              <div className="p-3 bg-teal-50/60 dark:bg-teal-950/50 rounded-xl border border-teal-100 dark:border-teal-800/80">
                <strong className="text-teal-950 dark:text-teal-200 font-bold block mb-1">
                  Movimento, Nutrição & Performance:
                </strong>
                <p>
                  Indicado para condicionamento físico, prescrição de treinos, composição corporal, plano alimentar esportivo e mobilidade com personal trainers (CREF), fisiologistas, nutricionistas (CRN), avaliadores físicos e instrutores de yoga.
                </p>
              </div>
            </div>
          </div>

          {/* Card: Canais de Apoio Emergencial */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <PhoneCall className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Canais de Urgência e Emergência
              </h3>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Atendimentos presenciais, Home Care e sessões de reabilitação não substituem pronto-atendimento hospitalar em situações de trauma agudo, dor torácica, perda súbita de força ou risco imediato.
            </p>
            <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 space-y-1.5">
              <div className="font-bold flex items-center justify-between">
                <span>SAMU - Serviço de Atendimento Móvel de Urgência</span>
                <span className="text-sm font-extrabold text-rose-700 dark:text-rose-400">Ligue 192</span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                Emergências médicas, quedas graves, fraturas e urgências cardiorrespiratórias.
              </p>
            </div>
            <div className="p-3 bg-amber-50 dark:bg-amber-950/50 rounded-xl border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200">
              <span><strong>Bombeiros:</strong> Ligue 193 · <strong>CVV (Apoio Emocional):</strong> Ligue 188 (24h gratuito).</span>
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Diário de Recuperação, Dor & Bem-Estar */}
      {currentTab === 'mood_tracker' && (
        !user ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center shadow-xs">
            <UserCheck className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              Acesse sua conta para registrar e acompanhar seu diário de recuperação e dor
            </p>
            <button
              onClick={onOpenAuth}
              className="mt-3 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg shadow-xs"
            >
              Fazer Login
            </button>
          </div>
        ) : (
          <PatientMoodTrackerView
            patientId={user.id}
            patientName={user.name.split(' ')[0] || user.name}
          />
        )
      )}

      {/* Modal de Agendamento */}
      {selectedProfessionalForBooking && (
        <BookingModal
          isOpen={!!selectedProfessionalForBooking}
          onClose={() => setSelectedProfessionalForBooking(null)}
          psychologist={selectedProfessionalForBooking}
          onBookingSuccess={handleBookingSuccess}
          onOpenAuth={onOpenAuth}
        />
      )}

      {/* Modal de Acolhimento & Matching do Paciente */}
      <PatientMatchingModal
        isOpen={isMatchingModalOpen}
        onClose={() => setIsMatchingModalOpen(false)}
      />
    </div>
  );
};
