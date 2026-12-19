import React, { useEffect, useState } from 'react';
import {
  AgendaAppointment,
  AgendaBlockedSlot,
  AgendaModality,
  AGENDA_HOURS,
  AGENDA_SERVICES,
  BLOCK_REASON_SUGGESTIONS,
  MODALITY_LABELS,
  STATUS_LABELS,
  addOneHour,
} from '../../types/agenda';
import { KNOWN_CLIENTS } from '../../data/agendaMockData';
import { formatDateBR, parseLocalYYYYMMDD } from '../../utils/dateUtils';
import {
  X,
  Calendar,
  Clock,
  Check,
  CheckCircle2,
  CalendarClock,
  Ban,
  Phone,
  MapPin,
  Video,
  Building2,
  Home,
  FileText,
  Lock,
  Unlock,
  Plus,
  RotateCcw,
} from 'lucide-react';

const formatLongDatePT = (dateStr: string): string => {
  const dt = parseLocalYYYYMMDD(dateStr);
  if (!dt) return formatDateBR(dateStr);
  return dt.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

const useEscapeKey = (isOpen: boolean, onClose: () => void) => {
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);
};

const ModalityIcon: React.FC<{ modality: AgendaModality; className?: string }> = ({
  modality,
  className = 'w-4 h-4',
}) => {
  if (modality === 'home_care') return <Home className={className} />;
  if (modality === 'online') return <Video className={className} />;
  return <Building2 className={className} />;
};

/* -------------------------------------------------------------------------- */
/* Modal: Novo Atendimento / Remarcar                                         */
/* -------------------------------------------------------------------------- */

interface AppointmentFormModalProps {
  isOpen: boolean;
  mode: 'create' | 'reschedule';
  initialDate: string;
  initialTime?: string;
  editingAppointment?: AgendaAppointment | null;
  appointments: AgendaAppointment[];
  blockedSlots: AgendaBlockedSlot[];
  onClose: () => void;
  onSaveCreate: (data: Omit<AgendaAppointment, 'id'>) => void;
  onSaveReschedule: (appointmentId: string, newDate: string, newStartTime: string, note?: string) => void;
}

export const AppointmentFormModal: React.FC<AppointmentFormModalProps> = ({
  isOpen,
  mode,
  initialDate,
  initialTime,
  editingAppointment,
  appointments,
  blockedSlots,
  onClose,
  onSaveCreate,
  onSaveReschedule,
}) => {
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialTime || '10:00');
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [service, setService] = useState(AGENDA_SERVICES[0].label);
  const [modality, setModality] = useState<AgendaModality>('presencial');
  const [roomOrAddress, setRoomOrAddress] = useState('Sala 02 — Unidade Jardins');
  const [initialStatus, setInitialStatus] = useState<'agendado' | 'confirmado'>('agendado');
  const [notes, setNotes] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEscapeKey(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg('');
    if (mode === 'reschedule' && editingAppointment) {
      setDate(editingAppointment.date);
      setStartTime(editingAppointment.startTime);
      setNotes('');
    } else {
      setDate(initialDate);
      // Escolhe o horário inicial passado ou o primeiro horário vago do dia
      const occupied = new Set(
        appointments
          .filter(a => a.date === initialDate && a.status !== 'cancelado')
          .map(a => a.startTime)
      );
      blockedSlots
        .filter(b => b.date === initialDate)
        .forEach(b => occupied.add(b.startTime));
      const firstFree = AGENDA_HOURS.find(h => !occupied.has(h)) || AGENDA_HOURS[0];
      setStartTime(initialTime && !occupied.has(initialTime) ? initialTime : firstFree);
      setClientName('');
      setClientPhone('');
      setService(AGENDA_SERVICES[0].label);
      setModality('presencial');
      setRoomOrAddress('Sala 02 — Unidade Jardins');
      setInitialStatus('agendado');
      setNotes('');
    }
  }, [isOpen, mode, initialDate, initialTime, editingAppointment, appointments, blockedSlots]);

  if (!isOpen) return null;

  const isSlotUnavailable = (checkDate: string, checkTime: string): boolean => {
    const busyApt = appointments.some(
      a =>
        a.date === checkDate &&
        a.startTime === checkTime &&
        a.status !== 'cancelado' &&
        a.id !== editingAppointment?.id
    );
    const busyBlock = blockedSlots.some(
      b => b.date === checkDate && b.startTime === checkTime
    );
    return busyApt || busyBlock;
  };

  const handleSelectQuickClient = (name: string) => {
    const found = KNOWN_CLIENTS.find(c => c.name === name);
    if (!found) return;
    setClientName(found.name);
    setClientPhone(found.phone);
    setService(found.defaultService);
  };

  const handleModalityChange = (next: AgendaModality) => {
    setModality(next);
    if (next === 'presencial') setRoomOrAddress('Sala 02 — Unidade Jardins');
    else if (next === 'online') setRoomOrAddress('Teleconsulta Segura Digital Fisio');
    else setRoomOrAddress('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!date || !startTime) {
      setErrorMsg('Selecione uma data e um horário.');
      return;
    }

    if (isSlotUnavailable(date, startTime)) {
      setErrorMsg('Este horário já está ocupado ou bloqueado. Escolha outro intervalo.');
      return;
    }

    if (mode === 'reschedule' && editingAppointment) {
      onSaveReschedule(editingAppointment.id, date, startTime, notes.trim() || undefined);
      onClose();
      return;
    }

    if (!clientName.trim()) {
      setErrorMsg('Informe o nome do cliente para confirmar o agendamento.');
      return;
    }

    const svcMeta = AGENDA_SERVICES.find(s => s.label === service);
    onSaveCreate({
      date,
      startTime,
      endTime: addOneHour(startTime),
      clientName: clientName.trim(),
      clientPhone: clientPhone.trim() || '(11) 99999-0000',
      service,
      modality,
      status: initialStatus,
      roomOrAddress:
        roomOrAddress.trim() ||
        (modality === 'online'
          ? 'Teleconsulta Segura Digital Fisio'
          : modality === 'home_care'
          ? 'Atendimento em domicílio'
          : 'Sala 02 — Unidade Jardins'),
      durationMinutes: svcMeta?.duration || 60,
      sessionValue: svcMeta?.value || 180,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'reschedule' ? 'Remarcar atendimento' : 'Novo atendimento'}
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              {mode === 'reschedule' ? 'Remarcar atendimento' : 'Novo atendimento'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mode === 'reschedule' && editingAppointment
                ? `${editingAppointment.clientName} · ${editingAppointment.service}`
                : 'Preencha os dados para incluir na grade da agenda.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 text-xs font-medium text-rose-800 dark:text-rose-200">
              {errorMsg}
            </div>
          )}

          {mode === 'create' && (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Cliente
                  </label>
                  <select
                    aria-label="Selecionar cliente cadastrado"
                    defaultValue=""
                    onChange={e => {
                      if (e.target.value) handleSelectQuickClient(e.target.value);
                      e.target.value = '';
                    }}
                    className="text-[11px] font-medium text-teal-700 dark:text-teal-400 bg-transparent hover:underline cursor-pointer outline-none"
                  >
                    <option value="">Preencher de recentes...</option>
                    {KNOWN_CLIENTS.map(c => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  required
                  value={clientName}
                  onChange={e => setClientName(e.target.value)}
                  placeholder="Nome completo do paciente"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Telefone / WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={clientPhone}
                    onChange={e => setClientPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Serviço / procedimento
                  </label>
                  <select
                    value={service}
                    onChange={e => setService(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                  >
                    {AGENDA_SERVICES.map(item => (
                      <option key={item.label} value={item.label}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Data
              </label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Horário (60 min)
              </label>
              <select
                value={startTime}
                onChange={e => setStartTime(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 font-mono tabular-nums"
              >
                {AGENDA_HOURS.map(hour => {
                  const busy = isSlotUnavailable(date, hour);
                  return (
                    <option key={hour} value={hour} disabled={busy}>
                      {hour} – {addOneHour(hour)}{busy ? ' (ocupado)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          {mode === 'create' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Modalidade
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    {(['presencial', 'home_care', 'online'] as AgendaModality[]).map(opt => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => handleModalityChange(opt)}
                        className={`px-2 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                          modality === opt
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {opt === 'presencial' ? 'Clínica' : opt === 'home_care' ? 'Home' : 'Online'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Status inicial
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
                    <button
                      type="button"
                      onClick={() => setInitialStatus('agendado')}
                      className={`px-2 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        initialStatus === 'agendado'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Agendado
                    </button>
                    <button
                      type="button"
                      onClick={() => setInitialStatus('confirmado')}
                      className={`px-2 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        initialStatus === 'confirmado'
                          ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      Confirmado
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  {modality === 'home_care'
                    ? 'Endereço do atendimento'
                    : modality === 'online'
                    ? 'Sala virtual'
                    : 'Sala / unidade'}
                </label>
                <input
                  type="text"
                  value={roomOrAddress}
                  onChange={e => setRoomOrAddress(e.target.value)}
                  placeholder={
                    modality === 'home_care' ? 'Rua, número, bairro' : 'Ex.: Sala 02 — Unidade Jardins'
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {mode === 'reschedule' ? 'Observação da remarcação (opcional)' : 'Observações iniciais (opcional)'}
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder={
                mode === 'reschedule'
                  ? 'Ex.: Remarcado a pedido do paciente.'
                  : 'Queixa principal, orientações ou lembrete rápido...'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors cursor-pointer whitespace-nowrap"
            >
              {mode === 'reschedule' ? 'Salvar novo horário' : 'Confirmar agendamento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Modal: Detalhes e Ações Rápidas do Atendimento                             */
/* -------------------------------------------------------------------------- */

interface AppointmentDetailModalProps {
  appointment: AgendaAppointment | null;
  onClose: () => void;
  onConfirm: (id: string) => void;
  onRequestReschedule: (appointment: AgendaAppointment) => void;
  onComplete: (id: string, notes: string) => void;
  onCancel: (id: string, reason?: string) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  onReopen: (id: string) => void;
}

export const AppointmentDetailModal: React.FC<AppointmentDetailModalProps> = ({
  appointment,
  onClose,
  onConfirm,
  onRequestReschedule,
  onComplete,
  onCancel,
  onUpdateNotes,
  onReopen,
}) => {
  const [subMode, setSubMode] = useState<'view' | 'complete' | 'cancel' | 'editNotes'>('view');
  const [draftNotes, setDraftNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');

  useEscapeKey(Boolean(appointment), onClose);

  useEffect(() => {
    if (!appointment) return;
    setSubMode('view');
    setDraftNotes(appointment.notes || '');
    setCancelReason('');
  }, [appointment]);

  if (!appointment) return null;

  const isPending = appointment.status === 'agendado' || appointment.status === 'confirmado';
  const isCompleted = appointment.status === 'realizado';
  const isCancelled = appointment.status === 'cancelado';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes do atendimento de ${appointment.clientName}`}
    >
      <div
        className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span
                className={
                  appointment.status === 'confirmado'
                    ? 'text-teal-700 dark:text-teal-400 font-semibold'
                    : appointment.status === 'agendado'
                    ? 'text-amber-700 dark:text-amber-400 font-semibold'
                    : appointment.status === 'realizado'
                    ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400 font-semibold'
                }
              >
                {STATUS_LABELS[appointment.status]}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {appointment.startTime} – {appointment.endTime}
              </span>
            </div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-white mt-1 truncate">
              {appointment.clientName}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-0.5">
              {appointment.service}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Informações principais em lista limpa sem excesso de caixas */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-3.5 gap-x-6 text-sm pb-5 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Data</dt>
                <dd className="text-slate-900 dark:text-slate-100 capitalize">
                  {formatLongDatePT(appointment.date)}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Contato</dt>
                <dd className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                  {appointment.clientPhone}
                </dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5 sm:col-span-2">
              <ModalityIcon modality={appointment.modality} className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              <div>
                <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {MODALITY_LABELS[appointment.modality]}
                </dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  {appointment.roomOrAddress || MODALITY_LABELS[appointment.modality]}
                </dd>
              </div>
            </div>
            {appointment.sessionValue !== undefined && (
              <div className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-transparent shrink-0 mt-0.5 hidden" aria-hidden="true" />
                <div>
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Valor da sessão</dt>
                  <dd className="text-slate-900 dark:text-slate-100 font-mono tabular-nums">
                    R$ {appointment.sessionValue.toFixed(2).replace('.', ',')}
                  </dd>
                </div>
              </div>
            )}
          </dl>

          {/* Modo: Conclusão com observações */}
          {subMode === 'complete' && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Observações / evolução registrada (opcional)
              </label>
              <textarea
                rows={4}
                autoFocus
                value={draftNotes}
                onChange={e => setDraftNotes(e.target.value)}
                placeholder="Descreva condutas realizadas, resposta do paciente e próximos passos..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 resize-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSubMode('view')}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onComplete(appointment.id, draftNotes.trim());
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500 cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Marcar como realizado
                </button>
              </div>
            </div>
          )}

          {/* Modo: Cancelamento com confirmação inline */}
          {subMode === 'cancel' && (
            <div className="space-y-3">
              <p className="text-sm text-slate-700 dark:text-slate-200">
                Ao cancelar, o horário{' '}
                <span className="font-mono font-semibold tabular-nums">
                  {appointment.startTime} – {appointment.endTime}
                </span>{' '}
                ficará vago novamente para novos agendamentos.
              </p>
              <input
                type="text"
                value={cancelReason}
                onChange={e => setCancelReason(e.target.value)}
                placeholder="Motivo do cancelamento (opcional)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSubMode('view')}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Manter agendamento
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onCancel(appointment.id, cancelReason.trim() || undefined);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-rose-700 hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5" />
                  Confirmar cancelamento
                </button>
              </div>
            </div>
          )}

          {/* Modo: Editar observações */}
          {subMode === 'editNotes' && (
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Observações do atendimento
              </label>
              <textarea
                rows={4}
                autoFocus
                value={draftNotes}
                onChange={e => setDraftNotes(e.target.value)}
                placeholder="Adicione observações clínicas, evolução ou recomendações..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 resize-none"
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setDraftNotes(appointment.notes || '');
                    setSubMode('view');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateNotes(appointment.id, draftNotes.trim());
                    setSubMode('view');
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
                >
                  Salvar observações
                </button>
              </div>
            </div>
          )}

          {/* Modo padrão: leitura + ações rápidas */}
          {subMode === 'view' && (
            <>
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
                    <FileText className="w-3.5 h-3.5 text-slate-400" />
                    {isCompleted ? 'Observações registradas' : 'Observações'}
                  </span>
                  {!isCancelled && (
                    <button
                      type="button"
                      onClick={() => setSubMode('editNotes')}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
                    >
                      {appointment.notes ? 'Editar' : 'Adicionar nota'}
                    </button>
                  )}
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 rounded-xl p-3.5">
                  {appointment.notes || 'Nenhuma observação registrada para este atendimento.'}
                </p>
                {isCancelled && appointment.cancelledReason && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                    Motivo informado: {appointment.cancelledReason}
                  </p>
                )}
              </div>

              {isPending && (
                <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  {appointment.status === 'agendado' && (
                    <button
                      type="button"
                      onClick={() => {
                        onConfirm(appointment.id);
                        onClose();
                      }}
                      className="col-span-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      Confirmar presença
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSubMode('complete')}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                      appointment.status === 'confirmado'
                        ? 'col-span-2 text-white bg-emerald-700 hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                        : 'text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800/80'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Concluir
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onRequestReschedule(appointment);
                    }}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                  >
                    <CalendarClock className="w-4 h-4" />
                    Remarcar
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubMode('cancel')}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-950/70 border border-rose-200/80 dark:border-rose-800/60 transition-colors cursor-pointer ${
                      appointment.status === 'agendado' ? 'col-span-2' : ''
                    }`}
                  >
                    <Ban className="w-4 h-4" />
                    Cancelar atendimento
                  </button>
                </div>
              )}

              {isCancelled && (
                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      onReopen(appointment.id);
                      onClose();
                    }}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/50 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/50 cursor-pointer"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reativar atendimento
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Modal: Horário Vago (Agendar ou Bloquear)                                  */
/* -------------------------------------------------------------------------- */

interface EmptySlotModalProps {
  slot: { date: string; startTime: string } | null;
  onClose: () => void;
  onQuickBook: (date: string, startTime: string) => void;
  onBlockSlot: (date: string, startTime: string, reason: string) => void;
}

export const EmptySlotModal: React.FC<EmptySlotModalProps> = ({
  slot,
  onClose,
  onQuickBook,
  onBlockSlot,
}) => {
  const [step, setStep] = useState<'choose' | 'block'>('choose');
  const [reason, setReason] = useState('Intervalo pessoal');

  useEscapeKey(Boolean(slot), onClose);

  useEffect(() => {
    if (slot) {
      setStep('choose');
      setReason('Intervalo pessoal');
    }
  }, [slot]);

  if (!slot) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Ações para o horário ${slot.startTime}`}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 capitalize">
              {formatLongDatePT(slot.date)}
            </p>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
              {slot.startTime} – {addOneHour(slot.startTime)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5">
          {step === 'choose' ? (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onQuickBook(slot.date, slot.startTime);
                }}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white transition-colors text-left cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <div>
                  <span className="block text-sm font-semibold">Novo atendimento</span>
                  <span className="block text-xs text-teal-100">
                    Agendar cliente neste horário
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setStep('block')}
                className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 transition-colors text-left cursor-pointer"
              >
                <Lock className="w-4 h-4 shrink-0 text-slate-500 dark:text-slate-400" />
                <div>
                  <span className="block text-sm font-semibold">Bloquear horário</span>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Reservar para almoço, reunião ou pausa
                  </span>
                </div>
              </button>
            </div>
          ) : (
            <form
              onSubmit={e => {
                e.preventDefault();
                onBlockSlot(slot.date, slot.startTime, reason.trim() || 'Horário bloqueado');
                onClose();
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Motivo do bloqueio
                </label>
                <input
                  type="text"
                  autoFocus
                  value={reason}
                  onChange={e => setReason(e.target.value)}
                  placeholder="Ex.: Almoço, reunião clínica..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
                />
                <div className="flex flex-wrap gap-1.5 mt-2.5">
                  {BLOCK_REASON_SUGGESTIONS.map(item => (
                    <button
                      key={item}
                      type="button"
                      onClick={() => setReason(item)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        reason === item
                          ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setStep('choose')}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Voltar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white cursor-pointer"
                >
                  Confirmar bloqueio
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Modal: Horário Bloqueado (Desbloquear)                                     */
/* -------------------------------------------------------------------------- */

interface BlockedSlotModalProps {
  blocked: AgendaBlockedSlot | null;
  onClose: () => void;
  onUnblock: (id: string) => void;
}

export const BlockedSlotModal: React.FC<BlockedSlotModalProps> = ({
  blocked,
  onClose,
  onUnblock,
}) => {
  useEscapeKey(Boolean(blocked), onClose);

  if (!blocked) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Horário bloqueado"
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Horário bloqueado
            </p>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-0.5">
              {blocked.startTime} – {blocked.endTime}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          <div className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
            <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
            <div>
              <p className="capitalize">{formatLongDatePT(blocked.date)}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Motivo: <span className="font-medium text-slate-700 dark:text-slate-200">{blocked.reason}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={() => {
                onUnblock(blocked.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 cursor-pointer"
            >
              <Unlock className="w-3.5 h-3.5" />
              Liberar horário
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
