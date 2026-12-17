import React, { useMemo, useState } from 'react';
import {
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  SlidersHorizontal,
  Trash2,
  X,
  Loader2,
  Ban,
  ShieldCheck,
} from 'lucide-react';
import {
  ADMIN_BOOTSTRAP_EMAIL,
  PROFESSIONAL_TYPES_CONFIG,
  PROFESSIONAL_TYPES_ORDER,
  User,
  UserRole,
  VerificationStatus,
  isProfessionalRole,
  resolveProfessionalType,
} from '../../types';
import { SaasPlan } from '../../types/admin';
import { adminService } from '../../services/adminService';

interface AdminUsersSectionProps {
  users: User[];
  plans: SaasPlan[];
  onUsersUpdated: (updater: (prev: User[]) => User[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type UserFilterTab = 'all' | 'pending' | 'approved' | 'patients' | 'suspended';

export const AdminUsersSection: React.FC<AdminUsersSectionProps> = ({
  users,
  plans,
  onUsersUpdated,
  onNotify,
}) => {
  const [filterTab, setFilterTab] = useState<UserFilterTab>('all');
  const [search, setSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [rejectingId, setRejectingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Edit drawer state
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('patient');
  const [editVerification, setEditVerification] = useState<VerificationStatus>('none');
  const [editAccountStatus, setEditAccountStatus] = useState<'active' | 'suspended'>('active');
  const [editAcceptingPatients, setEditAcceptingPatients] = useState(true);
  const [editRegNumber, setEditRegNumber] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editState, setEditState] = useState('');
  const [editPlanId, setEditPlanId] = useState('');
  const [editSubStatus, setEditSubStatus] = useState<'trial' | 'active' | 'past_due' | 'cancelled'>('active');
  const [editBillingCycle, setEditBillingCycle] = useState<'monthly' | 'annual'>('monthly');

  const planMap = useMemo(() => new Map(plans.map(p => [p.id, p])), [plans]);

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let patients = 0;
    let suspended = 0;
    for (const u of users) {
      if (u.accountStatus === 'suspended') suspended++;
      if (u.verificationStatus === 'pending') pending++;
      if (isProfessionalRole(u.role) && u.verificationStatus === 'approved') approved++;
      else if (!isProfessionalRole(u.role)) patients++;
    }
    return { all: users.length, pending, approved, patients, suspended };
  }, [users]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter(u => {
      if (filterTab === 'pending' && u.verificationStatus !== 'pending') return false;
      if (filterTab === 'approved' && !(isProfessionalRole(u.role) && u.verificationStatus === 'approved')) {
        return false;
      }
      if (filterTab === 'patients' && isProfessionalRole(u.role)) return false;
      if (filterTab === 'suspended' && u.accountStatus !== 'suspended') return false;

      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.registrationNumber || u.crp || '').toLowerCase().includes(q) ||
        (u.city || '').toLowerCase().includes(q)
      );
    });
  }, [users, filterTab, search]);

  const openEditor = (u: User) => {
    setSelectedUser(u);
    setEditName(u.name);
    setEditRole(u.role);
    setEditVerification(u.verificationStatus || 'none');
    setEditAccountStatus(u.accountStatus === 'suspended' ? 'suspended' : 'active');
    setEditAcceptingPatients(u.isAcceptingNewPatients !== false);
    setEditRegNumber(u.registrationNumber || u.crp || '');
    setEditCity(u.city || '');
    setEditState(u.state || '');
    setEditPlanId(u.subscriptionPlanId || '');
    setEditSubStatus(u.subscriptionStatus || 'active');
    setEditBillingCycle(u.subscriptionBillingCycle || 'monthly');
    setRejectingId(null);
    setConfirmDeleteId(null);
  };

  const handleQuickApprove = async (target: User) => {
    setBusyId(target.id);
    try {
      const updated = await adminService.approveProfessional(target.id);
      onUsersUpdated(prev => prev.map(u => (u.id === updated.id ? updated : u)));
      if (selectedUser?.id === updated.id) openEditor(updated);
      onNotify('success', `${target.name} homologado(a) e publicado(a) no catálogo.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao aprovar profissional.');
    } finally {
      setBusyId(null);
    }
  };

  const handleQuickReject = async (target: User) => {
    setBusyId(target.id);
    try {
      const updated = await adminService.rejectProfessional(
        target.id,
        rejectionReason.trim() || 'Documentação ou registro profissional não validado.'
      );
      onUsersUpdated(prev => prev.map(u => (u.id === updated.id ? updated : u)));
      if (selectedUser?.id === updated.id) openEditor(updated);
      setRejectingId(null);
      setRejectionReason('');
      onNotify('success', `Solicitação de ${target.name} recusada.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao recusar solicitação.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveUserEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setBusyId(selectedUser.id);
    try {
      const isProf = isProfessionalRole(editRole);
      const updated = await adminService.updateUser(selectedUser.id, {
        name: editName.trim(),
        role: editRole,
        professionalType: isProf ? resolveProfessionalType(editRole) : undefined,
        verificationStatus: editVerification,
        accountStatus: editAccountStatus,
        isAcceptingNewPatients: editAcceptingPatients,
        registrationNumber: editRegNumber.trim(),
        crp: editRegNumber.trim(),
        city: editCity.trim(),
        state: editState.trim().toUpperCase(),
        subscriptionPlanId: editPlanId || undefined,
        subscriptionStatus: editSubStatus,
        subscriptionBillingCycle: editBillingCycle,
      });
      onUsersUpdated(prev => prev.map(u => (u.id === updated.id ? updated : u)));
      setSelectedUser(null);
      onNotify('success', `Configurações de ${updated.name} salvas no MySQL.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar usuário.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (target: User) => {
    setBusyId(target.id);
    try {
      await adminService.deleteUser(target.id);
      onUsersUpdated(prev => prev.filter(u => u.id !== target.id));
      if (selectedUser?.id === target.id) setSelectedUser(null);
      setConfirmDeleteId(null);
      onNotify('success', `Conta de ${target.name} removida da plataforma.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao excluir usuário.');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { id: UserFilterTab; label: string; count: number }[] = [
    { id: 'all', label: 'Todos', count: counts.all },
    { id: 'pending', label: 'Aprovação Pendente', count: counts.pending },
    { id: 'approved', label: 'Profissionais', count: counts.approved },
    { id: 'patients', label: 'Pacientes', count: counts.patients },
    { id: 'suspended', label: 'Suspensos', count: counts.suspended },
  ];

  return (
    <div className="space-y-4">
      {/* Toolbar: Segmented Filter + Search */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilterTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterTab === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}{' '}
              <span className="font-mono tabular-nums text-[11px] opacity-75">
                ({t.count})
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full lg:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar nome, e-mail, registro ou cidade..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-teal-600"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredUsers.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Nenhum usuário encontrado
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ajuste os filtros ou a busca para visualizar outros cadastros.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="py-3 px-4">Usuário</th>
                  <th className="py-3 px-4">Perfil / Registro</th>
                  <th className="py-3 px-4">Verificação</th>
                  <th className="py-3 px-4">Plano SaaS</th>
                  <th className="py-3 px-4">Conta</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredUsers.map(u => {
                  const isMainAdmin =
                    u.email.trim().toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase();
                  const roleLabel = isProfessionalRole(u.role)
                    ? PROFESSIONAL_TYPES_CONFIG[resolveProfessionalType(u.professionalType || u.role)].label
                    : u.requestedRole
                    ? `Paciente · Solicitou ${
                        PROFESSIONAL_TYPES_CONFIG[resolveProfessionalType(u.requestedRole)].label
                      }`
                    : 'Paciente';
                  const plan = u.subscriptionPlanId ? planMap.get(u.subscriptionPlanId) : undefined;
                  const reg = u.registrationNumber || u.crp;

                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span>{u.name}</span>
                          {isMainAdmin && (
                            <span className="text-[11px] font-medium text-teal-700 dark:text-teal-400 inline-flex items-center gap-1">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              Admin
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {u.email}
                          {u.city ? ` · ${u.city}${u.state ? `/${u.state}` : ''}` : ''}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">{roleLabel}</div>
                        {reg && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {reg}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {u.verificationStatus === 'approved' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Homologado
                          </span>
                        ) : u.verificationStatus === 'pending' ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-medium">
                            <Clock className="w-3.5 h-3.5" />
                            Pendente
                          </span>
                        ) : u.verificationStatus === 'rejected' ? (
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                            <XCircle className="w-3.5 h-3.5" />
                            Recusado
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">—</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {plan ? (
                          <div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">{plan.name}</div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {u.subscriptionStatus === 'trial'
                                ? 'Trial'
                                : u.subscriptionStatus === 'past_due'
                                ? 'Inadimplente'
                                : u.subscriptionStatus === 'cancelled'
                                ? 'Cancelado'
                                : 'Ativo'}
                              {' · '}
                              {u.subscriptionBillingCycle === 'annual' ? 'Anual' : 'Mensal'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">Sem plano</span>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        {u.accountStatus === 'suspended' ? (
                          <span className="inline-flex items-center gap-1 text-red-600 dark:text-red-400 font-medium">
                            <Ban className="w-3.5 h-3.5" />
                            Suspenso
                          </span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">Ativo</span>
                        )}
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
                          {u.verificationStatus === 'pending' && (
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => handleQuickApprove(u)}
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                            >
                              Aprovar
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditor(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <SlidersHorizontal className="w-3.5 h-3.5" />
                            <span>Configurar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* User Configuration & Verification Drawer/Modal */}
      {selectedUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Configurar ${selectedUser.name}`}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {selectedUser.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {selectedUser.email} · Cadastro em{' '}
                  <span className="font-mono tabular-nums">
                    {new Date(selectedUser.joinedAt).toLocaleDateString('pt-BR')}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Credential Review Box for Pending or Professional Users */}
            {(selectedUser.verificationStatus === 'pending' || selectedUser.requestedRole) && (
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    Homologação de Credenciais Profissionais
                  </span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Registro:{' '}
                    <strong className="font-mono text-slate-800 dark:text-slate-200">
                      {selectedUser.registrationNumber || selectedUser.crp || 'Não informado'}
                    </strong>
                  </span>
                </div>
                {selectedUser.bio && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {selectedUser.bio}
                  </p>
                )}
                {selectedUser.verificationStatus === 'pending' && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === selectedUser.id}
                      onClick={() => handleQuickApprove(selectedUser)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Aprovar & Publicar no Catálogo
                    </button>
                    <button
                      type="button"
                      onClick={() => setRejectingId(rejectingId ? null : selectedUser.id)}
                      className="px-3 py-1.5 rounded-lg border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs font-semibold cursor-pointer"
                    >
                      Recusar Solicitação
                    </button>
                  </div>
                )}

                {rejectingId === selectedUser.id && (
                  <div className="pt-2 space-y-2">
                    <textarea
                      rows={2}
                      value={rejectionReason}
                      onChange={e => setRejectionReason(e.target.value)}
                      placeholder="Motivo da recusa (ex: registro CREFITO/CREF inválido ou incompleto)"
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      disabled={busyId === selectedUser.id}
                      onClick={() => handleQuickReject(selectedUser)}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Confirmar Recusa
                    </button>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSaveUserEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome Completo
                  </label>
                  <input
                    type="text"
                    value={editName}
                    onChange={e => setEditName(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Papel / Especialidade
                  </label>
                  <select
                    value={editRole}
                    onChange={e => setEditRole(e.target.value as UserRole)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="patient">Paciente</option>
                    {PROFESSIONAL_TYPES_ORDER.map(pt => (
                      <option key={pt} value={pt}>
                        {PROFESSIONAL_TYPES_CONFIG[pt].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status de Verificação
                  </label>
                  <select
                    value={editVerification}
                    onChange={e => setEditVerification(e.target.value as VerificationStatus)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="none">Não aplicável</option>
                    <option value="pending">Pendente</option>
                    <option value="approved">Aprovado (Homologado)</option>
                    <option value="rejected">Recusado</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status da Conta
                  </label>
                  <select
                    value={editAccountStatus}
                    disabled={
                      selectedUser.email.trim().toLowerCase() ===
                      ADMIN_BOOTSTRAP_EMAIL.toLowerCase()
                    }
                    onChange={e => setEditAccountStatus(e.target.value as 'active' | 'suspended')}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white disabled:opacity-60"
                  >
                    <option value="active">Ativo</option>
                    <option value="suspended">Suspenso</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Registro Profissional (CREFITO/CREF/CRN)
                  </label>
                  <input
                    type="text"
                    value={editRegNumber}
                    onChange={e => setEditRegNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Cidade
                    </label>
                    <input
                      type="text"
                      value={editCity}
                      onChange={e => setEditCity(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      UF
                    </label>
                    <input
                      type="text"
                      maxLength={2}
                      value={editState}
                      onChange={e => setEditState(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white uppercase"
                    />
                  </div>
                </div>
              </div>

              {/* SaaS Subscription Assignment */}
              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3">
                <h4 className="text-xs font-semibold text-slate-900 dark:text-white">
                  Plano de Contratação SaaS Vinculado
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Plano
                    </label>
                    <select
                      value={editPlanId}
                      onChange={e => setEditPlanId(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="">Sem plano vinculado</option>
                      {plans.map(p => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Status da Assinatura
                    </label>
                    <select
                      value={editSubStatus}
                      onChange={e =>
                        setEditSubStatus(e.target.value as 'trial' | 'active' | 'past_due' | 'cancelled')
                      }
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="active">Ativa</option>
                      <option value="trial">Período Trial</option>
                      <option value="past_due">Pendente / Inadimplente</option>
                      <option value="cancelled">Cancelada</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">
                      Ciclo de Cobrança
                    </label>
                    <select
                      value={editBillingCycle}
                      onChange={e => setEditBillingCycle(e.target.value as 'monthly' | 'annual')}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="monthly">Mensal</option>
                      <option value="annual">Anual</option>
                    </select>
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={editAcceptingPatients}
                  onChange={e => setEditAcceptingPatients(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Aceitando novos pacientes no catálogo público</span>
              </label>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                {selectedUser.email.trim().toLowerCase() !== ADMIN_BOOTSTRAP_EMAIL.toLowerCase() ? (
                  confirmDeleteId === selectedUser.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyId === selectedUser.id}
                        onClick={() => handleDeleteUser(selectedUser)}
                        className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Confirmar Exclusão Definitiva
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2.5 py-2 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedUser.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir Usuário</span>
                    </button>
                  )
                ) : (
                  <span className="text-[11px] text-slate-400">Conta administradora protegida</span>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setSelectedUser(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === selectedUser.id}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busyId === selectedUser.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Salvar Alterações</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
