import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AgendaAppointment,
  AgendaBlockedSlot,
  AgendaStatusFilter,
  AgendaToast,
  AgendaViewMode,
  AGENDA_HOURS,
  MODALITY_LABELS,
  SHORT_STATUS_LABELS,
  addOneHour,
} from '../../types/agenda';
import {
  buildAgendaSeedData,
  clearAgendaState,
  loadAgendaState,
  saveAgendaState,
} from '../../data/agendaMockData';
import {
  addLocalDaysYYYYMMDD,
  getLocalDateYYYYMMDD,
  parseLocalYYYYMMDD,
} from '../../utils/dateUtils';
import {
  AppointmentDetailModal,
  AppointmentFormModal,
  BlockedSlotModal,
  EmptySlotModal,
} from './AgendaModals';
import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  Check,
  CheckCircle2,
  CalendarClock,
  Lock,
  FileText,
  Building2,
  Home,
  Video,
  RotateCcw,
} from 'lucide-react';

interface AgendaPageProps {
  embedded?: boolean;
}

const WEEKDAY_SHORT_PT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const getMondayOfWeek = (dateStr: string): string => {
  const dt = parseLocalYYYYMMDD(dateStr) || new Date();
  const dow = dt.getDay(); // 0=Dom..6=Sáb
  const diff = dow === 0 ? -6 : 1 - dow;
  return addLocalDaysYYYYMMDD(diff, dt);
};

const getWeekDates = (anchorDateStr: string): string[] => {
  const mondayStr = getMondayOfWeek(anchorDateStr);
  const monday = parseLocalYYYYMMDD(mondayStr) || new Date();
  return Array.from({ length: 7 }, (_, i) => addLocalDaysYYYYMMDD(i, monday));
};

const formatDayHeading = (dateStr: string): string => {
  const dt = parseLocalYYYYMMDD(dateStr);
  if (!dt) return dateStr;
  return dt.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const formatWeekHeading = (weekDates: string[]): string => {
  const first = parseLocalYYYYMMDD(weekDates[0]);
  const last = parseLocalYYYYMMDD(weekDates[6]);
  if (!first || !last) return '';
  const sameMonth = first.getMonth() === last.getMonth();
  const sameYear = first.getFullYear() === last.getFullYear();

  const startDay = first.getDate();
  const endDay = last.getDate();
  const endMonth = last.toLocaleDateString('pt-BR', { month: 'long' });

  if (sameMonth) {
    return `${startDay} – ${endDay} de ${endMonth} de ${last.getFullYear()}`;
  }
  const startMonth = first.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  const endMonthShort = last.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  if (sameYear) {
    return `${startDay} ${startMonth} – ${endDay} ${endMonthShort} de ${last.getFullYear()}`;
  }
  return `${startDay} ${startMonth} ${first.getFullYear()} – ${endDay} ${endMonthShort} ${last.getFullYear()}`;
};

const ModalityInlineIcon: React.FC<{ modality: AgendaAppointment['modality'] }> = ({ modality }) => {
  if (modality === 'home_care') return <Home className="w-3.5 h-3.5 shrink-0" />;
  if (modality === 'online') return <Video className="w-3.5 h-3.5 shrink-0" />;
  return <Building2 className="w-3.5 h-3.5 shrink-0" />;
};

export const AgendaPage: React.FC<AgendaPageProps> = ({ embedded = false }) => {
  const todayStr = useMemo(() => getLocalDateYYYYMMDD(new Date()), []);

  const [viewMode, setViewMode] = useState<AgendaViewMode>('day');
  const [selectedDate, setSelectedDate] = useState<string>(todayStr);
  const [statusFilter, setStatusFilter] = useState<AgendaStatusFilter>('all');
  const [showEmptyDaySlots, setShowEmptyDaySlots] = useState<boolean>(false);

  const [appointments, setAppointments] = useState<AgendaAppointment[]>(() => loadAgendaState().appointments);
  const [blockedSlots, setBlockedSlots] = useState<AgendaBlockedSlot[]>(() => loadAgendaState().blockedSlots);
  const [isDirty, setIsDirty] = useState<boolean>(false);

  // Modais e seleções
  const [formModal, setFormModal] = useState<{
    open: boolean;
    mode: 'create' | 'reschedule';
    date: string;
    time?: string;
    editing?: AgendaAppointment | null;
  }>({ open: false, mode: 'create', date: todayStr });
  const [activeAppointment, setActiveAppointment] = useState<AgendaAppointment | null>(null);
  const [clickedEmptySlot, setClickedEmptySlot] = useState<{ date: string; startTime: string } | null>(null);
  const [clickedBlockedSlot, setClickedBlockedSlot] = useState<AgendaBlockedSlot | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<AgendaToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (message: string, tone: AgendaToast['tone'] = 'success') => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), message, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    saveAgendaState({ appointments, blockedSlots });
  }, [appointments, blockedSlots]);

  useEffect(() => {
    setShowEmptyDaySlots(false);
  }, [selectedDate]);

  // Intervalo de datas visíveis
  const weekDates = useMemo(() => getWeekDates(selectedDate), [selectedDate]);
  const visibleDates = useMemo(
    () => (viewMode === 'day' ? [selectedDate] : weekDates),
    [viewMode, selectedDate, weekDates]
  );

  // Indexação rápida por data|hora
  const appointmentBySlot = useMemo(() => {
    const map = new Map<string, AgendaAppointment>();
    for (const apt of appointments) {
      if (apt.status === 'cancelado') continue;
      map.set(`${apt.date}|${apt.startTime}`, apt);
    }
    return map;
  }, [appointments]);

  const blockedBySlot = useMemo(() => {
    const map = new Map<string, AgendaBlockedSlot>();
    for (const blk of blockedSlots) {
      map.set(`${blk.date}|${blk.startTime}`, blk);
    }
    return map;
  }, [blockedSlots]);

  const cancelledForDay = useMemo(
    () =>
      appointments.filter(
        a => a.date === selectedDate && a.status === 'cancelado'
      ),
    [appointments, selectedDate]
  );

  // Resumo rápido do período ativo
  const summary = useMemo(() => {
    const dateSet = new Set(visibleDates);
    let scheduled = 0;
    let confirmed = 0;
    let awaitingConfirmation = 0;
    let completed = 0;
    let blocked = 0;
    let open = 0;

    for (const d of visibleDates) {
      for (const h of AGENDA_HOURS) {
        const key = `${d}|${h}`;
        const apt = appointmentBySlot.get(key);
        const blk = blockedBySlot.get(key);
        if (apt) {
          if (apt.status === 'realizado') completed++;
          else if (apt.status === 'confirmado') {
            scheduled++;
            confirmed++;
          } else if (apt.status === 'agendado') {
            scheduled++;
            awaitingConfirmation++;
          }
        } else if (blk) {
          blocked++;
        } else {
          open++;
        }
      }
    }

    const totalAppointmentsInPeriod = appointments.filter(
      a => dateSet.has(a.date) && a.status !== 'cancelado'
    ).length;

    return {
      scheduled,
      confirmed,
      awaitingConfirmation,
      open,
      blocked,
      completed,
      totalAppointmentsInPeriod,
    };
  }, [visibleDates, appointmentBySlot, blockedBySlot, appointments]);

  // Navegação de datas
  const handleShiftDate = (direction: -1 | 1) => {
    const dt = parseLocalYYYYMMDD(selectedDate) || new Date();
    const delta = viewMode === 'week' ? direction * 7 : direction;
    setSelectedDate(addLocalDaysYYYYMMDD(delta, dt));
  };

  const handleGoToday = () => {
    setSelectedDate(todayStr);
  };

  // Ações de negócio
  const handleCreateAppointment = (data: Omit<AgendaAppointment, 'id'>) => {
    const newApt: AgendaAppointment = {
      ...data,
      id: `apt-${Date.now()}`,
    };
    setAppointments(prev =>
      [...prev, newApt].sort((a, b) =>
        `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
      )
    );
    setSelectedDate(data.date);
    setIsDirty(true);
    showToast(`Atendimento de ${data.clientName} agendado para ${data.startTime}.`);
  };

  const handleRescheduleAppointment = (
    appointmentId: string,
    newDate: string,
    newStartTime: string,
    note?: string
  ) => {
    setAppointments(prev =>
      prev
        .map(a =>
          a.id === appointmentId
            ? {
                ...a,
                date: newDate,
                startTime: newStartTime,
                endTime: addOneHour(newStartTime),
                notes: note
                  ? a.notes
                    ? `${a.notes}\n\n[Remarcação]: ${note}`
                    : `[Remarcação]: ${note}`
                  : a.notes,
              }
            : a
        )
        .sort((a, b) => `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`))
    );
    setSelectedDate(newDate);
    setIsDirty(true);
    showToast(`Atendimento remarcado para ${newStartTime}.`, 'info');
  };

  const handleConfirmAppointment = (id: string) => {
    setAppointments(prev =>
      prev.map(a => (a.id === id ? { ...a, status: 'confirmado' } : a))
    );
    setIsDirty(true);
    showToast('Presença confirmada com sucesso.');
  };

  const handleCompleteAppointment = (id: string, notes: string) => {
    setAppointments(prev =>
      prev.map(a =>
        a.id === id
          ? {
              ...a,
              status: 'realizado',
              notes: notes || a.notes,
              completedAt: new Date().toISOString(),
            }
          : a
      )
    );
    setIsDirty(true);
    showToast('Atendimento marcado como realizado.');
  };

  const handleCancelAppointment = (id: string, reason?: string) => {
    setAppointments(prev =>
      prev.map(a =>
        a.id === id
          ? { ...a, status: 'cancelado', cancelledReason: reason }
          : a
      )
    );
    setIsDirty(true);
    showToast('Atendimento cancelado. O horário voltou a ficar disponível.', 'warning');
  };

  const handleReopenAppointment = (id: string) => {
    const target = appointments.find(a => a.id === id);
    if (!target) return;
    if (
      appointmentBySlot.has(`${target.date}|${target.startTime}`) ||
      blockedBySlot.has(`${target.date}|${target.startTime}`)
    ) {
      showToast('Este horário já está ocupado. Remarque para outro intervalo.', 'warning');
      return;
    }
    setAppointments(prev =>
      prev.map(a =>
        a.id === id ? { ...a, status: 'agendado', cancelledReason: undefined } : a
      )
    );
    setIsDirty(true);
    showToast('Atendimento reativado na agenda.');
  };

  const handleUpdateNotes = (id: string, notes: string) => {
    setAppointments(prev =>
      prev.map(a => (a.id === id ? { ...a, notes } : a))
    );
    setActiveAppointment(prev => (prev && prev.id === id ? { ...prev, notes } : prev));
    setIsDirty(true);
    showToast('Observações atualizadas.');
  };

  const handleBlockSlot = (date: string, startTime: string, reason: string) => {
    const newBlock: AgendaBlockedSlot = {
      id: `blk-${Date.now()}`,
      date,
      startTime,
      endTime: addOneHour(startTime),
      reason,
    };
    setBlockedSlots(prev => [...prev, newBlock]);
    setIsDirty(true);
    showToast(`Horário ${startTime} bloqueado (${reason}).`, 'info');
  };

  const handleUnblockSlot = (id: string) => {
    setBlockedSlots(prev => prev.filter(b => b.id !== id));
    setIsDirty(true);
    showToast('Horário liberado novamente para agendamentos.');
  };

  const handleResetDemo = () => {
    clearAgendaState();
    const fresh = buildAgendaSeedData();
    setAppointments(fresh.appointments);
    setBlockedSlots(fresh.blockedSlots);
    setSelectedDate(todayStr);
    setStatusFilter('all');
    setIsDirty(false);
    showToast('Agenda de exemplo restaurada.', 'info');
  };

  const toggleSummaryFilter = (next: AgendaStatusFilter) => {
    setStatusFilter(prev => (prev === next ? 'all' : next));
  };

  // Visibilidade de cada slot segundo o filtro ativo
  const slotMatchesFilter = (
    apt: AgendaAppointment | undefined,
    blk: AgendaBlockedSlot | undefined
  ): boolean => {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'scheduled') {
      return Boolean(apt && (apt.status === 'agendado' || apt.status === 'confirmado'));
    }
    if (statusFilter === 'completed') {
      return Boolean(apt && apt.status === 'realizado');
    }
    if (statusFilter === 'open') {
      return !apt && !blk;
    }
    return true;
  };

  const dayHasAnyAppointments = useMemo(
    () =>
      appointments.some(
        a => a.date === selectedDate && a.status !== 'cancelado'
      ),
    [appointments, selectedDate]
  );

  const visibleDailySlots = useMemo(() => {
    return AGENDA_HOURS.filter(hour => {
      const apt = appointmentBySlot.get(`${selectedDate}|${hour}`);
      const blk = blockedBySlot.get(`${selectedDate}|${hour}`);
      return slotMatchesFilter(apt, blk);
    });
  }, [selectedDate, appointmentBySlot, blockedBySlot, statusFilter]);

  const isSelectedToday = selectedDate === todayStr;

  const headingText =
    viewMode === 'day'
      ? formatDayHeading(selectedDate)
      : formatWeekHeading(weekDates);

  // Linha de referência da hora atual (apenas quando visualizando "Hoje" dentro do expediente)
  const currentHourStr = useMemo(() => {
    const now = new Date();
    const h = now.getHours();
    if (h < 8 || h > 18) return null;
    return `${String(h).padStart(2, '0')}:00`;
  }, []);

  /* ---------------- Renderização de uma linha da grade Diária --------------- */
  const renderDailyTimeline = (dateStr: string) => {
    const slots = AGENDA_HOURS.filter(hour => {
      const apt = appointmentBySlot.get(`${dateStr}|${hour}`);
      const blk = blockedBySlot.get(`${dateStr}|${hour}`);
      return slotMatchesFilter(apt, blk);
    });

    const hasAppointmentsThisDay = appointments.some(
      a => a.date === dateStr && a.status !== 'cancelado'
    );

    // Estado vazio: dia sem nenhum atendimento (quando filtro está em Todos e o usuário não pediu para expandir horários vagos)
    if (
      !hasAppointmentsThisDay &&
      statusFilter === 'all' &&
      !showEmptyDaySlots
    ) {
      return (
        <div className="py-16 px-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 mb-4">
            <Calendar className="w-6 h-6" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Nenhum atendimento para este dia
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-sm mx-auto">
            A grade está totalmente livre. Você pode agendar um novo cliente ou abrir os horários vagos para bloquear intervalos.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                setFormModal({ open: true, mode: 'create', date: dateStr, time: '09:00' })
              }
              className="df-btn-primary w-full sm:w-auto"
            >
              <Plus className="w-4 h-4" />
              Agendar atendimento
            </button>
            <button
              type="button"
              onClick={() => setShowEmptyDaySlots(true)}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer w-full sm:w-auto whitespace-nowrap"
            >
              Ver horários vagos
            </button>
          </div>
        </div>
      );
    }

    // Estado vazio por filtro
    if (slots.length === 0) {
      const emptyLabel =
        statusFilter === 'scheduled'
          ? 'Nenhum atendimento agendado para este dia'
          : statusFilter === 'completed'
          ? 'Nenhum atendimento realizado neste dia'
          : statusFilter === 'open'
          ? 'Nenhum horário vago restante neste dia'
          : 'Nenhum horário disponível';

      return (
        <div className="py-14 px-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <p className="text-base font-semibold text-slate-800 dark:text-slate-100">
            {emptyLabel}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Alterne o filtro ou navegue para outra data para visualizar mais registros.
          </p>
          <div className="mt-5 flex items-center justify-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors cursor-pointer"
            >
              Mostrar todos
            </button>
            <button
              type="button"
              onClick={() =>
                setFormModal({ open: true, mode: 'create', date: dateStr })
              }
              className="df-btn-primary"
            >
              <Plus className="w-4 h-4" />
              Novo atendimento
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800/80 overflow-hidden">
        {slots.map(hour => {
          const endHour = addOneHour(hour);
          const apt = appointmentBySlot.get(`${dateStr}|${hour}`);
          const blk = blockedBySlot.get(`${dateStr}|${hour}`);
          const isCurrentHour = dateStr === todayStr && currentHourStr === hour;

          return (
            <div
              key={hour}
              className={`grid grid-cols-1 sm:grid-cols-[96px_1fr] gap-2 sm:gap-4 p-3 sm:px-5 sm:py-3.5 items-stretch transition-colors ${
                isCurrentHour ? 'bg-teal-50/20 dark:bg-teal-950/10' : ''
              }`}
            >
              {/* Coluna de horário */}
              <div className="flex sm:flex-col items-baseline sm:items-end justify-between sm:justify-center sm:pr-2 gap-1.5">
                <span
                  className={`font-mono tabular-nums text-sm font-semibold ${
                    isCurrentHour
                      ? 'text-teal-700 dark:text-teal-400'
                      : apt?.status === 'realizado'
                      ? 'text-slate-400 dark:text-slate-500'
                      : 'text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {hour}
                </span>
                <span className="font-mono tabular-nums text-[11px] text-slate-400 dark:text-slate-500">
                  {endHour}
                </span>
              </div>

              {/* Card do slot conforme o estado */}
              {apt ? (
                apt.status === 'realizado' ? (
                  /* --- ESTADO: REALIZADO (visual calmo/suave) --- */
                  <button
                    type="button"
                    onClick={() => setActiveAppointment(apt)}
                    className="group w-full text-left rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/85 dark:bg-slate-950/55 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 px-4 py-3.5 transition-colors cursor-pointer"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 truncate">
                            {apt.clientName}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                          <span className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {apt.service}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Realizado
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <ModalityInlineIcon modality={apt.modality} />
                            {MODALITY_LABELS[apt.modality]}
                          </span>
                        </div>
                      </div>

                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200 shrink-0 whitespace-nowrap">
                        <FileText className="w-3.5 h-3.5" />
                        Ver observações
                      </span>
                    </div>

                    {apt.notes && (
                      <p className="mt-2 pt-2 border-t border-slate-200/60 dark:border-slate-800/70 text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                        {apt.notes}
                      </p>
                    )}
                  </button>
                ) : (
                  /* --- ESTADO: AGENDADO / CONFIRMADO (destaque claro e ações rápidas) --- */
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveAppointment(apt)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveAppointment(apt);
                      }
                    }}
                    className={`group rounded-xl border px-4 py-3.5 transition-colors cursor-pointer ${
                      apt.status === 'confirmado'
                        ? 'border-teal-200 dark:border-teal-800/80 bg-teal-50/45 dark:bg-teal-950/25 hover:border-teal-300 dark:hover:border-teal-700'
                        : 'border-amber-200/90 dark:border-amber-800/70 bg-amber-50/35 dark:bg-amber-950/20 hover:border-amber-300 dark:hover:border-amber-700'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                            {apt.clientName}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                          <span className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 truncate">
                            {apt.service}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap text-xs">
                          <span
                            className={`font-semibold ${
                              apt.status === 'confirmado'
                                ? 'text-teal-800 dark:text-teal-300'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}
                          >
                            {apt.status === 'confirmado'
                              ? 'Confirmado'
                              : 'Aguardando confirmação'}
                          </span>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
                          <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400">
                            <ModalityInlineIcon modality={apt.modality} />
                            {MODALITY_LABELS[apt.modality]}
                          </span>
                          {apt.roomOrAddress && (
                            <>
                              <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-600">·</span>
                              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                                {apt.roomOrAddress}
                              </span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Ações rápidas inline (stopPropagation para não abrir modal acidentalmente) */}
                      <div
                        className="flex items-center gap-1.5 flex-wrap shrink-0"
                        onClick={e => e.stopPropagation()}
                      >
                        {apt.status === 'agendado' && (
                          <button
                            type="button"
                            onClick={() => handleConfirmAppointment(apt.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-800 dark:text-teal-200 bg-white dark:bg-slate-900 border border-teal-200 dark:border-teal-800 hover:bg-teal-700 hover:text-white hover:border-teal-700 dark:hover:bg-teal-600 dark:hover:border-teal-600 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Check className="w-3.5 h-3.5" />
                            Confirmar
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setFormModal({
                              open: true,
                              mode: 'reschedule',
                              date: apt.date,
                              time: apt.startTime,
                              editing: apt,
                            })
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CalendarClock className="w-3.5 h-3.5" />
                          Remarcar
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveAppointment(apt)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/80 hover:bg-emerald-700 hover:text-white hover:border-emerald-700 dark:hover:bg-emerald-600 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Concluir
                        </button>
                      </div>
                    </div>
                  </div>
                )
              ) : blk ? (
                /* --- ESTADO: HORÁRIO BLOQUEADO --- */
                <button
                  type="button"
                  onClick={() => setClickedBlockedSlot(blk)}
                  className="w-full text-left flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600 dark:text-slate-400 min-w-0">
                    <Lock className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
                    <span className="font-medium truncate">{blk.reason}</span>
                    <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-600">·</span>
                    <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-500">
                      Bloqueado
                    </span>
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0 whitespace-nowrap">
                    Liberar
                  </span>
                </button>
              ) : (
                /* --- ESTADO: HORÁRIO VAGO (discreto e clicável) --- */
                <button
                  type="button"
                  onClick={() => setClickedEmptySlot({ date: dateStr, startTime: hour })}
                  className="group w-full text-left flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-transparent hover:bg-teal-50/45 dark:hover:bg-teal-950/20 hover:border-teal-300 dark:hover:border-teal-700 transition-colors cursor-pointer min-h-[48px]"
                >
                  <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-400 dark:text-slate-500 group-hover:text-teal-800 dark:group-hover:text-teal-300 transition-colors">
                    <span className="font-mono tabular-nums">
                      {hour} – {endHour}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Horário vago</span>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 dark:text-slate-500 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors whitespace-nowrap shrink-0">
                    <Plus className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Agendar ou bloquear</span>
                    <span className="sm:hidden">Reservar</span>
                  </span>
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  /* ---------------- Renderização da grade Semanal --------------- */
  const renderWeeklyView = () => {
    const anyMatchInWeek = weekDates.some(dateStr =>
      AGENDA_HOURS.some(hour => {
        const apt = appointmentBySlot.get(`${dateStr}|${hour}`);
        const blk = blockedBySlot.get(`${dateStr}|${hour}`);
        return slotMatchesFilter(apt, blk);
      })
    );

    return (
      <div className="space-y-4">
        {/* Mobile/Tablet: seletor horizontal de dias + grade diária do dia selecionado */}
        <div className="lg:hidden space-y-4">
          <div className="grid grid-cols-7 gap-1.5 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800">
            {weekDates.map(dStr => {
              const dt = parseLocalYYYYMMDD(dStr);
              const isToday = dStr === todayStr;
              const isSelected = dStr === selectedDate;
              const dayCount = appointments.filter(
                a => a.date === dStr && a.status !== 'cancelado'
              ).length;

              return (
                <button
                  key={dStr}
                  type="button"
                  onClick={() => setSelectedDate(dStr)}
                  className={`flex flex-col items-center justify-center py-2 px-1 rounded-xl transition-colors cursor-pointer min-h-[58px] ${
                    isSelected
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : isToday
                      ? 'bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-300'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="text-[10px] font-medium opacity-80">
                    {dt ? WEEKDAY_SHORT_PT[dt.getDay()] : ''}
                  </span>
                  <span className="text-sm font-bold font-mono tabular-nums leading-tight mt-0.5">
                    {dt ? dt.getDate() : ''}
                  </span>
                  <span
                    className={`text-[10px] font-mono tabular-nums mt-0.5 ${
                      isSelected
                        ? 'text-teal-100'
                        : dayCount > 0
                        ? 'text-teal-700 dark:text-teal-400 font-semibold'
                        : 'text-slate-300 dark:text-slate-600'
                    }`}
                  >
                    {dayCount > 0 ? dayCount : '–'}
                  </span>
                </button>
              );
            })}
          </div>
          {renderDailyTimeline(selectedDate)}
        </div>

        {/* Desktop: grade completa 7 dias x horários */}
        <div className="hidden lg:block rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          {!anyMatchInWeek ? (
            <div className="py-16 px-6 text-center">
              <p className="text-base font-bold text-slate-900 dark:text-white">
                Nenhum registro encontrado nesta semana para o filtro selecionado
              </p>
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 cursor-pointer"
              >
                Mostrar todos os horários
              </button>
            </div>
          ) : (
            <table className="w-full min-w-[920px] table-fixed border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="w-16 py-3 px-2 text-right text-[11px] font-medium text-slate-400 dark:text-slate-500">
                    Hora
                  </th>
                  {weekDates.map(dStr => {
                    const dt = parseLocalYYYYMMDD(dStr);
                    const isToday = dStr === todayStr;
                    const dayTotal = appointments.filter(
                      a => a.date === dStr && a.status !== 'cancelado'
                    ).length;

                    return (
                      <th
                        key={dStr}
                        className={`py-3 px-2 text-left border-l border-slate-100 dark:border-slate-800/80 ${
                          isToday ? 'bg-teal-50/55 dark:bg-teal-950/25' : ''
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDate(dStr);
                            setViewMode('day');
                          }}
                          className="w-full flex items-baseline justify-between gap-1 text-left hover:opacity-80 transition-opacity cursor-pointer"
                          title="Abrir visualização diária"
                        >
                          <div className="flex items-baseline gap-1.5">
                            <span
                              className={`text-xs font-medium ${
                                isToday
                                  ? 'text-teal-700 dark:text-teal-400 font-semibold'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {dt ? WEEKDAY_SHORT_PT[dt.getDay()] : ''}
                            </span>
                            <span
                              className={`text-base font-bold font-mono tabular-nums ${
                                isToday
                                  ? 'text-teal-800 dark:text-teal-300'
                                  : 'text-slate-900 dark:text-white'
                              }`}
                            >
                              {dt ? dt.getDate() : ''}
                            </span>
                          </div>
                          <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500 font-normal">
                            {dayTotal > 0 ? `${dayTotal}` : 'livre'}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {AGENDA_HOURS.map(hour => (
                  <tr key={hour}>
                    <td className="py-2 pr-3 pl-2 text-right align-top font-mono tabular-nums text-[11px] font-medium text-slate-400 dark:text-slate-500">
                      {hour}
                    </td>
                    {weekDates.map(dStr => {
                      const apt = appointmentBySlot.get(`${dStr}|${hour}`);
                      const blk = blockedBySlot.get(`${dStr}|${hour}`);
                      const visible = slotMatchesFilter(apt, blk);
                      const isToday = dStr === todayStr;

                      return (
                        <td
                          key={`${dStr}|${hour}`}
                          className={`p-1.5 align-top border-l border-slate-100 dark:border-slate-800/80 h-[72px] ${
                            isToday ? 'bg-teal-50/20 dark:bg-teal-950/10' : ''
                          }`}
                        >
                          {!visible ? (
                            <div className="w-full h-full min-h-[58px]" />
                          ) : apt ? (
                            <button
                              type="button"
                              onClick={() => setActiveAppointment(apt)}
                              className={`w-full h-full min-h-[58px] text-left rounded-lg border px-2 py-1.5 transition-colors cursor-pointer flex flex-col justify-between ${
                                apt.status === 'realizado'
                                  ? 'bg-slate-50/90 dark:bg-slate-950/60 border-slate-200/80 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                                  : apt.status === 'confirmado'
                                  ? 'bg-teal-50/75 dark:bg-teal-950/40 border-teal-200 dark:border-teal-800/80 text-slate-900 dark:text-white hover:border-teal-400 dark:hover:border-teal-600'
                                  : 'bg-amber-50/65 dark:bg-amber-950/30 border-amber-200/90 dark:border-amber-800/70 text-slate-900 dark:text-white hover:border-amber-400 dark:hover:border-amber-600'
                              }`}
                            >
                              <div className="min-w-0">
                                <p
                                  className={`text-xs font-semibold truncate ${
                                    apt.status === 'realizado'
                                      ? 'text-slate-600 dark:text-slate-300'
                                      : 'text-slate-900 dark:text-white'
                                  }`}
                                >
                                  {apt.clientName}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {apt.service}
                                </p>
                              </div>
                              <span
                                className={`text-[10px] font-semibold mt-1 truncate ${
                                  apt.status === 'realizado'
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : apt.status === 'confirmado'
                                    ? 'text-teal-700 dark:text-teal-300'
                                    : 'text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {SHORT_STATUS_LABELS[apt.status]}
                              </span>
                            </button>
                          ) : blk ? (
                            <button
                              type="button"
                              onClick={() => setClickedBlockedSlot(blk)}
                              className="w-full h-full min-h-[58px] text-left rounded-lg border border-slate-200/80 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-800/45 hover:bg-slate-100 dark:hover:bg-slate-800/80 px-2 py-1.5 transition-colors cursor-pointer flex flex-col justify-center"
                            >
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                                <Lock className="w-3 h-3 shrink-0" />
                                {blk.reason}
                              </span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setClickedEmptySlot({ date: dStr, startTime: hour })
                              }
                              className="group w-full h-full min-h-[58px] rounded-lg border border-dashed border-transparent hover:border-teal-300 dark:hover:border-teal-700 hover:bg-teal-50/45 dark:hover:bg-teal-950/25 transition-colors cursor-pointer flex items-center justify-center text-transparent hover:text-teal-700 dark:hover:text-teal-400"
                              aria-label={`Horário vago ${hour} em ${dStr}`}
                            >
                              <span className="inline-flex items-center gap-0.5 text-[11px] font-medium">
                                <Plus className="w-3.5 h-3.5" />
                                Livre
                              </span>
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    );
  };

  const filterOptions: { id: AgendaStatusFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Todos', count: summary.scheduled + summary.open + summary.completed + summary.blocked },
    { id: 'scheduled', label: 'Agendados', count: summary.scheduled },
    { id: 'open', label: 'Vagos', count: summary.open },
    { id: 'completed', label: 'Realizados', count: summary.completed },
  ];

  return (
    <div
      className={
        embedded
          ? 'space-y-6'
          : 'max-w-7xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-12 space-y-6'
      }
    >
      {/* Cabeçalho e ação principal */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1
            className={`${
              embedded ? 'text-2xl' : 'text-2xl sm:text-3xl'
            } font-bold text-slate-900 dark:text-white tracking-tight`}
          >
            Agenda
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Visualize atendimentos confirmados, horários vagos e sessões concluídas em um só lugar.
          </p>
        </div>

        <div className="flex items-center gap-3 self-start md:self-auto">
          {isDirty && (
            <button
              type="button"
              onClick={handleResetDemo}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              title="Restaurar dados iniciais de exemplo"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar exemplo
            </button>
          )}
          <button
            type="button"
            onClick={() => setFormModal({ open: true, mode: 'create', date: selectedDate })}
            className="df-btn-primary"
          >
            <Plus className="w-4 h-4" />
            Novo atendimento
          </button>
        </div>
      </header>

      {/* Resumo rápido (3 cards clicáveis no topo) */}
      <section
        aria-label="Resumo do período"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4"
      >
        <button
          type="button"
          onClick={() => toggleSummaryFilter('scheduled')}
          className={`text-left rounded-2xl border p-5 transition-colors cursor-pointer bg-white dark:bg-slate-900 ${
            statusFilter === 'scheduled'
              ? 'border-teal-600 dark:border-teal-500'
              : 'border-slate-200 dark:border-slate-800 hover:border-teal-300 dark:hover:border-teal-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Agendados no período
            </span>
            <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          </div>
          <p className="mt-2.5 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
            {summary.scheduled}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-mono tabular-nums">{summary.confirmed}</span> confirmados
            <span aria-hidden="true"> · </span>
            <span className="font-mono tabular-nums">{summary.awaitingConfirmation}</span> pendentes
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleSummaryFilter('open')}
          className={`text-left rounded-2xl border p-5 transition-colors cursor-pointer bg-white dark:bg-slate-900 ${
            statusFilter === 'open'
              ? 'border-slate-900 dark:border-slate-200'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Horários vagos
            </span>
            <Clock className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
          </div>
          <p className="mt-2.5 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
            {summary.open}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Disponíveis para agendamento
            {summary.blocked > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{summary.blocked}</span> bloqueado
                {summary.blocked > 1 ? 's' : ''}
              </>
            )}
          </p>
        </button>

        <button
          type="button"
          onClick={() => toggleSummaryFilter('completed')}
          className={`text-left rounded-2xl border p-5 transition-colors cursor-pointer bg-white dark:bg-slate-900 ${
            statusFilter === 'completed'
              ? 'border-emerald-600 dark:border-emerald-500'
              : 'border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Realizados
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2.5 text-3xl font-bold font-mono tabular-nums text-slate-900 dark:text-white leading-none">
            {summary.completed}
          </p>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {summary.completed === 1
              ? '1 atendimento concluído'
              : `${summary.completed} atendimentos concluídos`}
          </p>
        </button>
      </section>

      {/* Barra de controles: navegação de datas, seletor Diária/Semanal e filtro rápido por status */}
      <section
        aria-label="Controles da agenda"
        className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1"
      >
        {/* Esquerda: Navegação de datas + Seletor de período */}
        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => handleShiftDate(-1)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={viewMode === 'week' ? 'Semana anterior' : 'Dia anterior'}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleGoToday}
              disabled={viewMode === 'day' && isSelectedToday}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:text-teal-700 dark:disabled:text-teal-400 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap"
            >
              Hoje
            </button>
            <button
              type="button"
              onClick={() => handleShiftDate(1)}
              className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              aria-label={viewMode === 'week' ? 'Próxima semana' : 'Próximo dia'}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setViewMode('day')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'day'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Diária
            </button>
            <button
              type="button"
              onClick={() => setViewMode('week')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'week'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Semanal
            </button>
          </div>

          <h2 className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white capitalize">
            {headingText}
          </h2>
        </div>

        {/* Direita: Filtro rápido por status */}
        <div
          role="tablist"
          aria-label="Filtrar por status"
          className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 overflow-x-auto max-w-full self-start xl:self-auto"
        >
          {filterOptions.map(opt => {
            const active = statusFilter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(opt.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{opt.label}</span>
                <span
                  className={`font-mono tabular-nums text-[11px] ${
                    active
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {opt.count}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Grade principal */}
      {viewMode === 'day' ? renderDailyTimeline(selectedDate) : renderWeeklyView()}

      {/* Seção discreta de atendimentos cancelados do dia (quando houver) */}
      {viewMode === 'day' && cancelledForDay.length > 0 && statusFilter === 'all' && (
        <section className="pt-2">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 mb-2.5">
            Cancelados neste dia ({cancelledForDay.length})
          </h3>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {cancelledForDay.map(apt => (
              <button
                key={apt.id}
                type="button"
                onClick={() => setActiveAppointment(apt)}
                className="w-full px-4 py-3 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="font-mono tabular-nums text-xs text-slate-400 dark:text-slate-500 line-through shrink-0">
                    {apt.startTime}
                  </span>
                  <span className="text-sm text-slate-500 dark:text-slate-400 line-through truncate">
                    {apt.clientName}
                  </span>
                  <span className="hidden sm:inline text-xs text-slate-400 dark:text-slate-500 truncate">
                    {apt.service}
                  </span>
                </div>
                <span className="text-xs font-medium text-teal-700 dark:text-teal-400 shrink-0 whitespace-nowrap">
                  Ver / Reativar
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Rodapé informativo discreto com legenda de leitura rápida */}
      <footer className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 text-xs text-slate-500 dark:text-slate-400 border-t border-slate-200/70 dark:border-slate-800">
        <div className="flex items-center gap-4 flex-wrap">
          <span>
            <strong className="font-semibold text-teal-800 dark:text-teal-300">Confirmado</strong>{' '}
            · pronto para atendimento
          </span>
          <span>
            <strong className="font-semibold text-amber-800 dark:text-amber-300">Aguardando</strong>{' '}
            · pendente de confirmação
          </span>
          <span>
            <strong className="font-semibold text-emerald-700 dark:text-emerald-400">Realizado</strong>{' '}
            · com observações
          </span>
        </div>
        {!dayHasAnyAppointments && viewMode === 'day' && visibleDailySlots.length > 0 && (
          <span className="text-slate-400 dark:text-slate-500">
            Clique em qualquer horário vago para agendar ou bloquear
          </span>
        )}
      </footer>

      {/* Modais */}
      <AppointmentFormModal
        isOpen={formModal.open}
        mode={formModal.mode}
        initialDate={formModal.date}
        initialTime={formModal.time}
        editingAppointment={formModal.editing}
        appointments={appointments}
        blockedSlots={blockedSlots}
        onClose={() => setFormModal(prev => ({ ...prev, open: false, editing: null }))}
        onSaveCreate={handleCreateAppointment}
        onSaveReschedule={handleRescheduleAppointment}
      />

      <AppointmentDetailModal
        appointment={activeAppointment}
        onClose={() => setActiveAppointment(null)}
        onConfirm={handleConfirmAppointment}
        onRequestReschedule={apt =>
          setFormModal({
            open: true,
            mode: 'reschedule',
            date: apt.date,
            time: apt.startTime,
            editing: apt,
          })
        }
        onComplete={handleCompleteAppointment}
        onCancel={handleCancelAppointment}
        onUpdateNotes={handleUpdateNotes}
        onReopen={handleReopenAppointment}
      />

      <EmptySlotModal
        slot={clickedEmptySlot}
        onClose={() => setClickedEmptySlot(null)}
        onQuickBook={(date, startTime) =>
          setFormModal({ open: true, mode: 'create', date, time: startTime })
        }
        onBlockSlot={handleBlockSlot}
      />

      <BlockedSlotModal
        blocked={clickedBlockedSlot}
        onClose={() => setClickedBlockedSlot(null)}
        onUnblock={handleUnblockSlot}
      />

      {/* Toast sutil de feedback */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl border text-xs sm:text-sm font-medium shadow-lg transition-all ${
            toast.tone === 'warning'
              ? 'bg-amber-950 text-amber-50 border-amber-800'
              : toast.tone === 'info'
              ? 'bg-slate-900 text-white border-slate-700'
              : 'bg-teal-900 text-white border-teal-700'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};
