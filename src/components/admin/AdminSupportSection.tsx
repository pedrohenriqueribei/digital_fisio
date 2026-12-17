import React, { useEffect, useMemo, useState } from 'react';
import {
  Inbox,
  PhoneCall,
  Search,
  Clock,
  CheckCircle2,
  MessageSquare,
  Trash2,
  Save,
  Loader2,
  Mail,
} from 'lucide-react';
import { CONTACT_SUBJECT_OPTIONS, ContactInquiry } from '../../types/contact';
import { PlatformSettings } from '../../types/admin';
import { adminService } from '../../services/adminService';

interface AdminSupportSectionProps {
  inquiries: ContactInquiry[];
  settings: PlatformSettings;
  onInquiriesUpdated: (updater: (prev: ContactInquiry[]) => ContactInquiry[]) => void;
  onSettingsSaved: (updated: PlatformSettings) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

type SupportSubTab = 'inbox' | 'channels';
type InquiryFilter = 'all' | 'pending' | 'in_progress' | 'resolved';

const SUBJECT_LABEL_MAP = new Map<string, string>(
  CONTACT_SUBJECT_OPTIONS.map(o => [o.value, o.label])
);

export const AdminSupportSection: React.FC<AdminSupportSectionProps> = ({
  inquiries,
  settings,
  onInquiriesUpdated,
  onSettingsSaved,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<SupportSubTab>('inbox');
  const [statusFilter, setStatusFilter] = useState<InquiryFilter>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(
    inquiries[0]?.id || null
  );
  const [editStatus, setEditStatus] = useState<'pending' | 'in_progress' | 'resolved'>('pending');
  const [editNotes, setEditNotes] = useState('');
  const [savingInquiry, setSavingInquiry] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Public contact channels form
  const [contactEmail, setContactEmail] = useState(settings.contactEmail);
  const [contactWhatsapp, setContactWhatsapp] = useState(settings.contactWhatsapp);
  const [contactPhone, setContactPhone] = useState(settings.contactPhone);
  const [responseSlaText, setResponseSlaText] = useState(settings.responseSlaText);
  const [supportHoursWeekday, setSupportHoursWeekday] = useState(settings.supportHoursWeekday);
  const [supportHoursSaturday, setSupportHoursSaturday] = useState(settings.supportHoursSaturday);
  const [headquartersCity, setHeadquartersCity] = useState(settings.headquartersCity);
  const [headquartersAddress, setHeadquartersAddress] = useState(settings.headquartersAddress);
  const [emergencyNotice, setEmergencyNotice] = useState(settings.emergencyNotice);
  const [savingChannels, setSavingChannels] = useState(false);

  useEffect(() => {
    setContactEmail(settings.contactEmail);
    setContactWhatsapp(settings.contactWhatsapp);
    setContactPhone(settings.contactPhone);
    setResponseSlaText(settings.responseSlaText);
    setSupportHoursWeekday(settings.supportHoursWeekday);
    setSupportHoursSaturday(settings.supportHoursSaturday);
    setHeadquartersCity(settings.headquartersCity);
    setHeadquartersAddress(settings.headquartersAddress);
    setEmergencyNotice(settings.emergencyNotice);
  }, [settings]);

  const counts = useMemo(() => {
    let pending = 0;
    let inProgress = 0;
    let resolved = 0;
    for (const item of inquiries) {
      if (item.status === 'resolved') resolved++;
      else if (item.status === 'in_progress') inProgress++;
      else pending++;
    }
    return { all: inquiries.length, pending, inProgress, resolved };
  }, [inquiries]);

  const filteredInquiries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inquiries.filter(item => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.protocol.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        item.email.toLowerCase().includes(q) ||
        item.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, statusFilter, search]);

  const selectedInquiry = useMemo(
    () => inquiries.find(i => i.id === selectedId) || filteredInquiries[0] || null,
    [inquiries, selectedId, filteredInquiries]
  );

  useEffect(() => {
    if (selectedInquiry) {
      setEditStatus(selectedInquiry.status);
      setEditNotes(selectedInquiry.adminNotes || '');
      setConfirmDeleteId(null);
    }
  }, [selectedInquiry]);

  const handleSaveInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedInquiry) return;
    setSavingInquiry(true);
    try {
      const updated = await adminService.updateInquiry(selectedInquiry.id, {
        status: editStatus,
        adminNotes: editNotes.trim(),
      });
      onInquiriesUpdated(prev => prev.map(i => (i.id === updated.id ? updated : i)));
      onNotify('success', `Chamado ${updated.protocol} atualizado no MySQL.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao atualizar chamado.');
    } finally {
      setSavingInquiry(false);
    }
  };

  const handleDeleteInquiry = async (id: string) => {
    setSavingInquiry(true);
    try {
      await adminService.deleteInquiry(id);
      onInquiriesUpdated(prev => prev.filter(i => i.id !== id));
      setSelectedId(null);
      setConfirmDeleteId(null);
      onNotify('success', 'Chamado removido do histórico.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao excluir chamado.');
    } finally {
      setSavingInquiry(false);
    }
  };

  const handleSaveChannels = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingChannels(true);
    try {
      const updated = await adminService.saveSettings({
        contactEmail: contactEmail.trim(),
        contactWhatsapp: contactWhatsapp.trim(),
        contactPhone: contactPhone.trim(),
        responseSlaText: responseSlaText.trim(),
        supportHoursWeekday: supportHoursWeekday.trim(),
        supportHoursSaturday: supportHoursSaturday.trim(),
        headquartersCity: headquartersCity.trim(),
        headquartersAddress: headquartersAddress.trim(),
        emergencyNotice: emergencyNotice.trim(),
      });
      onSettingsSaved(updated);
      onNotify('success', 'Canais do Fale Conosco atualizados e sincronizados no MySQL.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Erro ao salvar canais públicos.');
    } finally {
      setSavingChannels(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-2 inline-flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setSubTab('inbox')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'inbox'
              ? 'bg-teal-700 text-white dark:bg-teal-600'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Inbox className="w-4 h-4" />
          <span>Caixa de Entrada (Fale Conosco)</span>
          <span className="font-mono tabular-nums opacity-85">({counts.pending})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('channels')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
            subTab === 'channels'
              ? 'bg-teal-700 text-white dark:bg-teal-600'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <PhoneCall className="w-4 h-4" />
          <span>Canais Públicos de Contato</span>
        </button>
      </div>

      {subTab === 'inbox' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Filter + Inquiry List */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'Todos', count: counts.all },
                    { id: 'pending', label: 'Pendentes', count: counts.pending },
                    { id: 'in_progress', label: 'Em Atendimento', count: counts.inProgress },
                    { id: 'resolved', label: 'Resolvidos', count: counts.resolved },
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      statusFilter === tab.id
                        ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {tab.label}{' '}
                    <span className="font-mono tabular-nums text-[11px] opacity-75">
                      ({tab.count})
                    </span>
                  </button>
                ))}
              </div>

              <div className="relative w-full sm:w-56">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  placeholder="Protocolo, nome ou e-mail..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
              {filteredInquiries.length === 0 ? (
                <div className="py-12 px-4 text-center space-y-2">
                  <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto" />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Nenhum chamado encontrado
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Mensagens enviadas pelo formulário Fale Conosco aparecem aqui.
                  </p>
                </div>
              ) : (
                filteredInquiries.map(item => {
                  const isSelected = selectedInquiry?.id === item.id;
                  const subjectLabel = SUBJECT_LABEL_MAP.get(item.subject) || item.subject;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className={`w-full text-left p-4 transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50/70 dark:bg-teal-950/40'
                          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono font-semibold text-teal-700 dark:text-teal-400 tabular-nums">
                          {item.protocol}
                        </span>
                        <span
                          className={`font-medium inline-flex items-center gap-1 ${
                            item.status === 'resolved'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : item.status === 'in_progress'
                              ? 'text-sky-700 dark:text-sky-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {item.status === 'resolved' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {item.status === 'resolved'
                              ? 'Resolvido'
                              : item.status === 'in_progress'
                              ? 'Em Atendimento'
                              : 'Pendente'}
                          </span>
                        </span>
                      </div>

                      <div className="mt-1 flex items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                          {item.name}
                        </p>
                        <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono tabular-nums shrink-0">
                          {new Date(item.createdAt).toLocaleDateString('pt-BR')}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                        {item.email} · {subjectLabel}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 line-clamp-2">
                        {item.message}
                      </p>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right: Inquiry Inspector */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sticky top-20">
            {selectedInquiry ? (
              <form onSubmit={handleSaveInquiry} className="space-y-4">
                <div className="pb-3 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono font-semibold text-teal-700 dark:text-teal-400">
                      {selectedInquiry.protocol}
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white mt-0.5">
                      {selectedInquiry.name}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {selectedInquiry.email}
                      {selectedInquiry.phone ? ` · ${selectedInquiry.phone}` : ''}
                    </p>
                  </div>
                  <a
                    href={`mailto:${encodeURIComponent(selectedInquiry.email)}?subject=${encodeURIComponent(
                      `[Digital Fisio ${selectedInquiry.protocol}] Retorno ao seu contato`
                    )}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0"
                  >
                    <Mail className="w-3.5 h-3.5" />
                    <span>Responder</span>
                  </a>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide">
                    Assunto: {SUBJECT_LABEL_MAP.get(selectedInquiry.subject) || selectedInquiry.subject}
                  </span>
                  <div className="p-3.5 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    {selectedInquiry.message}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Status do Chamado
                  </label>
                  <select
                    value={editStatus}
                    onChange={e =>
                      setEditStatus(e.target.value as 'pending' | 'in_progress' | 'resolved')
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="pending">Pendente</option>
                    <option value="in_progress">Em Atendimento</option>
                    <option value="resolved">Resolvido</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Observações Internas da Administração
                  </label>
                  <textarea
                    rows={4}
                    value={editNotes}
                    onChange={e => setEditNotes(e.target.value)}
                    placeholder="Registre providências, data de retorno ou encaminhamento técnico..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  {confirmDeleteId === selectedInquiry.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={savingInquiry}
                        onClick={() => handleDeleteInquiry(selectedInquiry.id)}
                        className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        Confirmar Exclusão
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedInquiry.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Excluir</span>
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={savingInquiry}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {savingInquiry ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    <span>Salvar Chamado</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Selecione um chamado da caixa de entrada para visualizar detalhes e atualizar o status.
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Public Contact Channels Editor */
        <form
          onSubmit={handleSaveChannels}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6"
        >
          <div className="pb-4 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Informações Públicas do Fale Conosco
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Estes dados são exibidos imediatamente na página pública Fale Conosco e no rodapé da plataforma.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                E-mail Oficial de Suporte
              </label>
              <input
                type="email"
                required
                value={contactEmail}
                onChange={e => setContactEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Prazo Médio de Resposta (SLA)
              </label>
              <input
                type="text"
                value={responseSlaText}
                onChange={e => setResponseSlaText(e.target.value)}
                placeholder="Resposta média em até 24h úteis"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                WhatsApp de Atendimento
              </label>
              <input
                type="text"
                value={contactWhatsapp}
                onChange={e => setContactWhatsapp(e.target.value)}
                placeholder="(11) 98765-4321"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Telefone Central
              </label>
              <input
                type="text"
                value={contactPhone}
                onChange={e => setContactPhone(e.target.value)}
                placeholder="(11) 4002-8922"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Horário (Segunda a Sexta)
              </label>
              <input
                type="text"
                value={supportHoursWeekday}
                onChange={e => setSupportHoursWeekday(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Horário (Sábados)
              </label>
              <input
                type="text"
                value={supportHoursSaturday}
                onChange={e => setSupportHoursSaturday(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Cidade / Sede Operacional
              </label>
              <input
                type="text"
                value={headquartersCity}
                onChange={e => setHeadquartersCity(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Endereço / Abrangência Complementar
              </label>
              <input
                type="text"
                value={headquartersAddress}
                onChange={e => setHeadquartersAddress(e.target.value)}
                placeholder="Teleatendimento e clínicas presenciais integradas em todo o Brasil"
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Aviso de Urgência & Emergência (Exibido no Fale Conosco e Rodapé)
              </label>
              <textarea
                rows={3}
                value={emergencyNotice}
                onChange={e => setEmergencyNotice(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end">
            <button
              type="submit"
              disabled={savingChannels}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {savingChannels ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              <span>Salvar Canais no MySQL</span>
            </button>
          </div>
        </form>
      )}
    </div>
  );
};
