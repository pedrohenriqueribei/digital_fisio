import React, { useState } from 'react';
import {
  Plus,
  Pencil,
  Trash2,
  Star,
  Check,
  X,
  Loader2,
  Users,
  Building2,
  FileText,
  Eye,
  EyeOff,
} from 'lucide-react';
import { SaasPlan, SaasPlanInput } from '../../types/admin';
import { adminService } from '../../services/adminService';

interface AdminPlansSectionProps {
  plans: SaasPlan[];
  onPlansUpdated: (updater: (prev: SaasPlan[]) => SaasPlan[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

const formatBRL = (value: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);

const slugify = (val: string) =>
  val
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

export const AdminPlansSection: React.FC<AdminPlansSectionProps> = ({
  plans,
  onPlansUpdated,
  onNotify,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SaasPlan | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [tagline, setTagline] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [monthlyPrice, setMonthlyPrice] = useState('149.00');
  const [annualPrice, setAnnualPrice] = useState('1490.00');
  const [billingCycleDefault, setBillingCycleDefault] = useState<'monthly' | 'annual'>('monthly');
  const [maxPatients, setMaxPatients] = useState('120');
  const [maxClinicUnits, setMaxClinicUnits] = useState('1');
  const [maxForms, setMaxForms] = useState('25');
  const [sortOrder, setSortOrder] = useState('1');
  const [featuresText, setFeaturesText] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const openCreateModal = () => {
    setEditingPlan(null);
    setName('');
    setSlug('');
    setTagline('');
    setTargetAudience('Profissionais autônomos e clínicas');
    setMonthlyPrice('149.00');
    setAnnualPrice('1490.00');
    setBillingCycleDefault('monthly');
    setMaxPatients('100');
    setMaxClinicUnits('1');
    setMaxForms('20');
    setSortOrder(String(plans.length + 1));
    setFeaturesText(
      'Agenda clínica e teleconsultas\nProntuário eletrônico (PEP) criptografado\nFormulários clínicos personalizados'
    );
    setIsFeatured(false);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (plan: SaasPlan) => {
    setEditingPlan(plan);
    setName(plan.name);
    setSlug(plan.slug);
    setTagline(plan.tagline || '');
    setTargetAudience(plan.targetAudience || '');
    setMonthlyPrice(plan.monthlyPrice.toFixed(2));
    setAnnualPrice(plan.annualPrice.toFixed(2));
    setBillingCycleDefault(plan.billingCycleDefault || 'monthly');
    setMaxPatients(String(plan.maxPatients));
    setMaxClinicUnits(String(plan.maxClinicUnits));
    setMaxForms(String(plan.maxForms));
    setSortOrder(String(plan.sortOrder));
    setFeaturesText((plan.features || []).join('\n'));
    setIsFeatured(plan.isFeatured);
    setIsActive(plan.isActive);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      onNotify('error', 'Informe o nome do plano SaaS.');
      return;
    }

    const payload: SaasPlanInput = {
      name: name.trim(),
      slug: (slug.trim() || slugify(name)).slice(0, 60),
      tagline: tagline.trim(),
      targetAudience: targetAudience.trim(),
      monthlyPrice: Math.max(0, Number(monthlyPrice.replace(',', '.')) || 0),
      annualPrice: Math.max(0, Number(annualPrice.replace(',', '.')) || 0),
      billingCycleDefault,
      maxPatients: Math.max(1, parseInt(maxPatients, 10) || 50),
      maxClinicUnits: Math.max(1, parseInt(maxClinicUnits, 10) || 1),
      maxForms: Math.max(1, parseInt(maxForms, 10) || 10),
      sortOrder: parseInt(sortOrder, 10) || 0,
      features: featuresText
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean),
      isFeatured,
      isActive,
    };

    setSaving(true);
    try {
      if (editingPlan) {
        const updated = await adminService.updatePlan(editingPlan.id, payload);
        onPlansUpdated(prev =>
          prev
            .map(p => (p.id === updated.id ? updated : p))
            .sort((a, b) => a.sortOrder - b.sortOrder)
        );
        onNotify('success', `Plano "${updated.name}" atualizado no MySQL.`);
      } else {
        const created = await adminService.createPlan(payload);
        onPlansUpdated(prev => [...prev, created].sort((a, b) => a.sortOrder - b.sortOrder));
        onNotify('success', `Plano "${created.name}" criado e salvo no MySQL.`);
      }
      setModalOpen(false);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar plano SaaS.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (plan: SaasPlan) => {
    setBusyId(plan.id);
    try {
      const updated = await adminService.updatePlan(plan.id, { isActive: !plan.isActive });
      onPlansUpdated(prev => prev.map(p => (p.id === updated.id ? updated : p)));
      onNotify(
        'success',
        `Plano "${updated.name}" ${updated.isActive ? 'ativado' : 'desativado'}.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao alterar status do plano.');
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleFeatured = async (plan: SaasPlan) => {
    setBusyId(plan.id);
    try {
      const updated = await adminService.updatePlan(plan.id, { isFeatured: !plan.isFeatured });
      onPlansUpdated(prev => prev.map(p => (p.id === updated.id ? updated : p)));
      onNotify(
        'success',
        updated.isFeatured
          ? `"${updated.name}" marcado como plano em destaque.`
          : `Destaque removido de "${updated.name}".`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar destaque.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (plan: SaasPlan) => {
    setBusyId(plan.id);
    try {
      await adminService.deletePlan(plan.id);
      onPlansUpdated(prev => prev.filter(p => p.id !== plan.id));
      setConfirmDeleteId(null);
      onNotify('success', `Plano "${plan.name}" excluído.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao excluir plano.');
    } finally {
      setBusyId(null);
    }
  };

  const activeCount = plans.filter(p => p.isActive).length;
  const totalSubscribers = plans.reduce((acc, p) => acc + (p.subscribersCount || 0), 0);

  return (
    <div className="space-y-5">
      {/* Header Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Catálogo de Planos de Contratação SaaS
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            <span className="font-mono tabular-nums">{plans.length}</span> planos cadastrados ·{' '}
            <span className="font-mono tabular-nums">{activeCount}</span> ativos ·{' '}
            <span className="font-mono tabular-nums">{totalSubscribers}</span> assinaturas vinculadas
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Plano SaaS</span>
        </button>
      </div>

      {/* Plans Grid */}
      {plans.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            Nenhum plano SaaS configurado
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Crie planos mensais e anuais para profissionais e clínicas parceiras.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {plans.map(plan => {
            const isBusy = busyId === plan.id;
            return (
              <div
                key={plan.id}
                className={`bg-white dark:bg-slate-900 border rounded-xl p-5 flex flex-col justify-between space-y-5 transition-colors ${
                  plan.isFeatured
                    ? 'border-teal-600 dark:border-teal-500'
                    : 'border-slate-200 dark:border-slate-800'
                } ${!plan.isActive ? 'opacity-75' : ''}`}
              >
                <div className="space-y-4">
                  {/* Top meta line without pill badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{plan.slug}</span>
                        {plan.isFeatured && (
                          <>
                            <span>·</span>
                            <span className="text-teal-700 dark:text-teal-400 font-semibold inline-flex items-center gap-1">
                              <Star className="w-3 h-3 fill-current" />
                              Destaque
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                        {plan.name}
                      </h3>
                    </div>

                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        plan.isActive
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-slate-400 dark:text-slate-500'
                      }`}
                    >
                      {plan.isActive ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>

                  {plan.tagline && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {plan.tagline}
                    </p>
                  )}

                  {/* Pricing */}
                  <div className="py-3 border-y border-slate-100 dark:border-slate-800 flex items-baseline justify-between gap-3">
                    <div>
                      <span className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                        {formatBRL(plan.monthlyPrice)}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400"> / mês</span>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 font-mono tabular-nums block">
                        {formatBRL(plan.annualPrice)} / ano
                      </span>
                      <span className="text-[11px] text-slate-400 dark:text-slate-500">
                        {plan.subscribersCount ?? 0}{' '}
                        {(plan.subscribersCount ?? 0) === 1 ? 'assinante' : 'assinantes'}
                      </span>
                    </div>
                  </div>

                  {/* Quotas */}
                  <div className="grid grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-300">
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span className="font-mono tabular-nums truncate">
                        {plan.maxPatients >= 9999 ? 'Ilimit.' : plan.maxPatients} pac.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span className="font-mono tabular-nums truncate">
                        {plan.maxClinicUnits} unid.
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <FileText className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span className="font-mono tabular-nums truncate">
                        {plan.maxForms >= 9999 ? 'Ilimit.' : plan.maxForms} form.
                      </span>
                    </div>
                  </div>

                  {/* Features list */}
                  <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {(plan.features || []).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Actions Footer */}
                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleActive(plan)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
                        title={plan.isActive ? 'Desativar plano' : 'Ativar plano'}
                      >
                        {plan.isActive ? (
                          <>
                            <EyeOff className="w-3.5 h-3.5" />
                            <span>Desativar</span>
                          </>
                        ) : (
                          <>
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ativar</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleFeatured(plan)}
                        className={`p-1.5 rounded-lg border text-xs cursor-pointer disabled:opacity-50 ${
                          plan.isFeatured
                            ? 'border-teal-600 text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50'
                            : 'border-slate-200 dark:border-slate-700 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400'
                        }`}
                        title="Alternar destaque"
                        aria-label="Alternar destaque"
                      >
                        <Star className={`w-3.5 h-3.5 ${plan.isFeatured ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(plan)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Editar</span>
                      </button>

                      {confirmDeleteId === plan.id ? (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleDelete(plan)}
                          className="px-2.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          Confirmar
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(plan.id)}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:border-red-200 dark:hover:border-red-800 cursor-pointer"
                          title="Excluir plano"
                          aria-label="Excluir plano"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Plan Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingPlan ? `Editar ${editingPlan.name}` : 'Novo Plano SaaS'}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editingPlan ? `Editar Plano: ${editingPlan.name}` : 'Criar Novo Plano SaaS'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Defina preços, limites operacionais e recursos inclusos na contratação.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome do Plano *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={e => {
                      setName(e.target.value);
                      if (!editingPlan) setSlug(slugify(e.target.value));
                    }}
                    placeholder="Ex: Clínica Pro"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Slug Identificador
                  </label>
                  <input
                    type="text"
                    value={slug}
                    onChange={e => setSlug(e.target.value)}
                    placeholder="clinica-pro"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Subtítulo / Descrição Curta
                  </label>
                  <input
                    type="text"
                    value={tagline}
                    onChange={e => setTagline(e.target.value)}
                    placeholder="Ideal para consultórios em expansão e gestão clínica completa"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Público-Alvo
                  </label>
                  <input
                    type="text"
                    value={targetAudience}
                    onChange={e => setTargetAudience(e.target.value)}
                    placeholder="Fisioterapeutas autônomos, estúdios de Pilates ou clínicas"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Valor Mensal (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={monthlyPrice}
                    onChange={e => setMonthlyPrice(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Valor Anual (R$)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={annualPrice}
                    onChange={e => setAnnualPrice(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ciclo Padrão
                  </label>
                  <select
                    value={billingCycleDefault}
                    onChange={e => setBillingCycleDefault(e.target.value as 'monthly' | 'annual')}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="monthly">Mensal</option>
                    <option value="annual">Anual</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Ordem de Exibição
                  </label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={e => setSortOrder(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 sm:col-span-2">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Máx. Pacientes
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={maxPatients}
                      onChange={e => setMaxPatients(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Máx. Unidades
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={maxClinicUnits}
                      onChange={e => setMaxClinicUnits(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Máx. Formulários
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={maxForms}
                      onChange={e => setMaxForms(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Recursos Inclusos (um por linha)
                  </label>
                  <textarea
                    rows={4}
                    value={featuresText}
                    onChange={e => setFeaturesText(e.target.value)}
                    placeholder="Agenda integrada&#10;Prontuário eletrônico (PEP)&#10;Unidade clínica no catálogo"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={e => setIsActive(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>Plano ativo para novas contratações</span>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isFeatured}
                    onChange={e => setIsFeatured(e.target.checked)}
                    className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>Destacar como recomendado</span>
                </label>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingPlan ? 'Salvar Plano' : 'Criar Plano'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
