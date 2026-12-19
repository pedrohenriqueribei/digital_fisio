import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { storage } from '../services/storage';
import {
  User,
  AvailabilitySlot,
  Appointment,
  PROFESSIONAL_TYPES_CONFIG,
  resolveProfessionalType,
  resolveCareCategory,
  isProfessionalAcceptingPatients,
  resolveMinAdvanceHours,
} from '../types';
import {
  addLocalDaysYYYYMMDD,
  isSlotAllowedByMinAdvance,
  formatMinAdvanceLabel,
} from '../utils/dateUtils';
import { maskCEP, fetchAddressByCEP } from '../utils/maskUtils';
import {
  X,
  Calendar,
  Clock,
  DollarSign,
  CheckCircle2,
  Shield,
  AlertCircle,
  Activity,
  Dumbbell,
  Building2,
  HeartHandshake,
  Home,
  MapPin,
  Search,
  Loader2,
} from 'lucide-react';

interface BookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  psychologist: User;
  onBookingSuccess: (appointment: Appointment) => void;
  onOpenAuth: () => void;
  initialDate?: string;
  initialTime?: string;
}

export const BookingModal: React.FC<BookingModalProps> = ({
  isOpen,
  onClose,
  psychologist,
  onBookingSuccess,
  onOpenAuth,
  initialDate,
  initialTime,
}) => {
  const { user } = useAuth();

  const pType = resolveProfessionalType(psychologist.professionalType || psychologist.role);
  const currentProfConfig = PROFESSIONAL_TYPES_CONFIG[pType];
  const careCategory = psychologist.careCategory || resolveCareCategory(pType);
  const sessionDuration = psychologist.sessionDuration ?? currentProfConfig.defaultDuration;
  const minAdvanceHours = resolveMinAdvanceHours(psychologist.minAdvanceHours);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const availableDays = React.useMemo(() => {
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
    initialDate && availableDays.some(d => d.dateStr === initialDate)
      ? initialDate
      : availableDays[0].dateStr
  );
  const [selectedTime, setSelectedTime] = useState<string>(initialTime || '');
  const [patientNotes, setPatientNotes] = useState<string>('');
  const [isHomeCare, setIsHomeCare] = useState<boolean>(false);
  const [homeCareCep, setHomeCareCep] = useState<string>('');
  const [homeCareStreet, setHomeCareStreet] = useState<string>('');
  const [homeCareNumber, setHomeCareNumber] = useState<string>('');
  const [homeCareComplement, setHomeCareComplement] = useState<string>('');
  const [homeCareNeighborhood, setHomeCareNeighborhood] = useState<string>('');
  const [homeCareCityState, setHomeCareCityState] = useState<string>('');
  const [isFetchingCep, setIsFetchingCep] = useState<boolean>(false);
  const [cepFeedback, setCepFeedback] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const supportsHomeCare = Boolean(psychologist.offersHomeCare);

  React.useEffect(() => {
    if (!isOpen) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const now = new Date();
    const allProfSlots = storage.getAvailabilitySlots(psychologist.id);
    const allProfApts = storage.getAppointments(psychologist.id, 'psychologist');

    const getDayAvailableCount = (dateStr: string, dayOfWeek: number) => {
      const booked = new Set(
        allProfApts.filter(a => a.date === dateStr && a.status !== 'cancelled').map(a => a.time)
      );
      return allProfSlots.filter(s => {
        if (!s.isActive || s.dayOfWeek !== dayOfWeek) return false;
        if (s.startDate && dateStr < s.startDate) return false;
        if (s.endDate && dateStr > s.endDate) return false;
        if (booked.has(s.startTime)) return false;
        return isSlotAllowedByMinAdvance(dateStr, s.startTime, minAdvanceHours, now);
      }).length;
    };

    if (initialDate && availableDays.some(d => d.dateStr === initialDate)) {
      setSelectedDate(initialDate);
      if (initialTime && isSlotAllowedByMinAdvance(initialDate, initialTime, minAdvanceHours, now)) {
        setSelectedTime(initialTime);
      } else {
        setSelectedTime('');
      }
    } else {
      const firstOpenDay = availableDays.find(d => getDayAvailableCount(d.dateStr, d.dayOfWeek) > 0);
      setSelectedDate(firstOpenDay ? firstOpenDay.dateStr : availableDays[0].dateStr);
      setSelectedTime('');
    }
    setIsHomeCare(false);
    setCepFeedback('');
    setErrorMsg('');
  }, [isOpen, initialDate, initialTime, psychologist.id, minAdvanceHours, availableDays]);

  if (!isOpen) return null;

  const currentSelectedDayObj = availableDays.find(d => d.dateStr === selectedDate);
  const selectedDayOfWeek = currentSelectedDayObj ? currentSelectedDayObj.dayOfWeek : 1;
  const nowDate = new Date(nowMs);

  const dayActiveSlots: AvailabilitySlot[] = storage
    .getAvailabilitySlots(psychologist.id)
    .filter(s => {
      if (!s.isActive) return false;
      if (s.dayOfWeek !== selectedDayOfWeek) return false;
      if (s.startDate && selectedDate < s.startDate) return false;
      if (s.endDate && selectedDate > s.endDate) return false;
      return true;
    })
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const slots: AvailabilitySlot[] = dayActiveSlots.filter(s =>
    isSlotAllowedByMinAdvance(selectedDate, s.startTime, minAdvanceHours, nowDate)
  );
  const hasFilteredByAdvance = dayActiveSlots.length > slots.length;

  const existingApts = storage
    .getAppointments(psychologist.id, 'psychologist')
    .filter(a => a.date === selectedDate && a.status !== 'cancelled');
  const bookedTimes = new Set(existingApts.map(a => a.time));

  const currentSelectedSlot = slots.find(s => s.startTime === selectedTime);
  const credential = psychologist.registrationNumber || psychologist.crp;

  const handleCepLookup = async (rawCep?: string) => {
    const cepValue = rawCep ?? homeCareCep;
    const digits = cepValue.replace(/\D/g, '');
    if (digits.length !== 8) {
      setCepFeedback('Informe um CEP válido com 8 dígitos.');
      return;
    }
    setIsFetchingCep(true);
    setCepFeedback('');
    const result = await fetchAddressByCEP(digits);
    setIsFetchingCep(false);
    if (!result) {
      setCepFeedback('CEP não encontrado. Preencha o endereço manualmente.');
      return;
    }
    if (result.street) setHomeCareStreet(result.street);
    if (result.neighborhood) setHomeCareNeighborhood(result.neighborhood);
    const cityUf = [result.city, result.state].filter(Boolean).join('/');
    if (cityUf) setHomeCareCityState(cityUf);
    if (result.complement && !homeCareComplement) setHomeCareComplement(result.complement);
    setCepFeedback('Endereço preenchido automaticamente.');
  };

  const buildHomeCareAddress = (): string => {
    const streetLine = [homeCareStreet.trim(), homeCareNumber.trim()].filter(Boolean).join(', ');
    const detailsLine = [homeCareComplement.trim(), homeCareNeighborhood.trim()].filter(Boolean).join(' - ');
    const parts = [streetLine, detailsLine, homeCareCityState.trim()].filter(Boolean);
    const base = parts.join(' · ');
    const cepTrimmed = homeCareCep.trim();
    return cepTrimmed ? `${base} (CEP: ${cepTrimmed})` : base;
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!user) {
      onOpenAuth();
      return;
    }

    if (!isProfessionalAcceptingPatients(psychologist)) {
      setErrorMsg('Este profissional está temporariamente indisponível para novos agendamentos.');
      return;
    }

    if (!selectedTime) {
      setErrorMsg('Por favor, selecione um horário para o atendimento.');
      return;
    }

    const confirmationNow = new Date();
    setNowMs(confirmationNow.getTime());
    if (!isSlotAllowedByMinAdvance(selectedDate, selectedTime, minAdvanceHours, confirmationNow)) {
      setSelectedTime('');
      setErrorMsg(
        `Este horário expirou ou não respeita a antecedência mínima de ${formatMinAdvanceLabel(
          minAdvanceHours
        )} exigida pelo profissional. Por favor, escolha outro horário disponível.`
      );
      return;
    }

    const useHomeCare = supportsHomeCare && isHomeCare;
    let homeCareAddress: string | undefined;

    if (useHomeCare) {
      if (!homeCareStreet.trim() || !homeCareNumber.trim()) {
        setErrorMsg('Para atendimento Home Care, informe o endereço (rua/avenida) e o número.');
        return;
      }
      homeCareAddress = buildHomeCareAddress();
      if (homeCareAddress.length < 5 || homeCareAddress.length > 500) {
        setErrorMsg('Informe um endereço completo válido para o atendimento Home Care.');
        return;
      }
    }

    setIsSubmitting(true);

    const [h, m] = selectedTime.split(':').map(Number);
    const totalMins = h * 60 + m + sessionDuration;
    const endH = Math.floor(totalMins / 60) % 24;
    const finalM = totalMins % 60;
    const endTime = `${endH.toString().padStart(2, '0')}:${finalM.toString().padStart(2, '0')}`;

    try {
      const newApt = await storage.createAppointment({
        psychologistId: psychologist.id,
        psychologistName: psychologist.name,
        psychologistAvatar: psychologist.avatar,
        psychologistCrp: credential || undefined,
        professionalType: pType,
        careCategory,
        patientId: user.id,
        patientName: user.name,
        patientEmail: user.email,
        patientPhone: user.phone,
        date: selectedDate,
        time: selectedTime,
        endTime,
        meetingType: 'native',
        meetingUrl: undefined,
        notesFromPatient: patientNotes,
        isSocial: currentSelectedSlot?.isSocial || false,
        socialRate: currentSelectedSlot?.isSocial ? currentSelectedSlot.socialRate : undefined,
        isHomeCare: useHomeCare,
        homeCareAddress,
      });

      setIsSubmitting(false);
      onBookingSuccess(newApt);
      onClose();
    } catch (err) {
      setIsSubmitting(false);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o agendamento. Tente novamente.'
      );
    }
  };

  const getBadgeIcon = () => {
    return careCategory === 'wellness' ? (
      <Dumbbell className="w-3.5 h-3.5 text-teal-700" />
    ) : (
      <Activity className="w-3.5 h-3.5 text-teal-700" />
    );
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs p-3 sm:p-4 flex items-start sm:items-center justify-center">
      <div className="relative w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto max-h-[calc(100dvh-2rem)] flex flex-col transition-colors duration-200">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-800/90 backdrop-blur-xs z-10">
          <div className="flex items-center gap-3">
            {psychologist.avatar ? (
              <img
                src={psychologist.avatar}
                alt={psychologist.name}
                referrerPolicy="no-referrer"
                className="w-14 h-16 rounded-xl object-cover object-top border border-slate-200 dark:border-slate-700 shadow-2xs shrink-0"
              />
            ) : (
              <div className="w-14 h-16 rounded-xl bg-teal-100 dark:bg-teal-950/80 text-teal-800 dark:text-teal-300 font-['Outfit',sans-serif] font-bold flex items-center justify-center text-lg shrink-0">
                {psychologist.name.charAt(0)}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900 dark:text-white leading-tight">
                  {psychologist.name}
                </h3>
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 font-medium flex items-center gap-1.5 mt-0.5 flex-wrap">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                  {getBadgeIcon()}
                  {currentProfConfig.label}
                </span>
                {credential && (
                  <>
                    <span>·</span>
                    <span className="text-teal-800 dark:text-teal-300 font-medium">
                      {credential}
                    </span>
                  </>
                )}
                <span>·</span>
                <span>{psychologist.city || 'Atendimento Presencial'}</span>
              </div>
              {psychologist.ministryOrChurch && (
                <div className="text-[11px] text-teal-800 dark:text-teal-300 flex items-center gap-1 mt-0.5">
                  <Building2 className="w-3 h-3 text-teal-600 dark:text-teal-400" />
                  <span>{psychologist.ministryOrChurch}</span>
                </div>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
            title="Fechar"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto flex-1 overscroll-contain">
          {/* Pricing & Duration Bar with dynamic Social Rate */}
          <div
            className={`px-6 py-2.5 border-b flex items-center justify-between text-xs transition-colors ${
              currentSelectedSlot?.isSocial
                ? 'bg-emerald-50/80 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200'
                : 'bg-teal-50/50 dark:bg-teal-950/40 border-teal-100 dark:border-teal-800 text-teal-900 dark:text-teal-300'
            }`}
          >
            {currentSelectedSlot?.isSocial ? (
              <div className="flex items-center gap-1.5 font-bold text-emerald-900 dark:text-emerald-300">
                <HeartHandshake className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  Atendimento Social:{' '}
                  {currentSelectedSlot.socialRate === 0
                    ? 'Gratuito / Acolhimento Solidário'
                    : `R$ ${currentSelectedSlot.socialRate || 40},00 / sessão`}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 font-semibold text-teal-900 dark:text-teal-300">
                <DollarSign className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span>
                  Valor: R$ {(psychologist.hourlyRate ?? currentProfConfig.defaultRate).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} / sessão
                </span>
              </div>
            )}
            <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400 tabular-nums">
              <Clock className="w-3.5 h-3.5 text-slate-400" />
              <span>Duração: {sessionDuration} minutos</span>
            </div>
          </div>

          {/* Form Body */}
          <form onSubmit={handleConfirm} className="p-6 space-y-5">
            {!isProfessionalAcceptingPatients(psychologist) && (
              <div className="flex items-start gap-2 p-3 text-xs text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-lg">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                <span>Este profissional está temporariamente indisponível para aceitar novos pacientes.</span>
              </div>
            )}

            {errorMsg && (
              <div className="flex items-start gap-2 p-3 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* 1. Escolha a Data */}
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                1. Selecione a Data
              </label>
              <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-thin">
                {availableDays.map(d => (
                  <button
                    key={d.dateStr}
                    type="button"
                    onClick={() => {
                      setSelectedDate(d.dateStr);
                      setSelectedTime('');
                    }}
                    className={`flex-shrink-0 w-16 p-2 rounded-xl border text-center transition-all ${
                      selectedDate === d.dateStr
                        ? 'border-teal-600 bg-teal-50 dark:bg-teal-950/60 text-teal-900 dark:text-teal-200 font-bold ring-1 ring-teal-600'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span className="block text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">
                      {d.dayName}
                    </span>
                    <span className="block text-sm font-semibold mt-0.5 tabular-nums">
                      {d.dateFormatted}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Escolha o Horário Disponível */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  2. Horários Livres para Esta Data
                </label>
                {slots.some(s => s.isSocial) && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-md">
                    <HeartHandshake className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    Vagas Sociais disponíveis
                  </span>
                )}
              </div>

              {slots.length === 0 ? (
                <div className="p-4 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                  {hasFilteredByAdvance
                    ? `Não há horários disponíveis nesta data que atendam à antecedência mínima de ${formatMinAdvanceLabel(
                        minAdvanceHours
                      )}. Escolha uma data futura acima.`
                    : 'O profissional não atende neste dia da semana ou para este período. Por favor, escolha outra data acima.'}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {slots.map(slot => {
                      const isBooked = bookedTimes.has(slot.startTime);
                      const isSelected = selectedTime === slot.startTime;

                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={isBooked}
                          onClick={() => setSelectedTime(slot.startTime)}
                          className={`py-2 px-2.5 text-xs rounded-xl border font-semibold tabular-nums transition-all flex flex-col items-center justify-center gap-0.5 ${
                            isBooked
                              ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 cursor-not-allowed line-through'
                              : isSelected
                              ? slot.isSocial
                                ? 'border-emerald-600 bg-emerald-700 text-white shadow-xs ring-2 ring-emerald-300'
                                : 'border-teal-700 bg-teal-700 text-white shadow-xs ring-2 ring-teal-300'
                              : slot.isSocial
                              ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/50 text-emerald-900 dark:text-emerald-300 hover:border-emerald-500'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:border-teal-500 hover:bg-teal-50/50 dark:hover:bg-slate-700'
                          }`}
                        >
                          <span className="font-bold">{slot.startTime}</span>
                          {slot.isSocial && (
                            <span
                              className={`text-[9px] uppercase tracking-wider font-extrabold px-1.5 py-0.2 rounded ${
                                isSelected ? 'bg-white/20 text-white' : 'bg-emerald-200/80 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200'
                              }`}
                            >
                              Social{slot.socialRate !== undefined ? ` · R$ ${slot.socialRate}` : ''}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {hasFilteredByAdvance && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Horários com menos de {formatMinAdvanceLabel(minAdvanceHours)} de antecedência ficam ocultos.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 3. Modalidade de Atendimento (Presencial: Clínica ou Home Care) */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                3. Local / Modalidade do Atendimento
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsHomeCare(false)}
                  className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                    !isHomeCare
                      ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/50 text-teal-950 dark:text-teal-100 ring-1 ring-teal-600'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-teal-400'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Building2 className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                    <span>Na clínica do profissional</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                    {psychologist.inPersonLocation?.enabled && psychologist.inPersonLocation.placeName
                      ? psychologist.inPersonLocation.placeName
                      : psychologist.ministryOrChurch ||
                        (psychologist.city
                          ? `Atendimento presencial em ${psychologist.city}${psychologist.state ? `/${psychologist.state}` : ''}`
                          : 'Atendimento presencial no consultório do profissional.')}
                  </p>
                </button>

                <button
                  type="button"
                  disabled={!supportsHomeCare}
                  onClick={() => {
                    if (supportsHomeCare) setIsHomeCare(true);
                  }}
                  className={`p-3.5 rounded-xl border text-left transition-all ${
                    !supportsHomeCare
                      ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 text-slate-400 dark:text-slate-500 cursor-not-allowed'
                      : isHomeCare
                      ? 'border-sky-600 bg-sky-50/80 dark:bg-sky-950/50 text-sky-950 dark:text-sky-100 ring-1 ring-sky-600 cursor-pointer'
                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 hover:border-sky-400 cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <Home
                      className={`w-4 h-4 shrink-0 ${
                        supportsHomeCare ? 'text-sky-600 dark:text-sky-400' : 'text-slate-400 dark:text-slate-500'
                      }`}
                    />
                    <span>Home Care</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-snug">
                    {supportsHomeCare
                      ? 'Atendimento presencial na sua casa (endereço obrigatório abaixo).'
                      : 'Não disponível para este profissional.'}
                  </p>
                </button>
              </div>

              {supportsHomeCare && isHomeCare && (
                <div className="p-3.5 rounded-xl border border-sky-200 dark:border-sky-800 bg-sky-50/60 dark:bg-sky-950/30 space-y-3">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-sky-900 dark:text-sky-200">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span>Endereço para Atendimento Home Care *</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        CEP (Opcional)
                      </label>
                      <div className="flex gap-1">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={homeCareCep}
                          onChange={e => {
                            const masked = maskCEP(e.target.value);
                            setHomeCareCep(masked);
                            setCepFeedback('');
                          }}
                          onBlur={() => {
                            if (homeCareCep.replace(/\D/g, '').length === 8 && !homeCareStreet.trim()) {
                              handleCepLookup(homeCareCep);
                            }
                          }}
                          placeholder="00000-000"
                          className="w-full min-w-0 px-2.5 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                        />
                        <button
                          type="button"
                          onClick={() => handleCepLookup()}
                          disabled={isFetchingCep}
                          title="Buscar CEP"
                          aria-label="Buscar CEP"
                          className="px-2.5 py-2 text-xs font-semibold bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-50 shrink-0 cursor-pointer"
                        >
                          {isFetchingCep ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Search className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Rua / Avenida *
                      </label>
                      <input
                        type="text"
                        required={isHomeCare}
                        value={homeCareStreet}
                        onChange={e => setHomeCareStreet(e.target.value)}
                        placeholder="Ex: Rua das Flores"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  {cepFeedback && (
                    <p className="text-[11px] text-sky-800 dark:text-sky-300">{cepFeedback}</p>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Número *
                      </label>
                      <input
                        type="text"
                        required={isHomeCare}
                        value={homeCareNumber}
                        onChange={e => setHomeCareNumber(e.target.value)}
                        placeholder="Ex: 123"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Complemento / Apto / Ref.
                      </label>
                      <input
                        type="text"
                        value={homeCareComplement}
                        onChange={e => setHomeCareComplement(e.target.value)}
                        placeholder="Ex: Apto 45, Bloco B"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Bairro
                      </label>
                      <input
                        type="text"
                        value={homeCareNeighborhood}
                        onChange={e => setHomeCareNeighborhood(e.target.value)}
                        placeholder="Ex: Centro"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        Cidade / UF
                      </label>
                      <input
                        type="text"
                        value={homeCareCityState}
                        onChange={e => setHomeCareCityState(e.target.value)}
                        placeholder="Ex: São Paulo/SP"
                        className="w-full px-2.5 py-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-sky-500"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Motivo ou Objetivo */}
            <div>
              <label className="block text-xs font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider mb-1.5">
                4. Queixa Principal, Região de Dor ou Objetivo (Opcional)
              </label>
              <textarea
                rows={2}
                value={patientNotes}
                onChange={e => setPatientNotes(e.target.value)}
                placeholder="Ex: Dor lombar ao treinar, recuperação pós-operatória de joelho, avaliação postural ou plano nutricional..."
                className="w-full p-2.5 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {/* Ethical Security Note */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex items-start gap-2.5 text-[11px] text-slate-600 dark:text-slate-300">
              <Shield className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0 mt-0.5" />
              <span>
                Ao agendar, você garante sua vaga exclusiva. Todos os atendimentos e registros clínicos seguem rigoroso sigilo ético profissional e conformidade com a LGPD.
              </span>
            </div>

            {/* Action button */}
            <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting || !selectedTime || !isProfessionalAcceptingPatients(psychologist)}
                className="flex items-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 disabled:opacity-50 rounded-lg shadow-xs transition-colors"
              >
                <CheckCircle2 className="w-4 h-4" />
                {user ? 'Confirmar Agendamento' : 'Acessar para Agendar'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
