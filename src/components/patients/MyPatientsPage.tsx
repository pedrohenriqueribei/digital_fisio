import React, { useEffect, useMemo, useState } from 'react';
import { Appointment, User } from '../../types';
import { formatDateBR, getLocalDateYYYYMMDD } from '../../utils/dateUtils';
import { maskPhone } from '../../utils/maskUtils';
import {
  ArrowLeft,
  Search,
  X,
  Users,
  Phone,
  Mail,
  Calendar,
  FileText,
  Activity,
  ChevronRight,
  Clock,
  CheckCircle2,
  Building2,
  Home,
} from 'lucide-react';

export interface ServedPatientRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatar?: string;
  totalAppointments: number;
  completedCount: number;
  scheduledCount: number;
  cancelledCount: number;
  lastAppointmentDate: string;
  lastAppointmentTime: string;
  nextAppointmentDate?: string;
  nextAppointmentTime?: string;
  status: 'ativo' | 'inativo';
  hasHomeCare: boolean;
  hasSocial: boolean;
  appointments: Appointment[];
}

/**
 * Agrupa estritamente os agendamentos por patientId único, garantindo
 * consistência exata com o contador do card "Pessoas Atendidas"
 * (new Set(appointments.map(a => a.patientId)).size).
 */
export function buildServedPatientsFromAppointments(
  appointments: Appointment[],
  allPatients: User[] = []
): ServedPatientRecord[] {
  const profileById = new Map<string, User>();
  for (const p of allPatients) {
    profileById.set(p.id, p);
  }

  const grouped = new Map<string, Appointment[]>();
  for (const apt of appointments) {
    const existing = grouped.get(apt.patientId);
    if (existing) existing.push(apt);
    else grouped.set(apt.patientId, [apt]);
  }

  const todayStr = getLocalDateYYYYMMDD();
  const records: ServedPatientRecord[] = [];

  for (const [patientId, rawList] of grouped.entries()) {
    const sorted = [...rawList].sort((a, b) =>
      `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)
    );
    const profile = profileById.get(patientId);
    const latest = sorted[0];

    const completedCount = sorted.filter(a => a.status === 'completed').length;
    const scheduledCount = sorted.filter(a => a.status === 'scheduled').length;
    const cancelledCount = sorted.filter(a => a.status === 'cancelled').length;

    // Prioriza última consulta realizada ou mais recente até hoje; senão a mais recente geral
    const pastOrCompleted = sorted.find(
      a => a.status === 'completed' || (a.date <= todayStr && a.status !== 'cancelled')
    );
    const lastRef = pastOrCompleted || latest;

    // Próxima consulta agendada (mais próxima a partir de hoje)
    const upcomingScheduled = [...sorted]
      .filter(a => a.status === 'scheduled' && a.date >= todayStr)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))[0];

    const fallbackWithPhone = sorted.find(a => Boolean(a.patientPhone));
    const fallbackWithEmail = sorted.find(a => Boolean(a.patientEmail));

    records.push({
      id: patientId,
      name: profile?.name || latest?.patientName || 'Paciente',
      email: profile?.email || fallbackWithEmail?.patientEmail || '',
      phone: profile?.phone || fallbackWithPhone?.patientPhone || '',
      avatar: profile?.avatar,
      totalAppointments: sorted.length,
      completedCount,
      scheduledCount,
      cancelledCount,
      lastAppointmentDate: lastRef?.date || '',
      lastAppointmentTime: lastRef?.time || '',
      nextAppointmentDate: upcomingScheduled?.date,
      nextAppointmentTime: upcomingScheduled?.time,
      status: completedCount > 0 || scheduledCount > 0 ? 'ativo' : 'inativo',
      hasHomeCare: sorted.some(a => Boolean(a.isHomeCare)),
      hasSocial: sorted.some(a => Boolean(a.isSocial)),
      appointments: sorted,
    });
  }

  return records.sort((a, b) =>
    `${b.lastAppointmentDate} ${b.lastAppointmentTime}`.localeCompare(
      `${a.lastAppointmentDate} ${a.lastAppointmentTime}`
    )
  );
}

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const PatientAvatar: React.FC<{ name: string; avatar?: string; size?: 'sm' | 'md' }> = ({
  name,
  avatar,
  size = 'sm',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const dim = size === 'md' ? 'w-12 h-12 text-sm' : 'w-10 h-10 text-xs';

  if (avatar && !imgFailed) {
    return (
      <img
        src={avatar}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${dim} rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${dim} rounded-full bg-teal-50 dark:bg-teal-950/70 border border-teal-200/80 dark:border-teal-800/80 text-teal-800 dark:text-teal-300 font-bold flex items-center justify-center shrink-0`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </div>
  );
};

interface MyPatientsPageProps {
  patients: ServedPatientRecord[];
  onBack: () => void;
  onViewDetails: (patientId: string) => void;
  onOpenRecord: (patientId: string) => void;
  onOpenJourney: (patientId: string) => void;
  onGoToMatching?: () => void;
  onGoToAgenda?: () => void;
}

export const MyPatientsPage: React.FC<MyPatientsPageProps> = ({
  patients,
  onBack,
  onViewDetails,
  onOpenRecord,
  onOpenJourney,
  onGoToMatching,
  onGoToAgenda,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'ativo' | 'scheduled'>('all');
  const [selectedPatient, setSelectedPatient] = useState<ServedPatientRecord | null>(null);

  useEffect(() => {
    if (!selectedPatient) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedPatient(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedPatient]);

  const counts = useMemo(() => {
    return {
      all: patients.length,
      ativo: patients.filter(p => p.status === 'ativo').length,
      scheduled: patients.filter(p => p.scheduledCount > 0).length,
    };
  }, [patients]);

  const filteredPatients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = searchQuery.replace(/\D/g, '');

    return patients.filter(p => {
      if (statusFilter === 'ativo' && p.status !== 'ativo') return false;
      if (statusFilter === 'scheduled' && p.scheduledCount === 0) return false;

      if (!q) return true;
      const matchesName = p.name.toLowerCase().includes(q);
      const matchesEmail = p.email.toLowerCase().includes(q);
      const phoneDigits = p.phone.replace(/\D/g, '');
      const matchesPhone =
        p.phone.toLowerCase().includes(q) || (qDigits.length > 0 && phoneDigits.includes(qDigits));

      return matchesName || matchesEmail || matchesPhone;
    });
  }, [patients, searchQuery, statusFilter]);

  const hasActiveFilter = searchQuery.trim().length > 0 || statusFilter !== 'all';

  return (
    <div className="space-y-6">
      {/* Cabeçalho principal */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-xs space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao painel</span>
            </button>

            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Meus Pacientes
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                Gerencie seus pacientes e assessorados cadastrados
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right shrink-0">
            <span className="block text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white font-mono tabular-nums leading-none">
              {patients.length}
            </span>
            <span className="block text-xs text-slate-500 dark:text-slate-400 mt-1">
              {patients.length === 1 ? 'pessoa atendida' : 'pessoas atendidas'}
            </span>
          </div>
        </div>

        {/* Busca em tempo real + filtros rápidos */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-slate-800">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Buscar por nome, e-mail ou telefone..."
              aria-label="Buscar pacientes por nome, e-mail ou telefone"
              className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/60 focus:bg-white dark:focus:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div
            role="tablist"
            aria-label="Filtrar pacientes"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start md:self-auto"
          >
            {[
              { id: 'all' as const, label: 'Todos', count: counts.all },
              { id: 'ativo' as const, label: 'Ativos', count: counts.ativo },
              { id: 'scheduled' as const, label: 'Com retorno', count: counts.scheduled },
            ].map(tab => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs font-semibold'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      active
                        ? 'text-teal-700 dark:text-teal-400'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Lista / Tabela responsiva */}
      {patients.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-16 px-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 dark:text-slate-500 mx-auto mb-4">
            <Users className="w-6 h-6" />
          </div>
          <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Nenhum paciente cadastrado ainda
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5 max-w-md mx-auto">
            Assim que pacientes ou assessorados realizarem um agendamento com você, eles aparecerão listados aqui com histórico e acesso ao prontuário.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
            {onGoToAgenda && (
              <button
                type="button"
                onClick={onGoToAgenda}
                className="df-btn-primary w-full sm:w-auto"
              >
                <Calendar className="w-4 h-4" />
                Ir para a Agenda
              </button>
            )}
            {onGoToMatching && (
              <button
                type="button"
                onClick={onGoToMatching}
                className="df-btn-secondary w-full sm:w-auto"
              >
                Ver Pacientes Sugeridos
              </button>
            )}
          </div>
        </div>
      ) : filteredPatients.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 py-14 px-6 text-center">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            Nenhum paciente encontrado
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Não encontramos resultados para{' '}
            {searchQuery.trim() ? (
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                “{searchQuery.trim()}”
              </span>
            ) : (
              'o filtro selecionado'
            )}
            .
          </p>
          {hasActiveFilter && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
              className="mt-5 px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors cursor-pointer"
            >
              Limpar filtros
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
          {/* Desktop: Tabela limpa */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Paciente</th>
                  <th className="py-3.5 px-4">Contato</th>
                  <th className="py-3.5 px-4">Última consulta</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                {filteredPatients.map(patient => (
                  <tr
                    key={patient.id}
                    onClick={() => onViewDetails(patient.id)}
                    className="group hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    <td className="py-4 px-5">
                      <div className="flex items-center gap-3 min-w-0">
                        <PatientAvatar name={patient.name} avatar={patient.avatar} />
                        <div className="min-w-0">
                          <span className="block font-semibold text-slate-900 dark:text-white truncate">
                            {patient.name}
                          </span>
                          <span className="block text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                            <span className="font-mono tabular-nums">
                              {patient.totalAppointments}
                            </span>{' '}
                            {patient.totalAppointments === 1 ? 'atendimento' : 'atendimentos'}
                            {patient.hasHomeCare && (
                              <>
                                <span aria-hidden="true"> · </span>
                                Home Care
                              </>
                            )}
                            {patient.hasSocial && (
                              <>
                                <span aria-hidden="true"> · </span>
                                Social
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <div className="space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                        <div className="font-mono tabular-nums">
                          {patient.phone ? maskPhone(patient.phone) : 'Telefone não informado'}
                        </div>
                        <div className="text-slate-500 dark:text-slate-400 truncate max-w-[230px]">
                          {patient.email || 'E-mail não informado'}
                        </div>
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <div className="space-y-0.5 text-xs">
                        <div className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
                          {patient.lastAppointmentDate
                            ? formatDateBR(patient.lastAppointmentDate)
                            : '—'}
                          {patient.lastAppointmentTime && (
                            <span className="text-slate-400 dark:text-slate-500 font-normal">
                              {' '}
                              às {patient.lastAppointmentTime}
                            </span>
                          )}
                        </div>
                        {patient.nextAppointmentDate && (
                          <div className="text-teal-700 dark:text-teal-400 font-medium">
                            Próxima: <span className="font-mono tabular-nums">{formatDateBR(patient.nextAppointmentDate)}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-4 px-4">
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                          patient.status === 'ativo'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        {patient.status === 'ativo' ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>

                    <td
                      className="py-4 px-5 text-right"
                      onClick={e => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenRecord(patient.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Prontuário
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewDetails(patient.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Detalhes
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: Cards responsivos */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filteredPatients.map(patient => (
              <div key={patient.id} className="p-4 space-y-3">
                <button
                  type="button"
                  onClick={() => onViewDetails(patient.id)}
                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <PatientAvatar name={patient.name} avatar={patient.avatar} />
                    <div className="min-w-0">
                      <span className="block text-sm font-bold text-slate-900 dark:text-white truncate">
                        {patient.name}
                      </span>
                      <span
                        className={`block text-xs font-medium mt-0.5 ${
                          patient.status === 'ativo'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {patient.status === 'ativo' ? 'Ativo' : 'Inativo'}
                        <span aria-hidden="true" className="text-slate-300 dark:text-slate-600"> · </span>
                        <span className="text-slate-500 dark:text-slate-400 font-normal">
                          <span className="font-mono tabular-nums">{patient.totalAppointments}</span>{' '}
                          {patient.totalAppointments === 1 ? 'consulta' : 'consultas'}
                        </span>
                      </span>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                </button>

                <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300 pl-[52px]">
                  <div className="font-mono tabular-nums">
                    {patient.phone ? maskPhone(patient.phone) : 'Telefone não informado'}
                  </div>
                  <div className="text-slate-500 dark:text-slate-400 truncate">
                    {patient.email || 'E-mail não informado'}
                  </div>
                  {patient.lastAppointmentDate && (
                    <div className="text-slate-500 dark:text-slate-400 pt-0.5">
                      Última consulta:{' '}
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 font-medium">
                        {formatDateBR(patient.lastAppointmentDate)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pl-[52px] pt-1">
                  <button
                    type="button"
                    onClick={() => onOpenRecord(patient.id)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    Prontuário
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewDetails(patient.id)}
                    className="inline-flex items-center justify-center gap-1 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    Detalhes
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modal de detalhes do paciente */}
      {selectedPatient && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
          onClick={() => setSelectedPatient(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Detalhes de ${selectedPatient.name}`}
        >
          <div
            className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3.5 min-w-0">
                <PatientAvatar
                  name={selectedPatient.name}
                  avatar={selectedPatient.avatar}
                  size="md"
                />
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                    {selectedPatient.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    <span
                      className={
                        selectedPatient.status === 'ativo'
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'font-medium'
                      }
                    >
                      {selectedPatient.status === 'ativo' ? 'Ativo' : 'Inativo'}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">
                      {selectedPatient.totalAppointments}
                    </span>{' '}
                    {selectedPatient.totalAppointments === 1 ? 'consulta' : 'consultas'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Contato */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-5 border-b border-slate-100 dark:border-slate-800 text-sm">
                <div className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Telefone / WhatsApp
                    </span>
                    {selectedPatient.phone ? (
                      <a
                        href={`tel:${selectedPatient.phone.replace(/\D/g, '')}`}
                        className="font-mono tabular-nums text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-400"
                      >
                        {maskPhone(selectedPatient.phone)}
                      </a>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">Não informado</span>
                    )}
                  </div>
                </div>
                <div className="flex items-start gap-2.5 min-w-0">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      E-mail
                    </span>
                    {selectedPatient.email ? (
                      <a
                        href={`mailto:${selectedPatient.email}`}
                        className="text-slate-900 dark:text-slate-100 hover:text-teal-700 dark:hover:text-teal-400 truncate block"
                      >
                        {selectedPatient.email}
                      </a>
                    ) : (
                      <span className="text-slate-400 dark:text-slate-500">Não informado</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Resumo numérico */}
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="py-3 px-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                  <span className="block text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
                    {selectedPatient.scheduledCount}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Agendadas
                  </span>
                </div>
                <div className="py-3 px-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                  <span className="block text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    {selectedPatient.completedCount}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Concluídas
                  </span>
                </div>
                <div className="py-3 px-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                  <span className="block text-xl font-bold font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {selectedPatient.cancelledCount}
                  </span>
                  <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Canceladas
                  </span>
                </div>
              </div>

              {/* Histórico de consultas */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Histórico de atendimentos
                </h3>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200/80 dark:border-slate-800 overflow-hidden max-h-52 overflow-y-auto">
                  {selectedPatient.appointments.map(apt => (
                    <div
                      key={apt.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs bg-white dark:bg-slate-900"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex items-center gap-2 text-slate-800 dark:text-slate-100 font-medium">
                          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="font-mono tabular-nums">
                            {formatDateBR(apt.date)} · {apt.time}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 pl-5">
                          {apt.isHomeCare ? (
                            <>
                              <Home className="w-3 h-3" />
                              <span>Home Care</span>
                            </>
                          ) : (
                            <>
                              <Building2 className="w-3 h-3" />
                              <span>Na clínica</span>
                            </>
                          )}
                        </div>
                      </div>
                      <span
                        className={`font-semibold shrink-0 ${
                          apt.status === 'completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : apt.status === 'scheduled'
                            ? 'text-teal-700 dark:text-teal-400'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {apt.status === 'completed'
                          ? 'Realizada'
                          : apt.status === 'scheduled'
                          ? 'Agendada'
                          : 'Cancelada'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Ações */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedPatient.id;
                    setSelectedPatient(null);
                    onOpenRecord(id);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 transition-colors cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  Abrir Prontuário (PEP)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = selectedPatient.id;
                    setSelectedPatient(null);
                    onOpenJourney(id);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-teal-800 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 border border-teal-200 dark:border-teal-800 hover:bg-teal-100 dark:hover:bg-teal-900/60 transition-colors cursor-pointer"
                >
                  <Activity className="w-4 h-4" />
                  Jornada Clínica (D3)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
