import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import {
  Calendar,
  Clock,
  Users,
  DollarSign,
  Video,
  FileText,
  Sparkles,
  ShieldCheck,
  Activity,
  ChevronRight,
  ArrowUpRight,
  Home,
  SlidersHorizontal,
  ExternalLink,
  CalendarPlus,
} from 'lucide-react';
import {
  Appointment,
  User,
  resolveMinAdvanceHours,
} from '../../types';
import { PsychologicalRecord } from '../../types/psychologicalRecord';
import { ServedPatientRecord } from '../patients/MyPatientsPage';
import {
  formatDateBR,
  getLocalDateYYYYMMDD,
  formatMinAdvanceLabel,
} from '../../utils/dateUtils';

export type DashboardNavTarget =
  | 'dashboard'
  | 'agenda'
  | 'availability'
  | 'records'
  | 'matching'
  | 'patients'
  | 'profile'
  | 'journey'
  | 'forms';

interface ProfessionalDashboardOverviewProps {
  user: User | null;
  appointments: Appointment[];
  servedPatients: ServedPatientRecord[];
  activeSlots: number;
  activeSocialSlots: number;
  highMatchCount: number;
  totalMatches: number;
  unreadFormsCount: number;
  psychologicalRecords: PsychologicalRecord[];
  hourlyRate: number;
  sessionDuration: number;
  onNavigateTab: (tab: DashboardNavTarget) => void;
  onJoinRoom: (appointment: Appointment) => void;
  onOpenPatientDetail: (patientId: string) => void;
  onOpenRecord: (patientId: string) => void;
  onOpenMedicalRecordModal: (appointment: Appointment) => void;
  onViewPublicProfile?: () => void;
}

type ChartMode = 'upcoming7' | 'last30' | 'status';

interface DashboardChartDatum {
  label: string;
  fullLabel: string;
  total: number;
  agendadas?: number;
  concluidas?: number;
  color?: string;
}

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

const formatBRL = (value: number): string =>
  value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });

const shiftLocalDate = (baseDate: Date, deltaDays: number): Date => {
  const next = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + deltaDays);
  return next;
};

const toShortDayLabel = (dateObj: Date): string => {
  const dd = String(dateObj.getDate()).padStart(2, '0');
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  return `${WEEKDAY_SHORT[dateObj.getDay()]} ${dd}/${mm}`;
};

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'P';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase();
};

const STATUS_LABELS: Record<Appointment['status'], string> = {
  scheduled: 'Agendada',
  in_progress: 'Em andamento',
  completed: 'Concluída',
  cancelled: 'Cancelada',
};

interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    name?: string;
    payload?: {
      label: string;
      fullLabel?: string;
      agendadas?: number;
      concluidas?: number;
      total?: number;
    };
  }>;
}

const CustomChartTooltip: React.FC<ChartTooltipProps> = ({ active, payload }) => {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload;
  if (!row) return null;

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3.5 py-2.5 shadow-md text-xs space-y-1">
      <p className="font-semibold text-slate-900 dark:text-white">
        {row.fullLabel || row.label}
      </p>
      {payload.map((entry, idx) => (
        <div
          key={`${entry.name || 'val'}-${idx}`}
          className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300"
        >
          <span>{entry.name}</span>
          <span className="font-semibold text-slate-900 dark:text-white tabular-nums">
            {entry.value ?? 0}
          </span>
        </div>
      ))}
    </div>
  );
};

export const ProfessionalDashboardOverview: React.FC<ProfessionalDashboardOverviewProps> = ({
  user,
  appointments,
  servedPatients,
  activeSlots,
  activeSocialSlots,
  highMatchCount,
  totalMatches,
  unreadFormsCount,
  psychologicalRecords,
  hourlyRate,
  sessionDuration,
  onNavigateTab,
  onJoinRoom,
  onOpenPatientDetail,
  onOpenRecord,
  onOpenMedicalRecordModal,
  onViewPublicProfile,
}) => {
  const [chartMode, setChartMode] = useState<ChartMode>('upcoming7');

  const todayDate = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);
  const todayStr = useMemo(() => getLocalDateYYYYMMDD(todayDate), [todayDate]);

  const metrics = useMemo(() => {
    const scheduledToday = appointments
      .filter(a => a.date === todayStr && (a.status === 'scheduled' || a.status === 'in_progress'))
      .sort((a, b) => a.time.localeCompare(b.time));

    const upcomingAll = appointments
      .filter(a => a.date >= todayStr && (a.status === 'scheduled' || a.status === 'in_progress'))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

    const completed = appointments.filter(a => a.status === 'completed');
    const cancelled = appointments.filter(a => a.status === 'cancelled');
    const scheduledTotal = appointments.filter(a => a.status === 'scheduled' || a.status === 'in_progress');

    const completedRevenue = completed.reduce((sum, apt) => {
      if (apt.isSocial && typeof apt.socialRate === 'number' && apt.socialRate >= 0) {
        return sum + apt.socialRate;
      }
      return sum + hourlyRate;
    }, 0);

    const activePatientsCount = servedPatients.filter(p => p.status === 'ativo').length;
    const activeRecordsCount = psychologicalRecords.filter(r => r.status === 'active').length;
    const totalEvolutions = psychologicalRecords.reduce(
      (sum, r) => sum + (Array.isArray(r.sessions) ? r.sessions.length : 0),
      0
    );

    const nonCancelledCount = completed.length + scheduledTotal.length;
    const completionRate =
      completed.length + cancelled.length > 0
        ? Math.round((completed.length / (completed.length + cancelled.length)) * 100)
        : null;

    return {
      scheduledToday,
      upcomingAll,
      completed,
      cancelled,
      scheduledTotal,
      completedRevenue,
      activePatientsCount,
      activeRecordsCount,
      totalEvolutions,
      nonCancelledCount,
      completionRate,
    };
  }, [appointments, todayStr, hourlyRate, servedPatients, psychologicalRecords]);

  const chartData = useMemo<DashboardChartDatum[]>(() => {
    if (chartMode === 'upcoming7') {
      return Array.from({ length: 7 }, (_, i) => {
        const d = shiftLocalDate(todayDate, i);
        const key = getLocalDateYYYYMMDD(d);
        const dayApts = appointments.filter(a => a.date === key && a.status !== 'cancelled');
        const agendadas = dayApts.filter(a => a.status === 'scheduled' || a.status === 'in_progress').length;
        const concluidas = dayApts.filter(a => a.status === 'completed').length;
        return {
          label: i === 0 ? 'Hoje' : toShortDayLabel(d),
          fullLabel: i === 0 ? `Hoje · ${formatDateBR(key)}` : formatDateBR(key),
          agendadas,
          concluidas,
          total: agendadas + concluidas,
        };
      });
    }

    if (chartMode === 'last30') {
      // Group last 30 days into 6 buckets of 5 days for crisp readability
      return Array.from({ length: 6 }, (_, bucketIdx) => {
        const startOffset = -29 + bucketIdx * 5;
        const endOffset = startOffset + 4;
        const startDate = shiftLocalDate(todayDate, startOffset);
        const endDate = shiftLocalDate(todayDate, endOffset);
        const startKey = getLocalDateYYYYMMDD(startDate);
        const endKey = getLocalDateYYYYMMDD(endDate);
        const bucketApts = appointments.filter(
          a => a.date >= startKey && a.date <= endKey && a.status !== 'cancelled'
        );
        const concluidas = bucketApts.filter(a => a.status === 'completed').length;
        const agendadas = bucketApts.filter(a => a.status === 'scheduled' || a.status === 'in_progress').length;
        const sDD = String(startDate.getDate()).padStart(2, '0');
        const sMM = String(startDate.getMonth() + 1).padStart(2, '0');
        const eDD = String(endDate.getDate()).padStart(2, '0');
        const eMM = String(endDate.getMonth() + 1).padStart(2, '0');
        return {
          label: `${sDD}/${sMM}–${eDD}/${eMM}`,
          fullLabel: `${formatDateBR(startKey)} a ${formatDateBR(endKey)}`,
          concluidas,
          agendadas,
          total: concluidas + agendadas,
        };
      });
    }

    return [
      {
        label: 'Agendadas',
        fullLabel: 'Sessões agendadas ou em andamento',
        total: metrics.scheduledTotal.length,
        color: '#0f766e',
      },
      {
        label: 'Concluídas',
        fullLabel: 'Sessões finalizadas',
        total: metrics.completed.length,
        color: '#059669',
      },
      {
        label: 'Canceladas',
        fullLabel: 'Sessões canceladas',
        total: metrics.cancelled.length,
        color: '#94a3b8',
      },
    ];
  }, [chartMode, todayDate, appointments, metrics]);

  const hasChartData = useMemo(
    () => chartData.some(item => (item.total ?? 0) > 0),
    [chartData]
  );

  const minAdvanceHours = resolveMinAdvanceHours(user?.minAdvanceHours);
  const recentPatients = servedPatients.slice(0, 5);
  const nextAppointments = metrics.upcomingAll.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Row 1: Primary KPI Strip */}
      <section aria-label="Indicadores principais" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('agenda')}
          className="group text-left bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 dark:hover:border-teal-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-xs font-medium">Sessões hoje</span>
            <Calendar className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
              {metrics.scheduledToday.length}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-transform group-hover:translate-x-0.5 shrink-0" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 truncate">
            {metrics.scheduledToday.length > 0
              ? `Próxima às ${metrics.scheduledToday[0].time} · ${metrics.upcomingAll.length} futuras`
              : `${metrics.upcomingAll.length} futura${metrics.upcomingAll.length === 1 ? '' : 's'} na agenda`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('patients')}
          className="group text-left bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 dark:hover:border-teal-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-xs font-medium">Pacientes atendidos</span>
            <Users className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
              {servedPatients.length}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-transform group-hover:translate-x-0.5 shrink-0" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 truncate tabular-nums">
            {metrics.activePatientsCount} ativo{metrics.activePatientsCount === 1 ? '' : 's'} · {metrics.activeRecordsCount} prontuário{metrics.activeRecordsCount === 1 ? '' : 's'} ativo{metrics.activeRecordsCount === 1 ? '' : 's'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('agenda')}
          className="group text-left bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 dark:hover:border-teal-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-xs font-medium">Sessões concluídas</span>
            <DollarSign className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
              {metrics.completed.length}
            </span>
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
              {formatBRL(metrics.completedRevenue)}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 truncate tabular-nums">
            {metrics.completionRate !== null
              ? `Taxa de conclusão ${metrics.completionRate}% · Valor base ${formatBRL(hourlyRate)}`
              : `Valor base ${formatBRL(hourlyRate)} · ${sessionDuration} min`}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('availability')}
          className="group text-left bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-teal-500/60 dark:hover:border-teal-500/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-3">
            <span className="text-xs font-medium">Horários na grade</span>
            <Clock className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-3xl font-bold text-slate-900 dark:text-white tabular-nums tracking-tight">
              {activeSlots}
            </span>
            <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-transform group-hover:translate-x-0.5 shrink-0" />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 truncate tabular-nums">
            {activeSocialSlots > 0
              ? `${activeSocialSlots} vaga${activeSocialSlots === 1 ? '' : 's'} socia${activeSocialSlots === 1 ? 'l' : 'is'} · Antec. ${formatMinAdvanceLabel(minAdvanceHours)}`
              : `Antecedência mín. ${formatMinAdvanceLabel(minAdvanceHours)}`}
          </p>
        </button>
      </section>

      {/* Row 2: Analytics Chart + Operational Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Session Volume Chart */}
        <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Volume de atendimentos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {chartMode === 'upcoming7'
                  ? 'Consultas previstas para os próximos 7 dias'
                  : chartMode === 'last30'
                  ? 'Histórico consolidado dos últimos 30 dias'
                  : 'Distribuição total por status dos agendamentos'}
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Período do gráfico"
              className="inline-flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl text-xs font-medium self-start sm:self-auto shrink-0"
            >
              {(
                [
                  { id: 'upcoming7', label: '7 dias' },
                  { id: 'last30', label: '30 dias' },
                  { id: 'status', label: 'Status' },
                ] as const
              ).map(option => {
                const isActive = chartMode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setChartMode(option.id)}
                    className={`px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white font-semibold shadow-2xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 min-h-[260px] w-full flex flex-col justify-center">
            {hasChartData ? (
              <div className="w-full h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={chartData}
                    margin={{ top: 8, right: 12, left: -18, bottom: 4 }}
                    barGap={4}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="rgba(148, 163, 184, 0.22)"
                    />
                    <XAxis
                      dataKey="label"
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(15, 118, 110, 0.06)' }}
                      content={<CustomChartTooltip />}
                    />
                    {chartMode === 'status' ? (
                      <Bar dataKey="total" name="Consultas" radius={[6, 6, 0, 0]} maxBarSize={56}>
                        {chartData.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={'color' in entry && entry.color ? entry.color : '#0f766e'}
                          />
                        ))}
                      </Bar>
                    ) : (
                      <>
                        <Bar
                          dataKey="agendadas"
                          name="Agendadas"
                          stackId="a"
                          fill="#0f766e"
                          radius={[0, 0, 0, 0]}
                          maxBarSize={44}
                        />
                        <Bar
                          dataKey="concluidas"
                          name="Concluídas"
                          stackId="a"
                          fill="#10b981"
                          radius={[6, 6, 0, 0]}
                          maxBarSize={44}
                        />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="py-12 px-4 text-center flex flex-col items-center justify-center">
                <CalendarPlus className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-3" />
                <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                  Nenhuma consulta registrada neste período
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                  Assim que novos agendamentos forem confirmados ou concluídos, a distribuição aparecerá aqui automaticamente.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('availability')}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Gerenciar disponibilidade</span>
                </button>
              </div>
            )}
          </div>

          {hasChartData && chartMode !== 'status' && (
            <div className="pt-4 mt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-5 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-teal-700" aria-hidden="true" />
                Agendadas / Em andamento
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" aria-hidden="true" />
                Concluídas
              </span>
            </div>
          )}
        </div>

        {/* Clinical Workspace & Quick Actions */}
        <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col min-w-0">
          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Resumo operacional
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Acesso rápido aos módulos do seu consultório
            </p>
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
            <button
              type="button"
              onClick={() => onNavigateTab('forms')}
              className="w-full py-3.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <FileText className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors truncate">
                    Formulários clínicos
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {unreadFormsCount > 0
                      ? `${unreadFormsCount} resposta${unreadFormsCount === 1 ? '' : 's'} não lida${unreadFormsCount === 1 ? '' : 's'}`
                      : 'Nenhuma resposta pendente'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {unreadFormsCount > 0 && (
                  <span className="text-xs font-bold text-amber-700 dark:text-amber-400 tabular-nums">
                    {unreadFormsCount}
                  </span>
                )}
                <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors" />
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('matching')}
              className="w-full py-3.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Sparkles className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors truncate">
                    Pacientes sugeridos
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {highMatchCount} alta compatibilidade · {totalMatches} no total
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('records')}
              className="w-full py-3.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors truncate">
                    Prontuários (PEP)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    {psychologicalRecords.length} prontuário{psychologicalRecords.length === 1 ? '' : 's'} · {metrics.totalEvolutions} evoluç{metrics.totalEvolutions === 1 ? 'ão' : 'ões'}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('journey')}
              className="w-full py-3.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Activity className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors truncate">
                    Jornada clínica
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Linha do tempo e marcos dos pacientes
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('profile')}
              className="w-full py-3.5 flex items-center justify-between gap-3 text-left group cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <SlidersHorizontal className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors truncate">
                    Regras e perfil
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                    Antecedência: {formatMinAdvanceLabel(minAdvanceHours)} · {sessionDuration} min
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-300 dark:text-slate-600 group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors shrink-0" />
            </button>
          </div>

          {onViewPublicProfile && (
            <button
              type="button"
              onClick={onViewPublicProfile}
              className="mt-4 w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-teal-900 dark:text-teal-200 bg-teal-50 dark:bg-teal-950/60 hover:bg-teal-100 dark:hover:bg-teal-900/60 border border-teal-200 dark:border-teal-800 rounded-xl transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>Abrir página pública</span>
            </button>
          )}
        </div>
      </section>

      {/* Row 3: Upcoming Appointments & Recent Patients */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Upcoming Appointments */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Próximos atendimentos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {metrics.upcomingAll.length > 0
                  ? `${metrics.upcomingAll.length} consulta${metrics.upcomingAll.length === 1 ? '' : 's'} agendada${metrics.upcomingAll.length === 1 ? '' : 's'} a partir de hoje`
                  : 'Nenhuma consulta futura agendada'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('agenda')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-900 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Ver agenda</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {nextAppointments.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {nextAppointments.map(apt => {
                const isToday = apt.date === todayStr;
                const modalityLabel = apt.isHomeCare
                  ? 'Domiciliar'
                  : apt.meetingType === 'external'
                  ? 'Link externo'
                  : 'Teleconsulta';

                return (
                  <div
                    key={apt.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {apt.patientName}
                        </span>
                        <span className="text-xs text-slate-400 dark:text-slate-500" aria-hidden="true">·</span>
                        <span
                          className={`text-xs font-medium shrink-0 ${
                            apt.status === 'in_progress'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : isToday
                              ? 'text-teal-700 dark:text-teal-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {apt.status === 'in_progress'
                            ? STATUS_LABELS.in_progress
                            : isToday
                            ? 'Hoje'
                            : formatDateBR(apt.date)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        <span>{apt.time}–{apt.endTime}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          {apt.isHomeCare ? (
                            <Home className="w-3 h-3 shrink-0" />
                          ) : (
                            <Video className="w-3 h-3 shrink-0" />
                          )}
                          {modalityLabel}
                        </span>
                        {apt.isSocial && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                              Social
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenMedicalRecordModal(apt)}
                        className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-teal-800 dark:hover:text-teal-300 border border-slate-200 dark:border-slate-700 hover:border-teal-300 dark:hover:border-teal-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Registro
                      </button>
                      {!apt.isHomeCare && (
                        <button
                          type="button"
                          onClick={() => onJoinRoom(apt)}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Video className="w-3.5 h-3.5 shrink-0" />
                          <span>Entrar</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex-1 py-10 text-center flex flex-col items-center justify-center">
              <Calendar className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2.5" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Sua agenda futura está livre
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Revise seus horários ativos ou convide pacientes compatíveis para iniciar atendimentos.
              </p>
            </div>
          )}
        </div>

        {/* Recent Patients */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col min-w-0">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Pacientes recentes
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {servedPatients.length} pessoa{servedPatients.length === 1 ? '' : 's'} cadastrada{servedPatients.length === 1 ? '' : 's'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('patients')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 dark:text-teal-400 hover:text-teal-900 dark:hover:text-teal-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Ver todos</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentPatients.length > 0 ? (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 flex-1">
              {recentPatients.map(patient => (
                <div
                  key={patient.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onOpenPatientDetail(patient.id)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left group cursor-pointer"
                  >
                    {patient.avatar ? (
                      <img
                        src={patient.avatar}
                        alt={patient.name}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 text-xs font-bold flex items-center justify-center shrink-0">
                        {getInitials(patient.name)}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 transition-colors truncate">
                        {patient.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {patient.completedCount} concluída{patient.completedCount === 1 ? '' : 's'}
                        {' · '}
                        {patient.nextAppointmentDate
                          ? `Próxima ${formatDateBR(patient.nextAppointmentDate)}`
                          : patient.lastAppointmentDate
                          ? `Última ${formatDateBR(patient.lastAppointmentDate)}`
                          : 'Sem data'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenRecord(patient.id)}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    PEP
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex-1 py-10 text-center flex flex-col items-center justify-center">
              <Users className="w-8 h-8 text-slate-300 dark:text-slate-600 mb-2.5" />
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                Nenhum paciente atendido ainda
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-xs">
                Seus pacientes aparecerão nesta lista automaticamente após o primeiro agendamento.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
