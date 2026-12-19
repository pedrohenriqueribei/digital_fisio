import React, { useState, useEffect, useMemo } from 'react';
import {
  ProfessionalRecordTemplate,
  MedicalRecordFieldConfig,
  MedicalRecordSectionConfig,
  FieldPrivacy,
  FieldType,
  createDefaultRecordTemplate,
} from '../../types/psychologicalRecord';
import {
  X,
  Settings,
  Plus,
  Trash2,
  Pencil,
  ChevronUp,
  ChevronDown,
  Lock,
  Globe,
  Shield,
  RotateCcw,
  Save,
  AlertTriangle,
  CheckCircle2,
  FolderPlus,
  Eye,
  FileText,
  Info,
} from 'lucide-react';

interface RecordTemplateConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  template: ProfessionalRecordTemplate;
  onSave: (updated: ProfessionalRecordTemplate) => Promise<void>;
  onResetDefault: () => Promise<ProfessionalRecordTemplate>;
}

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
  text: 'Texto curto',
  textarea: 'Texto longo',
  number: 'Número',
  date: 'Data',
  select: 'Seleção única',
  checkbox: 'Caixa de seleção',
};

const NEW_SECTION_OPTION = '__new_section__';

function slugifySectionId(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 36);
  return base || `secao_${Date.now().toString(36)}`;
}

function makeCustomFieldId(label: string): string {
  const base = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  return `custom_${base || 'campo'}_${Date.now().toString(36).slice(-4)}`;
}

export const RecordTemplateConfigModal: React.FC<RecordTemplateConfigModalProps> = ({
  isOpen,
  onClose,
  template,
  onSave,
  onResetDefault,
}) => {
  const [draftSections, setDraftSections] = useState<MedicalRecordSectionConfig[]>([]);
  const [draftFields, setDraftFields] = useState<MedicalRecordFieldConfig[]>([]);
  const [privacyFilter, setPrivacyFilter] = useState<'all' | 'compartilhavel' | 'sigiloso' | 'normativo'>('all');

  // Add/Edit Field form state
  const [fieldEditorOpen, setFieldEditorOpen] = useState(false);
  const [editingFieldId, setEditingFieldId] = useState<string | null>(null);
  const [fieldLabel, setFieldLabel] = useState('');
  const [fieldSectionId, setFieldSectionId] = useState('demanda');
  const [inlineNewSectionTitle, setInlineNewSectionTitle] = useState('');
  const [inlineNewSectionPrivacy, setInlineNewSectionPrivacy] = useState<FieldPrivacy>('sigiloso');
  const [fieldType, setFieldType] = useState<FieldType>('text');
  const [fieldPlaceholder, setFieldPlaceholder] = useState('');
  const [fieldOptionsText, setFieldOptionsText] = useState('');
  const [fieldRequired, setFieldRequired] = useState(false);
  const [fieldPrivacy, setFieldPrivacy] = useState<FieldPrivacy>('compartilhavel');
  const [fieldFormError, setFieldFormError] = useState('');

  // New Section form state
  const [sectionEditorOpen, setSectionEditorOpen] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newSectionDescription, setNewSectionDescription] = useState('');
  const [newSectionPrivacy, setNewSectionPrivacy] = useState<FieldPrivacy>('sigiloso');
  const [sectionFormError, setSectionFormError] = useState('');

  // Confirmation & persistence states
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmDeleteSectionId, setConfirmDeleteSectionId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isResetting, setIsResetting] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setDraftSections(template.sections.map(s => ({ ...s })));
    setDraftFields(
      template.fields.map(f => ({
        ...f,
        options: f.options ? [...f.options] : undefined,
      }))
    );
    setHasUnsavedChanges(false);
    setFeedback(null);
    setConfirmResetOpen(false);
    setConfirmDeleteSectionId(null);
    setFieldEditorOpen(false);
    setSectionEditorOpen(false);
  }, [isOpen, template]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !fieldEditorOpen && !sectionEditorOpen && !confirmResetOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, fieldEditorOpen, sectionEditorOpen, confirmResetOpen, onClose]);

  const sortedSections = useMemo(
    () => [...draftSections].sort((a, b) => a.order - b.order),
    [draftSections]
  );

  const stats = useMemo(() => {
    const shareable = draftFields.filter(f => f.privacy === 'compartilhavel').length;
    const confidential = draftFields.filter(f => f.privacy === 'sigiloso').length;
    const custom = draftFields.filter(f => !f.isSystemField).length;
    return { total: draftFields.length, shareable, confidential, custom };
  }, [draftFields]);

  const hasPersonalNotesSection = draftSections.some(s => s.id === 'anotacoes_pessoais');

  if (!isOpen) return null;

  const openAddField = (defaultSectionId?: string) => {
    const targetSecId = defaultSectionId || sortedSections[0]?.id || 'identificacao';
    const targetSec = draftSections.find(s => s.id === targetSecId);
    setEditingFieldId(null);
    setFieldLabel('');
    setFieldSectionId(targetSecId);
    setInlineNewSectionTitle('');
    setInlineNewSectionPrivacy('sigiloso');
    setFieldType('text');
    setFieldPlaceholder('');
    setFieldOptionsText('');
    setFieldRequired(false);
    setFieldPrivacy(targetSec?.defaultPrivacy || 'compartilhavel');
    setFieldFormError('');
    setSectionEditorOpen(false);
    setFieldEditorOpen(true);
  };

  const openEditField = (field: MedicalRecordFieldConfig) => {
    setEditingFieldId(field.id);
    setFieldLabel(field.label);
    setFieldSectionId(field.sectionId);
    setInlineNewSectionTitle('');
    setInlineNewSectionPrivacy('sigiloso');
    setFieldType(field.type);
    setFieldPlaceholder(field.placeholder || '');
    setFieldOptionsText((field.options || []).join('\n'));
    setFieldRequired(field.required);
    setFieldPrivacy(field.privacy);
    setFieldFormError('');
    setSectionEditorOpen(false);
    setFieldEditorOpen(true);
  };

  const handleSaveFieldEditor = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = fieldLabel.trim();
    if (!cleanLabel) {
      setFieldFormError('Informe o nome (label) do campo.');
      return;
    }

    let parsedOptions: string[] | undefined;
    if (fieldType === 'select') {
      parsedOptions = fieldOptionsText
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);
      if (parsedOptions.length === 0) {
        setFieldFormError('Adicione pelo menos uma opção para campos de seleção única (uma por linha).');
        return;
      }
    }

    let targetSectionId = fieldSectionId;
    let nextSections = draftSections;

    if (fieldSectionId === NEW_SECTION_OPTION) {
      const cleanSecTitle = inlineNewSectionTitle.trim();
      if (!cleanSecTitle) {
        setFieldFormError('Informe o nome da nova seção.');
        return;
      }
      let newSecId = slugifySectionId(cleanSecTitle);
      if (draftSections.some(s => s.id === newSecId)) {
        newSecId = `${newSecId}_${Date.now().toString(36).slice(-3)}`;
      }
      const nextOrder = draftSections.reduce((max, s) => Math.max(max, s.order), 0) + 1;
      const createdSection: MedicalRecordSectionConfig = {
        id: newSecId,
        title: cleanSecTitle,
        badge: `${nextOrder}`,
        description:
          inlineNewSectionPrivacy === 'sigiloso'
            ? 'Seção exclusiva do profissional autor (omitida em PDFs e compartilhamentos).'
            : 'Seção personalizada do prontuário.',
        order: nextOrder,
        isSystemSection: false,
        defaultPrivacy: inlineNewSectionPrivacy,
      };
      nextSections = [...draftSections, createdSection];
      setDraftSections(nextSections);
      targetSectionId = newSecId;
    }

    const sectionFields = draftFields.filter(f => f.sectionId === targetSectionId);

    if (editingFieldId) {
      setDraftFields(prev =>
        prev.map(f => {
          if (f.id !== editingFieldId) return f;
          if (f.isNormativeRequired) return f;
          return {
            ...f,
            label: cleanLabel,
            sectionId: targetSectionId,
            type: f.isSystemField ? f.type : fieldType,
            placeholder: fieldPlaceholder.trim() || undefined,
            options: fieldType === 'select' ? parsedOptions : undefined,
            required: fieldRequired,
            privacy: fieldPrivacy,
          };
        })
      );
    } else {
      const maxOrder = sectionFields.reduce((max, f) => Math.max(max, f.order), 0);
      const newField: MedicalRecordFieldConfig = {
        id: makeCustomFieldId(cleanLabel),
        label: cleanLabel,
        sectionId: targetSectionId,
        type: fieldType,
        placeholder: fieldPlaceholder.trim() || undefined,
        options: parsedOptions,
        required: fieldRequired,
        isSystemField: false,
        isNormativeRequired: false,
        privacy: fieldPrivacy,
        order: maxOrder + 1,
      };
      setDraftFields(prev => [...prev, newField]);
    }

    setHasUnsavedChanges(true);
    setFieldEditorOpen(false);
    setEditingFieldId(null);
    setFeedback(null);
  };

  const handleToggleFieldPrivacy = (fieldId: string) => {
    setDraftFields(prev =>
      prev.map(f => {
        if (f.id !== fieldId || f.isNormativeRequired) return f;
        return {
          ...f,
          privacy: f.privacy === 'compartilhavel' ? 'sigiloso' : 'compartilhavel',
        };
      })
    );
    setHasUnsavedChanges(true);
    setFeedback(null);
  };

  const handleDeleteField = (fieldId: string) => {
    const target = draftFields.find(f => f.id === fieldId);
    if (!target || target.isNormativeRequired) return;
    setDraftFields(prev => prev.filter(f => f.id !== fieldId));
    setHasUnsavedChanges(true);
    setFeedback(null);
  };

  const handleMoveField = (sectionId: string, fieldId: string, direction: 'up' | 'down') => {
    const inSection = draftFields
      .filter(f => f.sectionId === sectionId)
      .sort((a, b) => a.order - b.order);
    const idx = inSection.findIndex(f => f.id === fieldId);
    if (idx === -1) return;
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (swapIdx < 0 || swapIdx >= inSection.length) return;

    const reordered = [...inSection];
    const [item] = reordered.splice(idx, 1);
    reordered.splice(swapIdx, 0, item);

    const updatedOrderMap = new Map<string, number>();
    reordered.forEach((f, i) => updatedOrderMap.set(f.id, i + 1));

    setDraftFields(prev =>
      prev.map(f =>
        updatedOrderMap.has(f.id) ? { ...f, order: updatedOrderMap.get(f.id)! } : f
      )
    );
    setHasUnsavedChanges(true);
  };

  const handleCreateSection = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = newSectionTitle.trim();
    if (!cleanTitle) {
      setSectionFormError('Informe o nome da nova seção.');
      return;
    }
    let secId = slugifySectionId(cleanTitle);
    if (draftSections.some(s => s.id === secId)) {
      secId = `${secId}_${Date.now().toString(36).slice(-3)}`;
    }
    const nextOrder = draftSections.reduce((max, s) => Math.max(max, s.order), 0) + 1;
    const newSec: MedicalRecordSectionConfig = {
      id: secId,
      title: cleanTitle,
      badge: `${nextOrder}`,
      description:
        newSectionDescription.trim() ||
        (newSectionPrivacy === 'sigiloso'
          ? 'Anotações restritas ao profissional autor. Omitidas de PDFs e compartilhamentos.'
          : 'Seção personalizada adicionada pelo profissional.'),
      order: nextOrder,
      isSystemSection: false,
      defaultPrivacy: newSectionPrivacy,
    };
    setDraftSections(prev => [...prev, newSec]);
    setNewSectionTitle('');
    setNewSectionDescription('');
    setNewSectionPrivacy('sigiloso');
    setSectionFormError('');
    setSectionEditorOpen(false);
    setHasUnsavedChanges(true);
    setFeedback(null);
  };

  const handleCreateQuickPrivateNotesSection = () => {
    if (hasPersonalNotesSection) {
      openAddField('anotacoes_pessoais');
      return;
    }
    const nextOrder = draftSections.reduce((max, s) => Math.max(max, s.order), 0) + 1;
    const sec: MedicalRecordSectionConfig = {
      id: 'anotacoes_pessoais',
      title: 'Anotações Pessoais / Sigilosas do Profissional',
      badge: 'S',
      description:
        'Impressões técnicas e notas privadas exclusivas do profissional autor. Nunca entram em PDFs ou compartilhamentos com o paciente.',
      order: nextOrder,
      isSystemSection: false,
      defaultPrivacy: 'sigiloso',
    };
    setDraftSections(prev => [...prev, sec]);
    setHasUnsavedChanges(true);
    setFeedback({
      type: 'success',
      message: 'Seção "Anotações Pessoais / Sigilosas do Profissional" criada! Adicione campos abaixo e salve.',
    });
  };

  const handleDeleteSection = (sectionId: string) => {
    const sec = draftSections.find(s => s.id === sectionId);
    if (!sec || sec.isSystemSection) return;
    setDraftSections(prev => prev.filter(s => s.id !== sectionId));
    setDraftFields(prev => prev.filter(f => f.sectionId !== sectionId));
    setConfirmDeleteSectionId(null);
    setHasUnsavedChanges(true);
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    setFeedback(null);
    try {
      await onSave({
        ...template,
        updatedAt: new Date().toISOString(),
        sections: draftSections,
        fields: draftFields,
      });
      setHasUnsavedChanges(false);
      setFeedback({
        type: 'success',
        message: 'Configuração do prontuário salva e aplicada ao formulário de abertura.',
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? `Não foi possível salvar: ${err.message}`
            : 'Erro ao salvar a configuração do prontuário.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    setIsResetting(true);
    setFeedback(null);
    try {
      const restored = await onResetDefault();
      setDraftSections(restored.sections.map(s => ({ ...s })));
      setDraftFields(restored.fields.map(f => ({ ...f, options: f.options ? [...f.options] : undefined })));
      setConfirmResetOpen(false);
      setHasUnsavedChanges(false);
      setFeedback({
        type: 'success',
        message: 'Configuração restaurada para os campos normativos padrão.',
      });
    } catch {
      const localDef = createDefaultRecordTemplate(template.professionalId, template.tenantId);
      setDraftSections(localDef.sections);
      setDraftFields(localDef.fields);
      setConfirmResetOpen(false);
      setFeedback({
        type: 'error',
        message: 'Falha ao sincronizar restauração com o servidor. Tente novamente.',
      });
    } finally {
      setIsResetting(false);
    }
  };

  const matchesFilter = (field: MedicalRecordFieldConfig) => {
    if (privacyFilter === 'compartilhavel') return field.privacy === 'compartilhavel';
    if (privacyFilter === 'sigiloso') return field.privacy === 'sigiloso';
    if (privacyFilter === 'normativo') return Boolean(field.isNormativeRequired);
    return true;
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-xs">
      {/* Backdrop Click Close */}
      <div className="flex-1" onClick={onClose} aria-hidden="true" />

      {/* Wide Side Drawer */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="record-config-title"
        className="relative w-full max-w-4xl bg-white dark:bg-slate-900 shadow-2xl border-l border-slate-200 dark:border-slate-800 flex flex-col h-full overflow-hidden animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="px-6 py-5 bg-slate-900 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-teal-500/20 text-teal-400 flex items-center justify-center border border-teal-400/30 shrink-0 mt-0.5">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 id="record-config-title" className="text-base sm:text-lg font-bold tracking-tight flex items-center gap-2 flex-wrap">
                Configurar Prontuário Clínico
                <span className="text-[10px] font-semibold bg-teal-500/20 text-teal-300 border border-teal-400/30 px-2 py-0.5 rounded-full">
                  Isolado por Profissional
                </span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Personalize seções, campos extras e o nível de sigilo (compartilhável em PDF vs. exclusivo do profissional).
              </p>
              <div className="flex items-center gap-3 mt-2.5 text-[11px] flex-wrap">
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <strong>{stats.total}</strong> campos ({stats.custom} personalizados)
                </span>
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Globe className="w-3 h-3" />
                  <strong>{stats.shareable}</strong> compartilháveis
                </span>
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Lock className="w-3 h-3" />
                  <strong>{stats.confidential}</strong> sigilosos
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
            aria-label="Fechar configuração"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar & Filters */}
        <div className="px-6 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 space-y-3 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openAddField()}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Adicionar Novo Campo</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFieldEditorOpen(false);
                  setSectionFormError('');
                  setSectionEditorOpen(prev => !prev);
                }}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl transition-colors"
              >
                <FolderPlus className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                <span>Nova Seção</span>
              </button>

              {!hasPersonalNotesSection && (
                <button
                  type="button"
                  onClick={handleCreateQuickPrivateNotesSection}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-amber-900 dark:text-amber-200 bg-amber-50 dark:bg-amber-950/50 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-300 dark:border-amber-800 rounded-xl transition-colors"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                  <span>Criar Seção Sigilosa</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1 rounded-xl border border-slate-200 dark:border-slate-800 text-[11px] font-medium">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'compartilhavel', label: 'Compartilháveis' },
                { id: 'sigiloso', label: 'Sigilosos' },
                { id: 'normativo', label: 'Normativos' },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPrivacyFilter(tab.id as any)}
                  className={`px-2.5 py-1 rounded-lg transition-colors whitespace-nowrap ${
                    privacyFilter === tab.id
                      ? 'bg-slate-900 dark:bg-teal-700 text-white font-bold'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {feedback && (
            <div
              className={`px-3.5 py-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                feedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              <span className="flex items-center gap-2 font-medium">
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                )}
                {feedback.message}
              </span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5 bg-white dark:bg-slate-900">
          {/* Privacy Legend */}
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
            <div className="flex items-start gap-2 flex-1">
              <Globe className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-emerald-800 dark:text-emerald-300">Compartilhável:</strong> incluído normalmente em exportações PDF e visualização do paciente.
              </span>
            </div>
            <div className="flex items-start gap-2 flex-1">
              <Lock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong className="text-amber-800 dark:text-amber-300">Sigiloso / Exclusivo:</strong> visível somente ao profissional autor e omitido automaticamente em PDFs e compartilhamentos.
              </span>
            </div>
          </div>

          {/* Inline New Section Form */}
          {sectionEditorOpen && (
            <form
              onSubmit={handleCreateSection}
              className="p-5 rounded-2xl border-2 border-teal-600/40 bg-teal-50/40 dark:bg-teal-950/20 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm">
                  <FolderPlus className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                  Criar Nova Seção no Prontuário
                </h3>
                <button
                  type="button"
                  onClick={() => setSectionEditorOpen(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {sectionFormError && (
                <p className="text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2 font-medium">
                  {sectionFormError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nome da Seção *
                  </label>
                  <input
                    type="text"
                    value={newSectionTitle}
                    onChange={e => setNewSectionTitle(e.target.value)}
                    placeholder="Ex: Anotações Pessoais / Sigilosas do Profissional"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Descrição (opcional)
                  </label>
                  <input
                    type="text"
                    value={newSectionDescription}
                    onChange={e => setNewSectionDescription(e.target.value)}
                    placeholder="Breve orientação sobre o conteúdo desta seção"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Privacidade Padrão dos Campos
                  </label>
                  <select
                    value={newSectionPrivacy}
                    onChange={e => setNewSectionPrivacy(e.target.value as FieldPrivacy)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                  >
                    <option value="sigiloso">Sigiloso / Exclusivo do Profissional</option>
                    <option value="compartilhavel">Compartilhável (entra no PDF)</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSectionEditorOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-xs"
                >
                  Criar Seção
                </button>
              </div>
            </form>
          )}

          {/* Inline Add/Edit Field Form */}
          {fieldEditorOpen && (
            <form
              onSubmit={handleSaveFieldEditor}
              className="p-5 rounded-2xl border-2 border-teal-600/50 bg-slate-50 dark:bg-slate-800/70 space-y-4 text-xs shadow-sm"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900 dark:text-white flex items-center gap-2 text-sm">
                  {editingFieldId ? (
                    <>
                      <Pencil className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      Editar Campo
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                      Adicionar Novo Campo ao Prontuário
                    </>
                  )}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setFieldEditorOpen(false);
                    setEditingFieldId(null);
                  }}
                  className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {fieldFormError && (
                <p className="text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2 font-medium">
                  {fieldFormError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Nome do Campo (Label) *
                  </label>
                  <input
                    type="text"
                    value={fieldLabel}
                    onChange={e => setFieldLabel(e.target.value)}
                    placeholder="Ex: Escala de Dor (EVA Inicial), Hipótese Complementar..."
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Seção de Destino *
                  </label>
                  <select
                    value={fieldSectionId}
                    onChange={e => setFieldSectionId(e.target.value)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                  >
                    {sortedSections.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.badge ? `${s.badge}. ` : ''}
                        {s.title}
                      </option>
                    ))}
                    <option value={NEW_SECTION_OPTION}>+ Criar nova seção...</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Tipo de Entrada *
                  </label>
                  <select
                    value={fieldType}
                    disabled={Boolean(
                      editingFieldId && draftFields.find(f => f.id === editingFieldId)?.isSystemField
                    )}
                    onChange={e => setFieldType(e.target.value as FieldType)}
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100 disabled:opacity-60"
                  >
                    <option value="text">Texto curto (text)</option>
                    <option value="textarea">Texto longo (textarea)</option>
                    <option value="number">Número (number)</option>
                    <option value="date">Data (date)</option>
                    <option value="select">Seleção única (select)</option>
                    <option value="checkbox">Caixa de seleção (checkbox)</option>
                  </select>
                </div>

                {fieldSectionId === NEW_SECTION_OPTION && (
                  <>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Nome da Nova Seção *
                      </label>
                      <input
                        type="text"
                        value={inlineNewSectionTitle}
                        onChange={e => setInlineNewSectionTitle(e.target.value)}
                        placeholder="Ex: Anotações Pessoais / Sigilosas"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                        Privacidade da Nova Seção
                      </label>
                      <select
                        value={inlineNewSectionPrivacy}
                        onChange={e => {
                          const p = e.target.value as FieldPrivacy;
                          setInlineNewSectionPrivacy(p);
                          setFieldPrivacy(p);
                        }}
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                      >
                        <option value="sigiloso">Sigiloso / Exclusivo</option>
                        <option value="compartilhavel">Compartilhável</option>
                      </select>
                    </div>
                  </>
                )}

                {fieldType === 'select' && (
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Opções de Seleção (uma por linha) *
                    </label>
                    <textarea
                      rows={3}
                      value={fieldOptionsText}
                      onChange={e => setFieldOptionsText(e.target.value)}
                      placeholder={'Leve\nModerada\nIntensa'}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                    />
                  </div>
                )}

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Placeholder / Texto de Ajuda (opcional)
                  </label>
                  <input
                    type="text"
                    value={fieldPlaceholder}
                    onChange={e => setFieldPlaceholder(e.target.value)}
                    placeholder="Texto orientativo exibido dentro do campo"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-teal-600 text-slate-800 dark:text-slate-100"
                  />
                </div>

                {/* Required Toggle */}
                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={fieldRequired}
                      onChange={e => setFieldRequired(e.target.checked)}
                      className="w-4 h-4 rounded text-teal-700 focus:ring-teal-600"
                    />
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      Campo obrigatório no preenchimento
                    </span>
                  </label>
                </div>

                {/* Privacy Selector */}
                <div className="sm:col-span-2 space-y-1.5">
                  <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-300">
                    Nível de Sigilo e Compartilhamento *
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setFieldPrivacy('compartilhavel')}
                      className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                        fieldPrivacy === 'compartilhavel'
                          ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-900'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Globe className={`w-4 h-4 mt-0.5 shrink-0 ${fieldPrivacy === 'compartilhavel' ? 'text-emerald-600' : 'text-slate-400'}`} />
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white block">Compartilhável</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block">
                          Aparece em exportações PDF e compartilhamento com o paciente.
                        </span>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setFieldPrivacy('sigiloso')}
                      className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                        fieldPrivacy === 'sigiloso'
                          ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-500 ring-2 ring-amber-200 dark:ring-amber-900'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <Lock className={`w-4 h-4 mt-0.5 shrink-0 ${fieldPrivacy === 'sigiloso' ? 'text-amber-600' : 'text-slate-400'}`} />
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white block">Sigiloso / Exclusivo do Profissional</span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug block">
                          Omitido automaticamente em PDFs e telas do paciente.
                        </span>
                      </div>
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                <button
                  type="button"
                  onClick={() => {
                    setFieldEditorOpen(false);
                    setEditingFieldId(null);
                  }}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-700 rounded-xl"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-xs"
                >
                  {editingFieldId ? 'Atualizar Campo' : 'Incluir Campo'}
                </button>
              </div>
            </form>
          )}

          {/* Sections & Fields List */}
          <div className="space-y-4">
            {sortedSections.map(section => {
              const allInSection = draftFields
                .filter(f => f.sectionId === section.id)
                .sort((a, b) => a.order - b.order);
              const visibleFields = allInSection.filter(matchesFilter);

              if (privacyFilter !== 'all' && visibleFields.length === 0) {
                return null;
              }

              const isPrivateSection = section.defaultPrivacy === 'sigiloso';

              return (
                <div
                  key={section.id}
                  className={`rounded-2xl border overflow-hidden ${
                    isPrivateSection
                      ? 'border-amber-300 dark:border-amber-800 bg-amber-50/20 dark:bg-amber-950/10'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }`}
                >
                  {/* Section Header */}
                  <div
                    className={`px-4 py-3 border-b flex items-center justify-between gap-3 ${
                      isPrivateSection
                        ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/80'
                        : 'bg-slate-50 dark:bg-slate-800/60 border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                      <span
                        className={`px-2 h-6 min-w-6 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                          isPrivateSection
                            ? 'bg-amber-600 text-white'
                            : 'bg-teal-700 text-white'
                        }`}
                      >
                        {section.badge || '•'}
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wide truncate">
                            {section.title}
                          </h4>
                          {isPrivateSection && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-900 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/60 border border-amber-300 dark:border-amber-700 px-2 py-0.5 rounded-full">
                              <Lock className="w-2.5 h-2.5" />
                              Seção Sigilosa
                            </span>
                          )}
                          <span className="text-[11px] text-slate-400">
                            ({allInSection.length} {allInSection.length === 1 ? 'campo' : 'campos'})
                          </span>
                        </div>
                        {section.description && (
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {section.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => openAddField(section.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-teal-800 dark:text-teal-300 bg-white dark:bg-slate-900 hover:bg-teal-50 dark:hover:bg-teal-950/60 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                        <span className="hidden sm:inline">Campo</span>
                      </button>

                      {!section.isSystemSection && (
                        confirmDeleteSectionId === section.id ? (
                          <div className="flex items-center gap-1 bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 rounded-lg px-2 py-1 text-[10px]">
                            <span className="font-semibold text-rose-800 dark:text-rose-200">Excluir?</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteSection(section.id)}
                              className="font-bold text-rose-700 hover:underline px-1"
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSectionId(null)}
                              className="text-slate-500 hover:text-slate-700 px-1"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteSectionId(section.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                            title="Remover seção personalizada"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Fields List */}
                  {visibleFields.length === 0 ? (
                    <div className="px-4 py-6 text-center text-xs text-slate-400 dark:text-slate-500">
                      Nenhum campo nesta seção ainda.{' '}
                      <button
                        type="button"
                        onClick={() => openAddField(section.id)}
                        className="font-semibold text-teal-700 dark:text-teal-400 hover:underline"
                      >
                        Adicionar primeiro campo
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {visibleFields.map((field, idx) => {
                        const isNormative = Boolean(field.isNormativeRequired);
                        const isConfidential = field.privacy === 'sigiloso';
                        const isFirst = idx === 0;
                        const isLast = idx === visibleFields.length - 1;

                        return (
                          <div
                            key={field.id}
                            className={`px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                              isConfidential
                                ? 'bg-amber-50/35 dark:bg-amber-950/20 hover:bg-amber-50/60 dark:hover:bg-amber-950/30'
                                : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            {/* Field Info */}
                            <div className="flex items-start gap-2.5 min-w-0">
                              {/* Reorder Controls */}
                              {privacyFilter === 'all' && (
                                <div className="flex flex-col shrink-0 -my-1">
                                  <button
                                    type="button"
                                    disabled={isFirst}
                                    onClick={() => handleMoveField(section.id, field.id, 'up')}
                                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25 disabled:cursor-not-allowed"
                                    title="Mover para cima"
                                  >
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isLast}
                                    onClick={() => handleMoveField(section.id, field.id, 'down')}
                                    className="p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-25 disabled:cursor-not-allowed"
                                    title="Mover para baixo"
                                  >
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}

                              <div className="min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                                    {field.label}
                                  </span>

                                  <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                    {FIELD_TYPE_LABELS[field.type]}
                                  </span>

                                  {isNormative ? (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-800 dark:bg-slate-700 text-white border border-slate-700 dark:border-slate-600">
                                      <Shield className="w-2.5 h-2.5 text-teal-300" />
                                      Obrigatório (Normativo)
                                    </span>
                                  ) : field.required ? (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800">
                                      Obrigatório
                                    </span>
                                  ) : null}

                                  {!field.isSystemField && (
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                                      Personalizado
                                    </span>
                                  )}
                                </div>

                                {field.placeholder && (
                                  <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                                    Ajuda: {field.placeholder}
                                  </p>
                                )}
                                {field.type === 'select' && field.options && field.options.length > 0 && (
                                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                    Opções: {field.options.join(', ')}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Privacy Badge/Toggle & Actions */}
                            <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                              {isNormative ? (
                                <span
                                  title="Campo normativo obrigatório: visibilidade fixa para conformidade com os Conselhos de Saúde."
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800"
                                >
                                  <Eye className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                  <span>Compartilhável</span>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleFieldPrivacy(field.id)}
                                  title={
                                    isConfidential
                                      ? 'Clique para tornar compartilhável em PDFs e com o paciente'
                                      : 'Clique para tornar sigiloso (exclusivo do profissional)'
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                                    isConfidential
                                      ? 'bg-amber-50 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border-amber-400 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                                      : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                                  }`}
                                >
                                  {isConfidential ? (
                                    <>
                                      <Lock className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                                      <span>Sigiloso / Exclusivo</span>
                                    </>
                                  ) : (
                                    <>
                                      <Globe className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                      <span>Compartilhável</span>
                                    </>
                                  )}
                                </button>
                              )}

                              {!isNormative && (
                                <div className="flex items-center gap-0.5 border-l border-slate-200 dark:border-slate-700 pl-2">
                                  <button
                                    type="button"
                                    onClick={() => openEditField(field)}
                                    className="p-1.5 text-slate-400 hover:text-teal-700 dark:hover:text-teal-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                                    title="Editar campo"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteField(field.id)}
                                    className="p-1.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                                    title="Remover campo"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/80 border-t border-slate-200 dark:border-slate-800 shrink-0 space-y-3">
          {confirmResetOpen && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-2 text-amber-950 dark:text-amber-200">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Restaurar padrão nativo?</strong> Isso removerá suas seções e campos personalizados e reverterá os níveis de privacidade ao padrão original.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(false)}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-amber-100 dark:hover:bg-amber-900/50 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isResetting}
                  onClick={handleConfirmReset}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg disabled:opacity-60"
                >
                  {isResetting ? 'Restaurando...' : 'Sim, Restaurar'}
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              disabled={isResetting || isSaving}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:text-rose-700 dark:hover:text-rose-300 border border-slate-300 dark:border-slate-700 rounded-xl transition-colors self-start"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restaurar Padrão</span>
            </button>

            <div className="flex items-center gap-2.5 self-end sm:self-auto">
              {hasUnsavedChanges && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  <Info className="w-3.5 h-3.5" />
                  Alterações não salvas
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
              >
                Fechar
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSaveAll}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold text-white bg-teal-700 hover:bg-teal-800 rounded-xl shadow-xs transition-colors disabled:opacity-60"
              >
                <Save className="w-4 h-4" />
                <span>{isSaving ? 'Salvando...' : 'Salvar Configuração'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
