import React, { useState, useEffect, useMemo } from 'react';
import {
  User,
  ProfessionalType,
  PROFESSIONAL_TYPES_CONFIG,
  resolveProfessionalType,
  resolveCareCategory,
  ONLINE_CARE_TOOL_OPTIONS,
  PatientTestimonial,
  Appointment,
  AvailabilitySlot,
  isProfessionalAcceptingPatients,
  resolveMinAdvanceHours,
} from '../types';
import { ClinicUnit } from '../types/clinicUnit';
import { storage } from '../services/storage';
import { clinicUnitStorage } from '../services/clinicUnitStorage';
import {
  resolveCoordinatesFromCep,
  generateNavigationLinks,
  Coordinates,
} from '../services/clinicMapService';
import { buildNinePhotoGallery } from '../data/professionalGalleryPresets';
import { maskCEP } from '../utils/maskUtils';
import {
  formatDateBR,
  addLocalDaysYYYYMMDD,
  isSlotAllowedByMinAdvance,
  formatMinAdvanceLabel,
} from '../utils/dateUtils';
import { ClinicMapView } from './clinicUnit/ClinicMapView';
import { BookingModal } from './BookingModal';
import {
  ArrowLeft,
  Share2,
  Check,
  Edit3,
  Brain,
  Leaf,
  Compass,
  BookOpen,
  MapPin,
  Clock,
  Calendar,
  Star,
  Award,
  GraduationCap,
  ShieldCheck,
  Video,
  FileText,
  Smile,
  MessageSquare,
  Lock,
  Sparkles,
  HeartHandshake,
  Building2,
  Navigation,
  Car,
  X,
  ChevronLeft,
  ChevronRight,
  Home,
  Image as ImageIcon,
  Quote,
  UserCheck,
  Send,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Maximize2,
  Activity,
} from 'lucide-react';

interface PublicProfessionalProfileProps {
  professionalId: string;
  currentUser: User | null;
  autoOpenBooking?: boolean;
  preselectedSlot?: { date?: string; time?: string } | null;
  onConsumeAutoOpenBooking?: () => void;
  onBackToCatalog: () => void;
  onRequireLogin: (
    action: 'book' | 'testimonial',
    slot?: { date?: string; time?: string }
  ) => void;
  onEditOwnProfile?: () => void;
  onBookingCompleted?: () => void;
}

const GALLERY_CATEGORY_LABELS: Record<string, string> = {
  consultorio: 'Consultório',
  teleconsulta: 'Atendimento',
  recepcao: 'Recepção',
  certificacao: 'Formação & Acervo',
  ambiente: 'Ambiente',
  outro: 'Espaço',
};

function formatAuthorDisplayName(fullName: string, useInitials?: boolean): string {
  const clean = (fullName || 'Paciente').trim();
  if (!useInitials) return clean;
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return `${parts[0].charAt(0).toUpperCase()}.`;
  return `${parts[0].charAt(0).toUpperCase()}. ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

export const PublicProfessionalProfile: React.FC<PublicProfessionalProfileProps> = ({
  professionalId,
  currentUser,
  autoOpenBooking = false,
  preselectedSlot = null,
  onConsumeAutoOpenBooking,
  onBackToCatalog,
  onRequireLogin,
  onEditOwnProfile,
  onBookingCompleted,
}) => {
  const [professional, setProfessional] = useState<User | null>(() =>
    storage.getUserById(professionalId) || null
  );
  const [isLoadingProf, setIsLoadingProf] = useState<boolean>(
    () => !storage.getUserById(professionalId)
  );
  const [linkedUnit, setLinkedUnit] = useState<ClinicUnit | null>(null);
  const [slots, setSlots] = useState<AvailabilitySlot[]>(() =>
    storage.getAvailabilitySlots(professionalId)
  );
  const [appointments, setAppointments] = useState<Appointment[]>(() =>
    storage.getAppointments(professionalId, 'psychologist')
  );
  const [testimonials, setTestimonials] = useState<PatientTestimonial[]>(() =>
    storage.getTestimonials(professionalId)
  );

  // Interactive UI states
  const [copiedLink, setCopiedLink] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [portraitLightboxOpen, setPortraitLightboxOpen] = useState(false);

  // Schedule & Booking states
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const minAdvanceHours = resolveMinAdvanceHours(professional?.minAdvanceHours);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  const upcomingDays = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 15 }, (_, i) => {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      return {
        dateStr: addLocalDaysYYYYMMDD(i, today),
        dayOfWeek: d.getDay(),
        dayName: i === 0 ? 'Hoje' : d.toLocaleDateString('pt-BR', { weekday: 'short' }),
        dateFormatted: d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      };
    });
  }, []);

  const [selectedDate, setSelectedDate] = useState<string>(
    () => preselectedSlot?.date || upcomingDays[0].dateStr
  );
  const [selectedTime, setSelectedTime] = useState<string>(
    () => preselectedSlot?.time || ''
  );
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [bookingSuccessBanner, setBookingSuccessBanner] = useState<string | null>(null);

  // Testimonial Form states
  const [newRating, setNewRating] = useState<number>(5);
  const [newComment, setNewComment] = useState('');
  const [newCareType, setNewCareType] = useState('Avaliação e Atendimento Clínico');
  const [useInitialsOnly, setUseInitialsOnly] = useState(false);
  const [isSubmittingTestimonial, setIsSubmittingTestimonial] = useState(false);
  const [testimonialFeedback, setTestimonialFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Custom in-person location resolved coordinates
  const [customCoords, setCustomCoords] = useState<Coordinates | null>(null);

  // Load professional, clinic unit, and testimonials on mount or ID change
  useEffect(() => {
    let active = true;
    setFailedImages({});
    setLightboxIndex(null);

    const cached = storage.getUserById(professionalId);
    if (cached) {
      setProfessional(cached);
      setIsLoadingProf(false);
    } else {
      setIsLoadingProf(true);
      storage
        .fetchPublicProfessionalById(professionalId)
        .then(pub => pub || (currentUser ? storage.fetchUserByIdFromFirestore(professionalId) : null))
        .then(fetched => {
          if (!active) return;
          setProfessional(fetched);
          setIsLoadingProf(false);
        });
    }

    storage.fetchTestimonialsByProfessional(professionalId).then(list => {
      if (active) setTestimonials(list);
    });

    const unsub = storage.subscribe(() => {
      if (!active) return;
      const latest = storage.getUserById(professionalId);
      if (latest) {
        setProfessional(latest);
        setIsLoadingProf(false);
      }
      setSlots(storage.getAvailabilitySlots(professionalId));
      setAppointments(storage.getAppointments(professionalId, 'psychologist'));
      setTestimonials(storage.getTestimonials(professionalId));
    });

    return () => {
      active = false;
      unsub();
    };
  }, [professionalId]);

  // Resolve linked ClinicUnit if professional has clinicUnitId or embedded clinicUnit
  useEffect(() => {
    let active = true;
    if (!professional) {
      setLinkedUnit(null);
      return;
    }
    if (professional.clinicUnit) {
      setLinkedUnit(professional.clinicUnit);
      return;
    }
    if (professional.clinicUnitId) {
      const localUnit = clinicUnitStorage.getClinicUnitById(professional.clinicUnitId);
      if (localUnit) {
        setLinkedUnit(localUnit);
        return;
      }
      clinicUnitStorage.fetchClinicUnitsFromFirestore().then(units => {
        if (!active) return;
        const found = units.find(u => u.id === professional.clinicUnitId) || null;
        setLinkedUnit(found);
      });
    } else {
      setLinkedUnit(null);
    }
    return () => {
      active = false;
    };
  }, [professional]);

  // Resolve coordinates for custom in-person location fallback
  useEffect(() => {
    let active = true;
    const loc = professional?.inPersonLocation;
    if (!linkedUnit && loc?.enabled && (loc.zipCode || (loc.street && loc.city))) {
      if (loc.coordinates?.lat && loc.coordinates?.lng) {
        setCustomCoords(loc.coordinates);
        return;
      }
      resolveCoordinatesFromCep(loc.zipCode || '', {
        street: loc.street,
        city: loc.city,
        state: loc.state,
      }).then(coords => {
        if (active) setCustomCoords(coords);
      });
    } else {
      setCustomCoords(null);
    }
    return () => {
      active = false;
    };
  }, [professional?.inPersonLocation, linkedUnit]);

  // Auto-open BookingModal when returning from /login with pending booking intent
  useEffect(() => {
    if (autoOpenBooking && currentUser && professional) {
      if (preselectedSlot?.date) {
        setSelectedDate(preselectedSlot.date);
      }
      if (preselectedSlot?.time) {
        setSelectedTime(preselectedSlot.time);
      }
      setBookingModalOpen(true);
      onConsumeAutoOpenBooking?.();
    }
  }, [autoOpenBooking, currentUser, professional, preselectedSlot, onConsumeAutoOpenBooking]);

  // Lightbox keyboard navigation
  const galleryPhotos = useMemo(
    () => buildNinePhotoGallery(professional?.galleryPhotos, linkedUnit?.photos),
    [professional?.galleryPhotos, linkedUnit?.photos]
  );

  useEffect(() => {
    if (!portraitLightboxOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPortraitLightboxOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [portraitLightboxOpen]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxIndex(prev => (prev === null ? null : (prev + 1) % galleryPhotos.length));
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex(prev =>
          prev === null ? null : (prev - 1 + galleryPhotos.length) % galleryPhotos.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, galleryPhotos.length]);

  // Helper to compute active slots for any given day (filtered by minimum advance notice)
  const getDayRawActiveSlotsCount = (dateStr: string, dayOfWeek: number) =>
    slots.filter(s => {
      if (!s.isActive) return false;
      if (s.dayOfWeek !== dayOfWeek) return false;
      if (s.startDate && dateStr < s.startDate) return false;
      if (s.endDate && dateStr > s.endDate) return false;
      return true;
    }).length;

  const getOpenSlotsForDay = (dateStr: string, dayOfWeek: number) => {
    const nowDate = new Date(nowMs);
    const activeSlots = slots.filter(s => {
      if (!s.isActive) return false;
      if (s.dayOfWeek !== dayOfWeek) return false;
      if (s.startDate && dateStr < s.startDate) return false;
      if (s.endDate && dateStr > s.endDate) return false;
      return isSlotAllowedByMinAdvance(dateStr, s.startTime, minAdvanceHours, nowDate);
    });

    const bookedTimes = new Set(
      appointments
        .filter(a => a.date === dateStr && a.status !== 'cancelled')
        .map(a => a.time)
    );

    return activeSlots
      .map(s => ({
        ...s,
        isBooked: bookedTimes.has(s.startTime),
      }))
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
  };

  // Auto-select first day with available open slots on initial load if no preselected slot
  useEffect(() => {
    if (preselectedSlot?.date) return;
    const firstWithOpen = upcomingDays.find(day =>
      getOpenSlotsForDay(day.dateStr, day.dayOfWeek).some(s => !s.isBooked)
    );
    if (firstWithOpen) {
      setSelectedDate(firstWithOpen.dateStr);
    }
  }, [slots.length, appointments.length, upcomingDays, preselectedSlot?.date, minAdvanceHours]);

  // Clear selectedTime if it expired due to minimum advance notice while page remained open
  useEffect(() => {
    if (!selectedTime) return;
    if (!isSlotAllowedByMinAdvance(selectedDate, selectedTime, minAdvanceHours, new Date(nowMs))) {
      setSelectedTime('');
    }
  }, [nowMs, selectedDate, selectedTime, minAdvanceHours]);

  const selectedDayObj =
    upcomingDays.find(d => d.dateStr === selectedDate) || upcomingDays[0];
  const daySlots = getOpenSlotsForDay(selectedDayObj.dateStr, selectedDayObj.dayOfWeek);
  const hasFilteredByAdvance =
    getDayRawActiveSlotsCount(selectedDayObj.dateStr, selectedDayObj.dayOfWeek) > daySlots.length;
  const selectedSlotObj = daySlots.find(s => s.startTime === selectedTime && !s.isBooked);
  const hasSocialSlots = slots.some(s => s.isActive && s.isSocial);

  const handleCopyPublicLink = () => {
    const url = `${window.location.origin}/profissional/${professionalId}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleAgendarClick = () => {
    if (!currentUser) {
      onRequireLogin('book', {
        date: selectedDate,
        time: selectedTime || undefined,
      });
      return;
    }
    setBookingModalOpen(true);
  };

  const handleSubmitTestimonial = async (e: React.FormEvent) => {
    e.preventDefault();
    setTestimonialFeedback(null);

    if (!currentUser) {
      onRequireLogin('testimonial');
      return;
    }

    if (newComment.trim().length < 10) {
      setTestimonialFeedback({
        type: 'error',
        message: 'Escreva um depoimento com pelo menos 10 caracteres.',
      });
      return;
    }

    setIsSubmittingTestimonial(true);
    try {
      await storage.addTestimonial({
        professionalId: professionalId,
        patientId: currentUser.id,
        patientName: currentUser.name,
        isAnonymousInitials: useInitialsOnly,
        rating: newRating,
        comment: newComment.trim(),
        careType: newCareType.trim() || 'Atendimento Clínico',
      });
      setNewComment('');
      setNewRating(5);
      setTestimonialFeedback({
        type: 'success',
        message: 'Seu depoimento foi publicado com sucesso!',
      });
    } catch (err) {
      setTestimonialFeedback({
        type: 'error',
        message: 'Não foi possível enviar o depoimento. Tente novamente.',
      });
    } finally {
      setIsSubmittingTestimonial(false);
    }
  };

  if (isLoadingProf) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="animate-pulse space-y-6">
          <div className="h-8 w-48 bg-slate-200 dark:bg-slate-800 rounded-xl" />
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8 space-y-6">
              <div className="h-44 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800" />
              <div className="grid grid-cols-3 gap-3">
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="aspect-[4/3] bg-slate-200 dark:bg-slate-800 rounded-xl"
                  />
                ))}
              </div>
            </div>
            <div className="lg:col-span-4 h-96 bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800" />
          </div>
        </div>
      </div>
    );
  }

  if (!professional || professional.role === 'patient') {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center">
        <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-8 shadow-xs space-y-4">
          <AlertCircle className="w-10 h-10 text-amber-500 mx-auto" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            Profissional não encontrado
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            O perfil público solicitado não está disponível ou foi removido do catálogo.
          </p>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Ver Especialistas Disponíveis</span>
          </button>
        </div>
      </div>
    );
  }

  const pType: ProfessionalType = resolveProfessionalType(
    professional.professionalType || professional.role
  );
  const profConfig = PROFESSIONAL_TYPES_CONFIG[pType] || PROFESSIONAL_TYPES_CONFIG.physiotherapist;
  const careCategory = resolveCareCategory(pType);
  const isAccepting = isProfessionalAcceptingPatients(professional);
  const isOwnProfile = currentUser?.id === professional.id;
  const sessionFee = professional.hourlyRate ?? profConfig.defaultRate;

  const getTypeIcon = () =>
    careCategory === 'rehabilitation' ? (
      <Activity className="w-4 h-4 text-teal-700 dark:text-teal-400" />
    ) : (
      <Sparkles className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
    );

  // Resolved digital follow-up tools
  const activeToolIds =
    professional.onlineTools && professional.onlineTools.length > 0
      ? professional.onlineTools
      : [
          'clinical_forms',
          'mood_tracker',
          'encrypted_pep',
          'therapeutic_exercises',
        ];
  const activeStandardTools = ONLINE_CARE_TOOL_OPTIONS.filter(opt =>
    activeToolIds.includes(opt.id)
  );
  const customOnlineTools = professional.customOnlineTools || [];

  // Formations & specializations
  const formationsList =
    professional.formations?.length
      ? professional.formations
      : professional.professionalProfile?.formations || [];
  const specializationsList =
    professional.specializations?.length
      ? professional.specializations
      : professional.professionalProfile?.specializations || [];
  const approachesList = professional.approaches || [];
  const clinicalTagsList = professional.clinicalTags || [];
  const referencesList = professional.professionalReferences || [];

  // Testimonial stats
  const avgRating =
    testimonials.length > 0
      ? (testimonials.reduce((sum, t) => sum + t.rating, 0) / testimonials.length).toFixed(1)
      : null;

  // Custom in-person location helpers
  const customLocation = professional.inPersonLocation;
  const hasCustomInPerson = Boolean(
    !linkedUnit && customLocation?.enabled && (customLocation.street || customLocation.city)
  );
  const customNavLinks = hasCustomInPerson
    ? generateNavigationLinks({
        tradeName: customLocation?.placeName || `Consultório · ${professional.name}`,
        street: customLocation?.street || '',
        number: customLocation?.number || 'S/N',
        neighborhood: customLocation?.neighborhood || '',
        city: customLocation?.city || professional.city || '',
        state: customLocation?.state || professional.state || '',
        zipCode: customLocation?.zipCode || '',
        lat: customCoords?.lat,
        lng: customCoords?.lng,
      })
    : null;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-28 lg:pb-14 space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToCatalog}
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Voltar para Especialistas</span>
        </button>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleCopyPublicLink}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl shadow-2xs transition-colors cursor-pointer"
          >
            {copiedLink ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-emerald-700 dark:text-emerald-400">Link público copiado</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>Compartilhar Perfil</span>
              </>
            )}
          </button>

          {isOwnProfile && onEditOwnProfile && (
            <button
              type="button"
              onClick={onEditOwnProfile}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-2xs transition-colors cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Editar Página Pública</span>
            </button>
          )}
        </div>
      </div>

      {/* Booking Success Feedback Banner */}
      {bookingSuccessBanner && (
        <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm text-emerald-900 dark:text-emerald-200 font-semibold">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{bookingSuccessBanner}</span>
          </div>
          {onBookingCompleted && (
            <button
              type="button"
              onClick={onBookingCompleted}
              className="px-4 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 rounded-xl transition-colors self-start sm:self-auto cursor-pointer"
            >
              Ver Minhas Consultas →
            </button>
          )}
        </div>
      )}

      {/* Main Two-Column Editorial Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* LEFT COLUMN (8 Cols): Editorial Identity, Gallery, Bio, References, Testimonials, Locations, Tools */}
        <div className="lg:col-span-8 space-y-8">
          {/* Editorial Hero Card */}
          <section className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-stretch gap-6 sm:gap-8">
              {/* Elevated 4:5 Editorial Portrait Frame */}
              <div className="w-full max-w-[260px] sm:w-56 md:w-64 shrink-0">
                {professional.avatar && !failedImages['avatar'] ? (
                  <button
                    type="button"
                    onClick={() => setPortraitLightboxOpen(true)}
                    aria-label={`Ampliar retrato de ${professional.name}`}
                    className="group relative block w-full aspect-[4/5] rounded-[1.35rem] p-1.5 bg-gradient-to-b from-slate-100 to-slate-50 dark:from-slate-800/90 dark:to-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-md overflow-hidden cursor-pointer focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                  >
                    <div className="relative w-full h-full rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800">
                      <img
                        src={professional.avatar}
                        alt={professional.name}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages(prev => ({ ...prev, avatar: true }))}
                        className="w-full h-full object-cover object-top transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.03]"
                      />
                      <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-slate-950/65 via-slate-950/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end justify-end p-3">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950/75 backdrop-blur-xs text-[11px] font-semibold text-white border border-white/15">
                          <Maximize2 className="w-3 h-3" />
                          <span>Ampliar retrato</span>
                        </span>
                      </div>
                    </div>
                  </button>
                ) : (
                  <div className="w-full aspect-[4/5] rounded-[1.35rem] p-1.5 bg-gradient-to-b from-slate-100 to-slate-50 dark:from-slate-800/90 dark:to-slate-900 border border-slate-200/90 dark:border-slate-700/80 shadow-md">
                    <div className="w-full h-full rounded-2xl bg-gradient-to-br from-teal-50 via-slate-50 to-emerald-50 dark:from-teal-950/70 dark:via-slate-900 dark:to-slate-800 text-teal-800 dark:text-teal-200 font-['Outfit',sans-serif] font-semibold flex flex-col items-center justify-center gap-2 text-5xl">
                      <span>{professional.name.charAt(0)}</span>
                      <span className="font-sans text-[11px] font-semibold uppercase tracking-widest text-slate-400 dark:text-slate-500">
                        Especialista
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-4 text-center sm:text-left">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
                    <div className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-800 dark:text-teal-300">
                      {getTypeIcon()}
                      <span>{profConfig.label}</span>
                    </div>
                    <span
                      className={`text-xs font-semibold ${
                        isAccepting
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {isAccepting ? 'Aceitando novos pacientes' : 'Agenda temporariamente fechada'}
                    </span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl lg:text-[2.15rem] font-bold text-slate-900 dark:text-white tracking-tight leading-[1.15] text-balance">
                    {professional.name}
                  </h1>

                  {/* Unboxed inline metadata separated by · */}
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-2.5 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300 font-medium">
                    {(professional.crp || professional.registrationNumber) && (
                      <>
                        <span className="font-semibold text-teal-800 dark:text-teal-300">
                          {professional.crp || professional.registrationNumber}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                      </>
                    )}
                    {professional.ministryOrChurch && (
                      <>
                        <span>{professional.ministryOrChurch}</span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                      </>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      {professional.city && professional.state
                        ? `${professional.city}, ${professional.state}`
                        : 'Atendimento Online no Brasil'}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      Sessão de {professional.sessionDuration || profConfig.defaultDuration} min
                    </span>
                    {avgRating && (
                      <>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                          {avgRating} ({testimonials.length}{' '}
                          {testimonials.length === 1 ? 'avaliação' : 'avaliações'})
                        </span>
                      </>
                    )}
                  </div>
                </div>

                {professional.professionalProfile?.welcomeIntro ? (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <p className="font-['Outfit',sans-serif] italic text-sm sm:text-[15px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      "{professional.professionalProfile.welcomeIntro}"
                    </p>
                  </div>
                ) : (
                  <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                      {professional.bio ||
                        'Atendimento especializado em reabilitação física, movimento e saúde integrativa com base em evidências.'}
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    Sigilo LGPD & Ética Profissional
                  </span>
                  {(linkedUnit || hasCustomInPerson) && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                      Na Clínica do Profissional
                    </span>
                  )}
                  {professional.offersHomeCare && (
                    <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-400">
                      <Home className="w-3.5 h-3.5" />
                      Atendimento Home Care
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Section Jump Links */}
            <nav
              aria-label="Navegação do perfil profissional"
              className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center gap-4 sm:gap-5 overflow-x-auto text-xs font-semibold text-slate-500 dark:text-slate-400 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {[
                { href: '#galeria', label: 'Galeria (9)' },
                { href: '#informacoes', label: 'Informações' },
                { href: '#agenda-mobile', label: 'Agenda' },
                { href: '#referencias', label: 'Referências' },
                { href: '#depoimentos', label: `Depoimentos (${testimonials.length})` },
                { href: '#presencial', label: 'Local Presencial' },
                { href: '#ferramentas', label: 'Recursos Digitais' },
              ].map(link => (
                <a
                  key={link.href}
                  href={link.href}
                  className="whitespace-nowrap hover:text-teal-700 dark:hover:text-teal-400 transition-colors"
                >
                  {link.label}
                </a>
              ))}
            </nav>
          </section>

          {/* 1. GALERIA COM 9 FOTOS (Grade 3x3) */}
          <section
            id="galeria"
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-4 scroll-mt-24"
          >
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Espaço de Atendimento & Galeria
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Conheça o ambiente clínico, sala de teleatendimento e estrutura preparada para acolher você. Clique em qualquer foto para ampliar.
                </p>
              </div>
              <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                9 fotos · Grade 3×3
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {galleryPhotos.map((photo, idx) => {
                const isFailed = failedImages[photo.id];
                return (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="group relative aspect-[4/3] rounded-2xl overflow-hidden bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 text-left focus:outline-hidden focus:ring-2 focus:ring-teal-600 cursor-pointer"
                  >
                    {!isFailed ? (
                      <img
                        src={photo.url}
                        alt={photo.caption || `Foto ${idx + 1} do consultório`}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages(prev => ({ ...prev, [photo.id]: true }))}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-3 text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800">
                        <ImageIcon className="w-6 h-6 mb-1" />
                        <span className="text-[11px] font-medium text-center">
                          {photo.caption || `Foto ${idx + 1}`}
                        </span>
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/10 to-transparent opacity-80 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-3">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-200">
                        {GALLERY_CATEGORY_LABELS[photo.category || 'ambiente'] || 'Ambiente'}
                      </span>
                      <span className="text-xs font-semibold text-white line-clamp-2 leading-snug">
                        {photo.caption || `Registro ${idx + 1}`}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. INFORMAÇÕES PROFISSIONAIS */}
          <section
            id="informacoes"
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6 scroll-mt-24"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Informações Profissionais & Formação
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Trajetória acadêmica, linha teórica e temas clínicos de atuação.
              </p>
            </div>

            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                Sobre o Atendimento
              </h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {professional.bio ||
                  'Profissional dedicado à reabilitação funcional, promoção de movimento seguro, saúde e bem-estar físico com rigor ético.'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-slate-100 dark:border-slate-800">
              {/* Formação Acadêmica */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <GraduationCap className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  Formação Acadêmica
                </h3>
                {formationsList.length > 0 ? (
                  <ul className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {formationsList.map((form, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{form}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Formação clínica ativa em {profConfig.categoryLabel}.
                  </p>
                )}
              </div>

              {/* Especializações & Abordagem */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Award className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  Abordagens & Especializações
                </h3>
                {approachesList.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                      Abordagem Principal:
                    </span>
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {approachesList.join(' · ')}
                    </p>
                  </div>
                )}
                {specializationsList.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300 pt-1">
                    {specializationsList.map((spec, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0 mt-0.5" />
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {clinicalTagsList.length > 0 && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Principais Demandas & Temas Atendidos
                </h3>
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  {clinicalTagsList.join(' · ')}
                </p>
              </div>
            )}
          </section>

          {/* Mobile / Tablet Inline Agenda Section (visible below lg where sticky sidebar sits beneath) */}
          <div id="agenda-mobile" className="lg:hidden scroll-mt-24">
            <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                    Disponibilidade de Agenda
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Escolha uma data e horário para agendar
                  </p>
                </div>
                <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                  R$ {sessionFee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex gap-2 overflow-x-auto pb-1">
                {upcomingDays.map(day => {
                  const hasOpen = getOpenSlotsForDay(day.dateStr, day.dayOfWeek).some(
                    s => !s.isBooked
                  );
                  const active = selectedDate === day.dateStr;
                  return (
                    <button
                      key={day.dateStr}
                      type="button"
                      onClick={() => {
                        setSelectedDate(day.dateStr);
                        setSelectedTime('');
                      }}
                      className={`shrink-0 w-16 py-2 px-2 rounded-xl border text-center transition-colors cursor-pointer ${
                        active
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 font-bold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="block text-[10px] uppercase">{day.dayName}</span>
                      <span className="block text-xs font-bold tabular-nums mt-0.5">
                        {day.dateFormatted}
                      </span>
                      <span
                        className={`block text-[9px] mt-0.5 ${
                          hasOpen ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {hasOpen ? 'Livre' : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {daySlots.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-3 text-center bg-slate-50 dark:bg-slate-800/50 rounded-xl">
                  {hasFilteredByAdvance
                    ? `Sem horários disponíveis dentro da antecedência mínima de ${formatMinAdvanceLabel(
                        minAdvanceHours
                      )}. Selecione outro dia acima.`
                    : 'Sem horários publicados para esta data. Selecione outro dia acima.'}
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {daySlots.map(slot => {
                    const active = selectedTime === slot.startTime;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={slot.isBooked}
                        onClick={() => setSelectedTime(slot.startTime)}
                        className={`py-2 px-2 rounded-xl border text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                          slot.isBooked
                            ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-slate-400 line-through cursor-not-allowed'
                            : active
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500'
                        }`}
                      >
                        {slot.startTime}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                disabled={!isAccepting}
                onClick={handleAgendarClick}
                className="w-full py-3 text-sm font-bold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                {!isAccepting ? 'Agenda Indisponível' : 'Agendar'}
              </button>
            </div>
          </div>

          {/* 3. REFERÊNCIAS PROFISSIONAIS */}
          <section
            id="referencias"
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-5 scroll-mt-24"
          >
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                Referências Profissionais & Recomendações
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Validações de supervisores clínicos, colegas de área e instituições parceiras.
              </p>
            </div>

            {referencesList.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {referencesList.map(ref => (
                  <article
                    key={ref.id}
                    className="p-5 rounded-2xl bg-slate-50/80 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 flex flex-col justify-between space-y-3"
                  >
                    <div className="space-y-2">
                      <Quote className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                      {ref.quote && (
                        <p className="font-['Outfit',sans-serif] text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                          "{ref.quote}"
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/70 space-y-0.5">
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        {ref.name}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        {ref.roleOrTitle}
                        {ref.institutionOrCrp ? ` · ${ref.institutionOrCrp}` : ''}
                      </p>
                      {(ref.relationship || ref.verifiedYear) && (
                        <p className="text-[11px] text-slate-400 dark:text-slate-500">
                          {[ref.relationship, ref.verifiedYear ? `Desde ${ref.verifiedYear}` : '']
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3.5">
                <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    Credenciais & Ética Verificadas na Plataforma
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {(professional.crp || professional.registrationNumber)
                      ? `Atuação com registro profissional ativo (${professional.crp || professional.registrationNumber}), seguindo integralmente o Código de Ética do conselho de classe (COFFITO/CREF/CRN/CFFa) e a LGPD.`
                      : `Atuação verificada na categoria ${profConfig.categoryLabel} com compromisso de sigilo, avaliação individualizada e boas práticas clínicas.`}
                  </p>
                  {isOwnProfile && onEditOwnProfile && (
                    <button
                      type="button"
                      onClick={onEditOwnProfile}
                      className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline pt-1 cursor-pointer"
                    >
                      Adicionar referências de colegas ou supervisores →
                    </button>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* 4. DEPOIMENTOS DE OUTROS PACIENTES */}
          <section
            id="depoimentos"
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-6 scroll-mt-24"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Depoimentos de Pacientes
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Relatos espontâneos sobre a experiência de atendimento e acolhimento.
                </p>
              </div>
              {avgRating && (
                <div className="flex items-center gap-2 tabular-nums">
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`w-4 h-4 ${
                          i < Math.round(Number(avgRating))
                            ? 'fill-amber-400 text-amber-500'
                            : 'text-slate-300 dark:text-slate-700'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {avgRating}
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    ({testimonials.length})
                  </span>
                </div>
              )}
            </div>

            {testimonials.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {testimonials.map(item => (
                  <article
                    key={item.id}
                    className="p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, idx) => (
                            <Star
                              key={idx}
                              className={`w-3.5 h-3.5 ${
                                idx < item.rating
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          ))}
                        </div>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                          {new Date(item.createdAt).toLocaleDateString('pt-BR')}
                        </span>
                      </div>
                      <p className="font-['Outfit',sans-serif] text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                        "{item.comment}"
                      </p>
                    </div>

                    <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-800 dark:text-slate-200">
                        {formatAuthorDisplayName(item.patientName, item.isAnonymousInitials)}
                      </span>
                      {item.careType && (
                        <span className="text-slate-500 dark:text-slate-400">{item.careType}</span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 text-center space-y-1">
                <MessageSquare className="w-6 h-6 text-slate-400 mx-auto" />
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Ainda não há depoimentos publicados para este profissional
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Pacientes atendidos podem compartilhar suas experiências logo abaixo.
                </p>
              </div>
            )}

            {/* Interactive Testimonial Submission Area */}
            {!isOwnProfile && (
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                {currentUser ? (
                  <form onSubmit={handleSubmitTestimonial} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        Deixar seu Depoimento
                      </h3>
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map(starVal => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setNewRating(starVal)}
                            aria-label={`Avaliar com ${starVal} estrelas`}
                            className="p-0.5 cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 transition-colors ${
                                starVal <= newRating
                                  ? 'fill-amber-400 text-amber-500'
                                  : 'text-slate-300 dark:text-slate-700'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    {testimonialFeedback && (
                      <div
                        className={`p-3 rounded-xl text-xs font-medium border ${
                          testimonialFeedback.type === 'success'
                            ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                            : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {testimonialFeedback.message}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <input
                        type="text"
                        value={newCareType}
                        onChange={e => setNewCareType(e.target.value)}
                        placeholder="Tipo de atendimento (ex: Fisioterapia Ortopédica, Quiropraxia, Personal)"
                        className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white"
                      />
                      <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={useInitialsOnly}
                          onChange={e => setUseInitialsOnly(e.target.checked)}
                          className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                        />
                        <span>Exibir apenas minhas iniciais (privacidade)</span>
                      </label>
                    </div>

                    <textarea
                      rows={3}
                      value={newComment}
                      onChange={e => setNewComment(e.target.value)}
                      placeholder="Compartilhe como foi seu acompanhamento com este especialista..."
                      className="w-full p-3 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                    />

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={isSubmittingTestimonial}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-xl transition-colors cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>
                          {isSubmittingTestimonial ? 'Enviando...' : 'Publicar Depoimento'}
                        </span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                    <div className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300">
                      <UserCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span>
                        Já realizou atendimento com este profissional? Entre para publicar seu depoimento.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequireLogin('testimonial')}
                      className="px-4 py-2 text-xs font-bold text-teal-800 dark:text-teal-200 bg-white dark:bg-slate-900 hover:bg-teal-50 dark:hover:bg-slate-800 border border-teal-200 dark:border-teal-800 rounded-xl transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Entrar para Avaliar
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 5. LOCAL DE ATENDIMENTO PRESENCIAL */}
          <section id="presencial" className="space-y-4 scroll-mt-24">
            {linkedUnit ? (
              <div className="space-y-3">
                <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                      Local de Atendimento Presencial
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                      {linkedUnit.tradeName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      Horário de funcionamento: {linkedUnit.operatingHours || 'Com horário agendado'}
                    </p>
                  </div>
                  {linkedUnit.technicalLeadCrp && (
                    <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      RT: {linkedUnit.technicalLeadName} · {linkedUnit.technicalLeadCrp}
                    </span>
                  )}
                </div>
                <ClinicMapView unit={linkedUnit} compact={true} />
              </div>
            ) : hasCustomInPerson && customLocation ? (
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                      Local de Atendimento Presencial
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {customLocation.placeName || `Consultório de ${professional.name}`}
                    </p>
                  </div>
                  {customLocation.zipCode && (
                    <span className="text-xs font-mono font-semibold text-slate-600 dark:text-slate-300">
                      CEP {maskCEP(customLocation.zipCode)}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    <p className="font-bold text-sm text-slate-900 dark:text-white">
                      {customLocation.street}
                      {customLocation.number ? `, ${customLocation.number}` : ''}
                      {customLocation.complement ? ` · ${customLocation.complement}` : ''}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {[
                        customLocation.neighborhood,
                        customLocation.city || professional.city,
                        customLocation.state || professional.state,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                    {customLocation.arrivalInstructions && (
                      <p className="pt-2 text-slate-600 dark:text-slate-300 leading-relaxed">
                        <strong>Instruções de chegada:</strong> {customLocation.arrivalInstructions}
                      </p>
                    )}
                    {customLocation.accessibilityNotes && (
                      <p className="text-emerald-700 dark:text-emerald-400 font-medium">
                        Acessibilidade: {customLocation.accessibilityNotes}
                      </p>
                    )}
                  </div>

                  {customNavLinks && (
                    <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/80 flex flex-col justify-between space-y-3">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                        Traçar rota até o consultório
                      </span>
                      <div className="grid grid-cols-3 gap-2">
                        <a
                          href={customNavLinks.googleMaps}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-xs font-bold text-slate-800 dark:text-slate-200"
                        >
                          <Navigation className="w-3.5 h-3.5 text-teal-600" />
                          <span>Maps</span>
                        </a>
                        <a
                          href={customNavLinks.waze}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 text-xs font-bold text-slate-800 dark:text-slate-200"
                        >
                          <Compass className="w-3.5 h-3.5 text-teal-600" />
                          <span>Waze</span>
                        </a>
                        <a
                          href={customNavLinks.uber}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-slate-900 text-xs font-bold text-slate-800 dark:text-slate-200"
                        >
                          <Car className="w-3.5 h-3.5" />
                          <span>Uber</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs flex items-start gap-4">
                <div className="w-10 h-10 rounded-2xl bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-400 flex items-center justify-center shrink-0">
                  {professional.offersHomeCare ? <Home className="w-5 h-5" /> : <Building2 className="w-5 h-5" />}
                </div>
                <div className="space-y-1">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Modalidade de Atendimento
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {professional.offersHomeCare ? (
                      <>
                        Este profissional realiza atendimento presencial na modalidade <strong>Home Care</strong> (diretamente na casa do paciente)
                        {professional.city ? ` em ${professional.city}${professional.state ? ` - ${professional.state}` : ''} e região` : ''}.
                      </>
                    ) : (
                      <>
                        Este profissional realiza atendimento presencial <strong>na clínica/consultório</strong>
                        {professional.city ? ` em ${professional.city}${professional.state ? ` - ${professional.state}` : ''}` : ''}. Confirme o endereço diretamente após o agendamento.
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}
          </section>

          {/* 6. RECURSOS DIGITAIS DE ACOMPANHAMENTO */}
          <section
            id="ferramentas"
            className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-xs space-y-5 scroll-mt-24"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
                  Recursos Digitais de Acompanhamento
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Recursos digitais integrados utilizados no acompanhamento entre as sessões presenciais.
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <Lock className="w-3.5 h-3.5" />
                Sigilo Clínico & LGPD
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {activeStandardTools.map(tool => {
                const IconComp =
                  tool.category === 'video'
                    ? Video
                    : tool.category === 'security'
                    ? ShieldCheck
                    : tool.id === 'mood_tracker'
                    ? Smile
                    : FileText;
                return (
                  <div
                    key={tool.id}
                    className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3"
                  >
                    <div className="w-9 h-9 rounded-xl bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-300 flex items-center justify-center shrink-0">
                      <IconComp className="w-4 h-4" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                        {tool.label}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        {tool.description}
                      </p>
                    </div>
                  </div>
                );
              })}

              {customOnlineTools.map((customLabel, i) => (
                <div
                  key={`custom_${i}`}
                  className="p-4 rounded-2xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 flex items-start gap-3"
                >
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
                    <ExternalLink className="w-4 h-4" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      {customLabel}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      Ferramenta adicional configurada pelo especialista para suporte digital.
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN (4 Cols): Sticky Booking & Availability Card (Desktop) */}
        <aside className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24 space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
            {/* Compact Specialist Identity Anchor */}
            <div className="flex items-center gap-3.5 pb-4 border-b border-slate-100 dark:border-slate-800">
              {professional.avatar && !failedImages['avatar'] ? (
                <img
                  src={professional.avatar}
                  alt={professional.name}
                  referrerPolicy="no-referrer"
                  className="w-14 h-16 rounded-xl object-cover object-top border border-slate-200 dark:border-slate-700 shrink-0 shadow-2xs"
                />
              ) : (
                <div className="w-14 h-16 rounded-xl bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 font-['Outfit',sans-serif] font-bold flex items-center justify-center text-xl shrink-0">
                  {professional.name.charAt(0)}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {professional.name}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {profConfig.label}
                </p>
                {(professional.crp || professional.registrationNumber) && (
                  <p className="text-[11px] font-semibold text-teal-800 dark:text-teal-300 truncate">
                    {professional.crp || professional.registrationNumber}
                  </p>
                )}
              </div>
            </div>

            {/* Fee & Session Summary */}
            <div className="pb-4 border-b border-slate-100 dark:border-slate-800 space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 block">
                    {selectedSlotObj?.isSocial ? 'Atendimento Social' : 'Valor da Sessão'}
                  </span>
                  <span className="text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {selectedSlotObj?.isSocial
                      ? selectedSlotObj.socialRate === 0
                        ? 'Gratuito'
                        : `R$ ${(selectedSlotObj.socialRate ?? 40).toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                          })}`
                      : `R$ ${sessionFee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
                  </span>
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {professional.sessionDuration || profConfig.defaultDuration} min · On-line{linkedUnit || hasCustomInPerson ? ' / Presencial' : ''}
                </span>
              </div>

              {hasSocialSlots && (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <HeartHandshake className="w-4 h-4 shrink-0" />
                  <span>Vagas de Atendimento Social disponíveis na agenda</span>
                </div>
              )}
            </div>

            {/* Date Picker */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  Disponibilidade de Agenda
                </span>
                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                  Próximos 14 dias
                </span>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:thin]">
                {upcomingDays.map(day => {
                  const openCount = getOpenSlotsForDay(day.dateStr, day.dayOfWeek).filter(
                    s => !s.isBooked
                  ).length;
                  const active = selectedDate === day.dateStr;
                  return (
                    <button
                      key={day.dateStr}
                      type="button"
                      onClick={() => {
                        setSelectedDate(day.dateStr);
                        setSelectedTime('');
                      }}
                      className={`shrink-0 w-14 py-2 px-1 rounded-xl border text-center transition-all cursor-pointer ${
                        active
                          ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 ring-1 ring-teal-600 font-bold'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <span className="block text-[10px] uppercase text-slate-400">
                        {day.dayName}
                      </span>
                      <span className="block text-xs font-bold tabular-nums mt-0.5">
                        {day.dateFormatted}
                      </span>
                      <span
                        className={`block text-[9px] tabular-nums mt-0.5 ${
                          openCount > 0 ? 'text-emerald-600 dark:text-emerald-400 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {openCount > 0 ? `${openCount} vagas` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Slots for Selected Date */}
            <div className="space-y-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
                Horários em {formatDateBR(selectedDayObj.dateStr)}:
              </span>

              {daySlots.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 text-center text-xs text-slate-500 dark:text-slate-400">
                  {hasFilteredByAdvance
                    ? `Nenhum horário disponível nesta data com antecedência mínima de ${formatMinAdvanceLabel(
                        minAdvanceHours
                      )}. Escolha outro dia acima.`
                    : 'Nenhum horário disponível nesta data. Escolha outro dia acima ou clique em Agendar.'}
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2 max-h-52 overflow-y-auto pr-0.5">
                  {daySlots.map(slot => {
                    const active = selectedTime === slot.startTime;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        disabled={slot.isBooked}
                        onClick={() => setSelectedTime(slot.startTime)}
                        className={`py-2 px-2 rounded-xl border text-xs font-semibold tabular-nums transition-all flex flex-col items-center justify-center cursor-pointer ${
                          slot.isBooked
                            ? 'border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800/70 text-slate-400 line-through cursor-not-allowed'
                            : active
                            ? slot.isSocial
                              ? 'border-emerald-600 bg-emerald-700 text-white shadow-xs'
                              : 'border-teal-700 bg-teal-700 text-white shadow-xs'
                            : slot.isSocial
                            ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 hover:border-emerald-500'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-500'
                        }`}
                      >
                        <span>{slot.startTime}</span>
                        {slot.isSocial && !slot.isBooked && (
                          <span className="text-[9px] uppercase font-bold opacity-85">
                            Social
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Primary Agendar CTA */}
            <div className="space-y-2.5 pt-1">
              <button
                type="button"
                disabled={!isAccepting}
                onClick={handleAgendarClick}
                data-testid="public-profile-book-button"
                className={`w-full py-3.5 px-4 text-sm font-bold text-white rounded-xl shadow-sm transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  careCategory === 'wellness'
                    ? 'bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                    : 'bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500'
                }`}
              >
                {!isAccepting ? 'Agenda Indisponível' : 'Agendar'}
              </button>

              {!currentUser && isAccepting && (
                <p className="text-[11px] text-center text-slate-500 dark:text-slate-400 leading-snug">
                  Ao clicar em Agendar, você será direcionado para entrar na sua conta e retornará automaticamente para concluir aqui.
                </p>
              )}

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>Sessão individual sob estrito sigilo ético</span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Fixed Bottom Booking Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 lg:hidden bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 px-4 py-3 flex items-center justify-between gap-4 shadow-lg">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            {selectedTime
              ? `${formatDateBR(selectedDate)} · ${selectedTime}`
              : `Sessão ${professional.sessionDuration || profConfig.defaultDuration} min`}
          </span>
          <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
            R$ {sessionFee.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
          </span>
        </div>
        <button
          type="button"
          disabled={!isAccepting}
          onClick={handleAgendarClick}
          className={`px-6 py-2.5 text-sm font-bold text-white rounded-xl shadow-xs transition-colors cursor-pointer disabled:opacity-50 ${
            careCategory === 'wellness'
              ? 'bg-emerald-700 hover:bg-emerald-800'
              : 'bg-teal-700 hover:bg-teal-800'
          }`}
        >
          {!isAccepting ? 'Indisponível' : 'Agendar'}
        </button>
      </div>

      {/* Fullscreen Lightbox Modal for the 9-Photo Gallery */}
      {lightboxIndex !== null && galleryPhotos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="Visualizador da galeria"
        >
          <div className="flex items-center justify-between text-white">
            <span className="text-xs font-semibold text-slate-300 tabular-nums">
              {lightboxIndex + 1} / {galleryPhotos.length} ·{' '}
              {GALLERY_CATEGORY_LABELS[galleryPhotos[lightboxIndex].category || 'ambiente'] ||
                'Espaço'}
            </span>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="Fechar galeria"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="relative flex-1 flex items-center justify-center my-4 min-h-0">
            <button
              type="button"
              onClick={() =>
                setLightboxIndex(
                  (lightboxIndex - 1 + galleryPhotos.length) % galleryPhotos.length
                )
              }
              className="absolute left-2 sm:left-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer z-10"
              aria-label="Foto anterior"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>

            <img
              src={galleryPhotos[lightboxIndex].url}
              alt={galleryPhotos[lightboxIndex].caption || 'Foto do espaço de atendimento'}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />

            <button
              type="button"
              onClick={() => setLightboxIndex((lightboxIndex + 1) % galleryPhotos.length)}
              className="absolute right-2 sm:right-4 p-2.5 rounded-full bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer z-10"
              aria-label="Próxima foto"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>

          <div className="text-center text-white space-y-1">
            <p className="text-sm font-semibold">
              {galleryPhotos[lightboxIndex].caption || `Registro ${lightboxIndex + 1}`}
            </p>
          </div>
        </div>
      )}

      {/* Portrait Lightbox Modal */}
      {portraitLightboxOpen && professional.avatar && !failedImages['avatar'] && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
          onClick={e => {
            if (e.target === e.currentTarget) setPortraitLightboxOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Retrato de ${professional.name}`}
        >
          <div className="flex items-center justify-between text-white">
            <div className="space-y-0.5">
              <span className="text-sm font-bold block">{professional.name}</span>
              <span className="text-xs text-slate-300 block">{profConfig.label}</span>
            </div>
            <button
              type="button"
              onClick={() => setPortraitLightboxOpen(false)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              aria-label="Fechar retrato"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center my-4 min-h-0"
            onClick={e => {
              if (e.target === e.currentTarget) setPortraitLightboxOpen(false);
            }}
          >
            <img
              src={professional.avatar}
              alt={professional.name}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/10"
            />
          </div>

          <div className="text-center text-xs text-slate-400">
            {professional.crp || professional.registrationNumber || 'Especialista Verificado'}
          </div>
        </div>
      )}

      {/* Booking Modal when Authenticated */}
      {professional && (
        <BookingModal
          isOpen={bookingModalOpen}
          onClose={() => setBookingModalOpen(false)}
          psychologist={professional}
          initialDate={selectedDate}
          initialTime={selectedTime}
          onOpenAuth={() => {
            setBookingModalOpen(false);
            onRequireLogin('book', {
              date: selectedDate,
              time: selectedTime || undefined,
            });
          }}
          onBookingSuccess={newApt => {
            setBookingModalOpen(false);
            setBookingSuccessBanner(
              `Consulta com ${newApt.psychologistName} confirmada para ${formatDateBR(
                newApt.date
              )} às ${newApt.time}!`
            );
            setAppointments(storage.getAppointments(professionalId, 'psychologist'));
          }}
        />
      )}
    </div>
  );
};
