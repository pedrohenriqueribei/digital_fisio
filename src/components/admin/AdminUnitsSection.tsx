import React, { useMemo, useState } from 'react';
import {
  Search,
  Building2,
  Eye,
  EyeOff,
  Pencil,
  Trash2,
  X,
  Loader2,
  MapPin,
} from 'lucide-react';
import { ClinicUnit } from '../../types/clinicUnit';
import { adminService } from '../../services/adminService';

interface AdminUnitsSectionProps {
  units: ClinicUnit[];
  onUnitsUpdated: (updater: (prev: ClinicUnit[]) => ClinicUnit[]) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type UnitFilter = 'all' | 'active' | 'inactive';

export const AdminUnitsSection: React.FC<AdminUnitsSectionProps> = ({
  units,
  onUnitsUpdated,
  onNotify,
}) => {
  const [filter, setFilter] = useState<UnitFilter>('all');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingUnit, setEditingUnit] = useState<ClinicUnit | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Edit fields
  const [tradeName, setTradeName] = useState('');
  const [legalName, setLegalName] = useState('');
  const [cnpj, setCnpj] = useState('');
  const [cnesNumber, setCnesNumber] = useState('');
  const [technicalLeadName, setTechnicalLeadName] = useState('');
  const [technicalLeadCrp, setTechnicalLeadCrp] = useState('');
  const [receptionWhatsapp, setReceptionWhatsapp] = useState('');
  const [institutionalEmail, setInstitutionalEmail] = useState('');
  const [operatingHours, setOperatingHours] = useState('');
  const [city, setCity] = useState('');
  const [stateUf, setStateUf] = useState('');
  const [isActive, setIsActive] = useState(true);

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const u of units) {
      if (u.isActive !== false) active++;
      else inactive++;
    }
    return { all: units.length, active, inactive };
  }, [units]);

  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    return units.filter(u => {
      const unitActive = u.isActive !== false;
      if (filter === 'active' && !unitActive) return false;
      if (filter === 'inactive' && unitActive) return false;
      if (!q) return true;
      return (
        u.tradeName.toLowerCase().includes(q) ||
        u.legalName.toLowerCase().includes(q) ||
        u.cnpj.toLowerCase().includes(q) ||
        (u.cnesNumber || '').toLowerCase().includes(q) ||
        u.technicalLeadName.toLowerCase().includes(q) ||
        u.city.toLowerCase().includes(q)
      );
    });
  }, [units, filter, search]);

  const openEditor = (unit: ClinicUnit) => {
    setEditingUnit(unit);
    setTradeName(unit.tradeName);
    setLegalName(unit.legalName);
    setCnpj(unit.cnpj);
    setCnesNumber(unit.cnesNumber || '');
    setTechnicalLeadName(unit.technicalLeadName);
    setTechnicalLeadCrp(unit.technicalLeadCrp);
    setReceptionWhatsapp(unit.receptionWhatsapp || '');
    setInstitutionalEmail(unit.institutionalEmail || '');
    setOperatingHours(unit.operatingHours || '');
    setCity(unit.city);
    setStateUf(unit.state);
    setIsActive(unit.isActive !== false);
    setConfirmDeleteId(null);
  };

  const handleToggleVisibility = async (unit: ClinicUnit) => {
    setBusyId(unit.id);
    try {
      const nextActive = unit.isActive === false;
      const updated = await adminService.updateUnit(unit.id, { isActive: nextActive });
      onUnitsUpdated(prev => prev.map(u => (u.id === updated.id ? updated : u)));
      onNotify(
        'success',
        `Unidade "${updated.tradeName}" ${nextActive ? 'publicada' : 'ocultada'} no catálogo.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar unidade.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUnit) return;
    setBusyId(editingUnit.id);
    try {
      const updated = await adminService.updateUnit(editingUnit.id, {
        tradeName: tradeName.trim(),
        legalName: legalName.trim(),
        cnpj: cnpj.trim(),
        cnesNumber: cnesNumber.trim(),
        technicalLeadName: technicalLeadName.trim(),
        technicalLeadCrp: technicalLeadCrp.trim(),
        receptionWhatsapp: receptionWhatsapp.trim(),
        institutionalEmail: institutionalEmail.trim(),
        operatingHours: operatingHours.trim(),
        city: city.trim(),
        state: stateUf.trim().toUpperCase(),
        isActive,
      });
      onUnitsUpdated(prev => prev.map(u => (u.id === updated.id ? updated : u)));
      setEditingUnit(null);
      onNotify('success', `Dados da unidade "${updated.tradeName}" atualizados.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar unidade.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (unit: ClinicUnit) => {
    setBusyId(unit.id);
    try {
      await adminService.deleteUnit(unit.id);
      onUnitsUpdated(prev => prev.filter(u => u.id !== unit.id));
      setEditingUnit(null);
      setConfirmDeleteId(null);
      onNotify('success', `Unidade "${unit.tradeName}" removida.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao excluir unidade.');
    } finally {
      setBusyId(null);
    }
  };

  const tabs: { id: UnitFilter; label: string; count: number }[] = [
    { id: 'all', label: 'Todas', count: counts.all },
    { id: 'active', label: 'Ativas', count: counts.active },
    { id: 'inactive', label: 'Ocultas', count: counts.inactive },
  ];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
          {tabs.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === t.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {t.label}{' '}
              <span className="font-mono tabular-nums text-[11px] opacity-75">({t.count})</span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Buscar clínica, CNPJ, CNES ou cidade..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:border-teal-600"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {filteredUnits.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2">
            <Building2 className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              Nenhuma unidade clínica encontrada
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              As unidades cadastradas por profissionais homologados aparecerão aqui para moderação.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/40">
                  <th className="py-3 px-4">Unidade Clínica</th>
                  <th className="py-3 px-4">CNPJ / CNES</th>
                  <th className="py-3 px-4">Responsável Técnico</th>
                  <th className="py-3 px-4">Localização</th>
                  <th className="py-3 px-4">Catálogo</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredUnits.map(unit => {
                  const active = unit.isActive !== false;
                  const isBusy = busyId === unit.id;
                  return (
                    <tr
                      key={unit.id}
                      className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {unit.tradeName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {unit.legalName}
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono tabular-nums">
                        <div className="text-slate-800 dark:text-slate-200">{unit.cnpj}</div>
                        {unit.cnesNumber && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            CNES {unit.cnesNumber}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {unit.technicalLeadName}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                          {unit.technicalLeadCrp}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <div className="inline-flex items-center gap-1 text-slate-700 dark:text-slate-300">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span>
                            {unit.city}/{unit.state}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {unit.neighborhood}
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span
                          className={`font-medium ${
                            active
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {active ? 'Ativa' : 'Oculta'}
                        </span>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleToggleVisibility(unit)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer disabled:opacity-50"
                          >
                            {active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                            <span>{active ? 'Ocultar' : 'Publicar'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditor(unit)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>Editar</span>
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

      {/* Edit Modal */}
      {editingUnit && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={`Editar unidade ${editingUnit.tradeName}`}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                  {editingUnit.tradeName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Moderação e validação regulatória da unidade clínica
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUnit(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Nome Fantasia *
                  </label>
                  <input
                    type="text"
                    required
                    value={tradeName}
                    onChange={e => setTradeName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Razão Social *
                  </label>
                  <input
                    type="text"
                    required
                    value={legalName}
                    onChange={e => setLegalName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    CNPJ
                  </label>
                  <input
                    type="text"
                    value={cnpj}
                    onChange={e => setCnpj(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    CNES
                  </label>
                  <input
                    type="text"
                    value={cnesNumber}
                    onChange={e => setCnesNumber(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Responsável Técnico
                  </label>
                  <input
                    type="text"
                    value={technicalLeadName}
                    onChange={e => setTechnicalLeadName(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Registro do RT
                  </label>
                  <input
                    type="text"
                    value={technicalLeadCrp}
                    onChange={e => setTechnicalLeadCrp(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    WhatsApp da Recepção
                  </label>
                  <input
                    type="text"
                    value={receptionWhatsapp}
                    onChange={e => setReceptionWhatsapp(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    E-mail Institucional
                  </label>
                  <input
                    type="email"
                    value={institutionalEmail}
                    onChange={e => setInstitutionalEmail(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Horário de Funcionamento
                  </label>
                  <input
                    type="text"
                    value={operatingHours}
                    onChange={e => setOperatingHours(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Cidade
                    </label>
                    <input
                      type="text"
                      value={city}
                      onChange={e => setCity(e.target.value)}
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
                      value={stateUf}
                      onChange={e => setStateUf(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white uppercase"
                    />
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={e => setIsActive(e.target.checked)}
                  className="rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                />
                <span>Unidade ativa e visível no catálogo público</span>
              </label>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                {confirmDeleteId === editingUnit.id ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={busyId === editingUnit.id}
                      onClick={() => handleDelete(editingUnit)}
                      className="px-3 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      Confirmar Exclusão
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
                    onClick={() => setConfirmDeleteId(editingUnit.id)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Excluir Unidade</span>
                  </button>
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setEditingUnit(null)}
                    className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={busyId === editingUnit.id}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {busyId === editingUnit.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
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
