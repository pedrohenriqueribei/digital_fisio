import React from 'react';
import {
  Users,
  UserCheck,
  CreditCard,
  Building2,
  MessageSquare,
  CalendarCheck,
  Database,
  ArrowRight,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { AdminModuleId, AdminOverviewResponse } from '../../types/admin';
import { PROFESSIONAL_TYPES_CONFIG, ProfessionalType } from '../../types';

interface AdminOverviewSectionProps {
  overview: AdminOverviewResponse | null;
  loading: boolean;
  onNavigateModule: (mod: AdminModuleId) => void;
}

const formatCurrencyBRL = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

export const AdminOverviewSection: React.FC<AdminOverviewSectionProps> = ({
  overview,
  loading,
  onNavigateModule,
}) => {
  if (loading && !overview) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse p-5"
            />
          ))}
        </div>
        <div className="h-72 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
      </div>
    );
  }

  const m = overview?.metrics;
  const specialtyData = (overview?.specialtyDistribution || []).map(item => ({
    name:
      PROFESSIONAL_TYPES_CONFIG[item.type as ProfessionalType]?.label ||
      item.type,
    total: item.count,
  }));

  const kpis = [
    {
      label: 'Usuários Registrados',
      value: m?.totalUsers ?? 0,
      sub: `${m?.patientsCount ?? 0} pacientes · ${m?.professionalsApproved ?? 0} especialistas`,
      icon: Users,
      onClick: () => onNavigateModule('users'),
    },
    {
      label: 'Aprovações Pendentes',
      value: m?.professionalsPending ?? 0,
      sub: m?.professionalsPending ? 'Aguardando homologação de registro' : 'Nenhuma pendência na fila',
      icon: UserCheck,
      highlight: (m?.professionalsPending ?? 0) > 0 ? 'amber' : undefined,
      onClick: () => onNavigateModule('users'),
    },
    {
      label: 'MRR Estimado (SaaS)',
      value: formatCurrencyBRL(m?.estimatedMrr ?? 0),
      sub: `${m?.activeSubscribers ?? 0} assinantes · ${m?.activePlansCount ?? 0} planos ativos`,
      icon: CreditCard,
      onClick: () => onNavigateModule('plans'),
    },
    {
      label: 'Unidades Clínicas',
      value: m?.totalUnits ?? 0,
      sub: `${m?.activeUnits ?? 0} visíveis no catálogo público`,
      icon: Building2,
      onClick: () => onNavigateModule('units'),
    },
    {
      label: 'Suporte (Fale Conosco)',
      value: m?.pendingInquiries ?? 0,
      sub: `${m?.totalInquiries ?? 0} solicitações registradas no total`,
      icon: MessageSquare,
      highlight: (m?.pendingInquiries ?? 0) > 0 ? 'amber' : undefined,
      onClick: () => onNavigateModule('support'),
    },
    {
      label: 'Consultas Agendadas',
      value: m?.totalAppointments ?? 0,
      sub: `${m?.suspendedCount ?? 0} contas suspensas`,
      icon: CalendarCheck,
      onClick: () => onNavigateModule('users'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map(kpi => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={kpi.onClick}
              className="text-left bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-600/50 dark:hover:border-teal-500/50 rounded-xl p-5 transition-colors cursor-pointer group"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {kpi.label}
                </span>
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    kpi.highlight === 'amber'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-slate-400 dark:text-slate-500 group-hover:text-teal-700 dark:group-hover:text-teal-400'
                  }`}
                />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums tracking-tight">
                {kpi.value}
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="truncate">{kpi.sub}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-teal-700 dark:text-teal-400" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Split: Distribution Chart + Operational Status */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Especialistas Homologados por Área
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Distribuição de profissionais ativos publicados no catálogo
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('users')}
              className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              Gerenciar usuários
            </button>
          </div>

          <div className="flex-1 min-h-[260px] pt-4">
            {specialtyData.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-8 text-xs text-slate-500 dark:text-slate-400">
                <Users className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
                <p>Nenhum especialista homologado cadastrado até o momento.</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={250}>
                <BarChart data={specialtyData} margin={{ top: 8, right: 12, left: -18, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.2)" vertical={false} />
                  <XAxis
                    dataKey="name"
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
                    cursor={{ fill: 'rgba(15,118,110,0.06)' }}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #1e293b',
                      borderRadius: '8px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="total" name="Profissionais" fill="#0f766e" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Adoção dos Planos SaaS
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Assinaturas vinculadas por plano de contratação
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateModule('plans')}
                className="text-xs font-semibold text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Configurar planos
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800 mt-2">
              {(overview?.planDistribution || []).length === 0 ? (
                <p className="py-6 text-xs text-slate-500 dark:text-slate-400">
                  Nenhum plano SaaS cadastrado no MySQL.
                </p>
              ) : (
                overview?.planDistribution.map(plan => (
                  <div key={plan.id} className="py-3 flex items-center justify-between gap-4 text-xs">
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {plan.name}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        {formatCurrencyBRL(plan.monthlyPrice)}/mês
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white shrink-0">
                      {plan.subscribers} {plan.subscribers === 1 ? 'assinante' : 'assinantes'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* MySQL Persistence Info */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
                <Database className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
                <span>Banco de Dados MySQL</span>
              </span>
              {overview?.dbHealth?.connected ? (
                <span className="font-medium text-emerald-700 dark:text-emerald-400">
                  Conectado · {overview.dbHealth.tablesCount ?? 0} tabelas
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 font-medium text-red-600 dark:text-red-400">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>Indisponível</span>
                </span>
              )}
            </div>
            {overview?.dbHealth?.connected && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                {overview.dbHealth.database} · {overview.dbHealth.host}:{overview.dbHealth.port}
                {overview.dbHealth.version ? ` · v${overview.dbHealth.version}` : ''}
              </p>
            )}
            <div className="flex items-center gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Todas as configurações operacionais são persistidas diretamente no MySQL.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
