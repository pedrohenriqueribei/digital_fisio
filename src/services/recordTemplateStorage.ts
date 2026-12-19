import {
  ProfessionalRecordTemplate,
  MedicalRecordFieldConfig,
  PsychologicalRecord,
  createDefaultRecordTemplate,
  buildRecordTemplateDocId,
  DEFAULT_RECORD_SECTIONS,
  DEFAULT_RECORD_FIELDS,
  NATIVE_FIELD_IDS,
} from '../types/psychologicalRecord';
import { UserRole, isProfessionalRole } from '../types';
import { apiRequest } from './apiClient';
import {
  db,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
  stripUndefinedDeep,
} from './firebase';
import { doc, onSnapshot, setDoc, deleteDoc, Unsubscribe } from 'firebase/firestore';

type TemplateListener = (template: ProfessionalRecordTemplate) => void;

class RecordTemplateStorageService {
  private templateCache: Map<string, ProfessionalRecordTemplate> = new Map();
  private listeners: Map<string, Set<TemplateListener>> = new Map();
  private unsub: Unsubscribe | null = null;
  private activeKey: string | null = null;

  private getKey(professionalId: string, tenantId: string): string {
    return buildRecordTemplateDocId(professionalId, tenantId);
  }

  private normalizeTemplate(
    raw: Partial<ProfessionalRecordTemplate> | null | undefined,
    professionalId: string,
    tenantId: string
  ): ProfessionalRecordTemplate {
    if (!raw || !Array.isArray(raw.fields) || raw.fields.length === 0) {
      return createDefaultRecordTemplate(professionalId, tenantId);
    }

    const baseSections = Array.isArray(raw.sections) && raw.sections.length > 0
      ? raw.sections
      : DEFAULT_RECORD_SECTIONS.map(s => ({ ...s }));

    // Ensure every system section still exists
    const sectionMap = new Map(baseSections.map(s => [s.id, s]));
    for (const sysSec of DEFAULT_RECORD_SECTIONS) {
      if (!sectionMap.has(sysSec.id)) {
        sectionMap.set(sysSec.id, { ...sysSec });
      }
    }

    // Ensure every normative required field is never missing or deletable
    const incomingFields = raw.fields.map((f, idx) => ({
      ...f,
      order: typeof f.order === 'number' ? f.order : idx + 1,
      privacy: f.privacy === 'sigiloso' ? 'sigiloso' as const : 'compartilhavel' as const,
    }));

    const fieldMap = new Map(incomingFields.map(f => [f.id, f]));
    for (const defField of DEFAULT_RECORD_FIELDS) {
      if (defField.isNormativeRequired) {
        const existing = fieldMap.get(defField.id);
        if (!existing) {
          fieldMap.set(defField.id, { ...defField });
        } else {
          fieldMap.set(defField.id, {
            ...existing,
            isSystemField: true,
            isNormativeRequired: true,
            required: true,
          });
        }
      }
    }

    return {
      id: this.getKey(professionalId, tenantId),
      professionalId,
      tenantId,
      updatedAt: raw.updatedAt || new Date().toISOString(),
      sections: Array.from(sectionMap.values()).sort((a, b) => a.order - b.order),
      fields: Array.from(fieldMap.values()).sort((a, b) => a.order - b.order),
    };
  }

  public startAuthSync(uid: string, role: UserRole, tenantId?: string, isAdmin = false): void {
    const resolvedTenant = tenantId || uid;
    const key = this.getKey(uid, resolvedTenant);

    if (!isProfessionalRole(role) && !isAdmin) {
      this.stopAuthSync();
      return;
    }

    if (!isFirebaseConfigured || !db) {
      this.activeKey = key;
      apiRequest<{ template: ProfessionalRecordTemplate | null }>(
        `/api/record-template?tenantId=${encodeURIComponent(resolvedTenant)}`
      )
        .then(res => {
          const normalized = this.normalizeTemplate(res?.template, uid, resolvedTenant);
          this.templateCache.set(key, normalized);
          this.notifyListeners(key, normalized);
        })
        .catch(err => {
          console.error('Erro ao carregar configuração de prontuário:', err);
          if (!this.templateCache.has(key)) {
            const fallback = createDefaultRecordTemplate(uid, resolvedTenant);
            this.templateCache.set(key, fallback);
            this.notifyListeners(key, fallback);
          }
        });
      return;
    }

    if (this.activeKey === key && this.unsub) return;
    this.stopAuthSync();
    this.activeKey = key;

    const docRef = doc(db, 'professionalRecordTemplates', key);
    this.unsub = onSnapshot(
      docRef,
      snapshot => {
        const raw = snapshot.exists() ? (snapshot.data() as ProfessionalRecordTemplate) : null;
        const normalized = this.normalizeTemplate(raw, uid, resolvedTenant);
        this.templateCache.set(key, normalized);
        this.notifyListeners(key, normalized);
      },
      error => {
        handleFirestoreError(error, OperationType.GET, `professionalRecordTemplates/${key}`);
      }
    );
  }

  public stopAuthSync(): void {
    if (this.unsub) {
      try {
        this.unsub();
      } catch {
        // ignore
      }
      this.unsub = null;
    }
    this.activeKey = null;
    this.templateCache.clear();
  }

  private notifyListeners(key: string, template: ProfessionalRecordTemplate): void {
    const set = this.listeners.get(key);
    if (!set) return;
    set.forEach(listener => {
      try {
        listener(template);
      } catch {
        // isolate subscriber errors
      }
    });
  }

  public getTemplate(professionalId: string, tenantId?: string): ProfessionalRecordTemplate {
    const resolvedTenant = tenantId || professionalId;
    const key = this.getKey(professionalId, resolvedTenant);
    const cached = this.templateCache.get(key);
    if (cached) return cached;
    return createDefaultRecordTemplate(professionalId, resolvedTenant);
  }

  public subscribe(
    professionalId: string,
    tenantId: string | undefined,
    listener: TemplateListener
  ): () => void {
    const resolvedTenant = tenantId || professionalId;
    const key = this.getKey(professionalId, resolvedTenant);
    let set = this.listeners.get(key);
    if (!set) {
      set = new Set();
      this.listeners.set(key, set);
    }
    set.add(listener);
    listener(this.getTemplate(professionalId, resolvedTenant));

    return () => {
      const currentSet = this.listeners.get(key);
      if (currentSet) {
        currentSet.delete(listener);
        if (currentSet.size === 0) {
          this.listeners.delete(key);
        }
      }
    };
  }

  public async saveTemplate(template: ProfessionalRecordTemplate): Promise<ProfessionalRecordTemplate> {
    const resolvedTenant = template.tenantId || template.professionalId;
    const key = this.getKey(template.professionalId, resolvedTenant);
    const normalized = this.normalizeTemplate(
      { ...template, updatedAt: new Date().toISOString() },
      template.professionalId,
      resolvedTenant
    );

    this.templateCache.set(key, normalized);
    this.notifyListeners(key, normalized);

    if (!isFirebaseConfigured || !db) {
      await apiRequest<{ template: ProfessionalRecordTemplate }>('/api/record-template', {
        method: 'POST',
        body: JSON.stringify(stripUndefinedDeep(normalized)),
      });
      return normalized;
    }

    const path = `professionalRecordTemplates/${key}`;
    try {
      await setDoc(doc(db, 'professionalRecordTemplates', key), stripUndefinedDeep(normalized));
      return normalized;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  public async resetToDefault(
    professionalId: string,
    tenantId?: string
  ): Promise<ProfessionalRecordTemplate> {
    const resolvedTenant = tenantId || professionalId;
    const key = this.getKey(professionalId, resolvedTenant);
    const defaults = createDefaultRecordTemplate(professionalId, resolvedTenant);

    this.templateCache.set(key, defaults);
    this.notifyListeners(key, defaults);

    if (!isFirebaseConfigured || !db) {
      await apiRequest<{ ok: boolean }>(
        `/api/record-template?tenantId=${encodeURIComponent(resolvedTenant)}`,
        { method: 'DELETE' }
      );
      return defaults;
    }

    const path = `professionalRecordTemplates/${key}`;
    try {
      await deleteDoc(doc(db, 'professionalRecordTemplates', key));
      return defaults;
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  /**
   * Regra de Segurança na Exportação (PDF / Compartilhamento):
   * Filtra explicitamente apenas campos com privacy === 'compartilhavel'
   * antes de montar qualquer documento ou visualização externa.
   */
  public getExportableFields(template: ProfessionalRecordTemplate): MedicalRecordFieldConfig[] {
    return template.fields.filter(field => field.privacy === 'compartilhavel');
  }

  public getConfidentialFields(template: ProfessionalRecordTemplate): MedicalRecordFieldConfig[] {
    return template.fields.filter(field => field.privacy === 'sigiloso');
  }

  public getExportableCustomFieldEntries(
    record: PsychologicalRecord,
    template: ProfessionalRecordTemplate
  ): Array<{ sectionId: string; sectionTitle: string; field: MedicalRecordFieldConfig; value: string | number | boolean }> {
    const exportableFields = this.getExportableFields(template).filter(
      f => !NATIVE_FIELD_IDS.has(f.id)
    );
    const sectionMap = new Map(template.sections.map(s => [s.id, s.title]));
    const customValues = record.customFields || {};

    return exportableFields
      .filter(field => {
        const val = customValues[field.id];
        if (val === undefined || val === null) return false;
        if (typeof val === 'string') return val.trim().length > 0;
        return true;
      })
      .sort((a, b) => a.order - b.order)
      .map(field => ({
        sectionId: field.sectionId,
        sectionTitle: sectionMap.get(field.sectionId) || field.sectionId,
        field,
        value: customValues[field.id],
      }));
  }

  public isFieldVisibleInExport(template: ProfessionalRecordTemplate, fieldId: string): boolean {
    const exportableIds = new Set(this.getExportableFields(template).map(f => f.id));
    const existsInTemplate = template.fields.some(f => f.id === fieldId);
    if (!existsInTemplate) return true;
    return exportableIds.has(fieldId);
  }
}

export const recordTemplateStorage = new RecordTemplateStorageService();
