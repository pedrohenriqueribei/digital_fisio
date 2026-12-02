import {
  PsychologicalRecord,
  EvolutionSession,
  SessionVersionHistory,
  AuditLogEntry,
  RecordStatus,
  GeneralAttachment,
  ClinicalMilestone,
} from '../types/psychologicalRecord';
import { UserRole, isProfessionalRole } from '../types';
import { recordSecurity } from './recordSecurity';
import { getLocalDateYYYYMMDD } from '../utils/dateUtils';
import {
  db,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
  stripUndefinedDeep,
} from './firebase';
import { doc, setDoc, collection, onSnapshot, query, where, Unsubscribe } from 'firebase/firestore';

const STORAGE_KEY = 'digitalfisio_clinical_records_v1';
const LEGACY_STORAGE_KEY = 'psiconnect_psychological_records_v1';

class PsychologicalRecordStorageService {
  private recordsCache: PsychologicalRecord[] = [];
  private listeners: Set<(records: PsychologicalRecord[]) => void> = new Set();
  private unsub: Unsubscribe | null = null;
  private activeUid: string | null = null;

  constructor() {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      if (!isFirebaseConfigured) {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            this.recordsCache = parsed;
          }
        }
      }
    } catch {
      // ignore
    }
  }

  private persistLocally(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.recordsCache));
    } catch {
      // ignore
    }
  }

  public startAuthSync(uid: string, role: UserRole, isAdmin = false): void {
    if (!isFirebaseConfigured || !db) {
      this.activeUid = uid;
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        this.recordsCache = raw ? (JSON.parse(raw) as PsychologicalRecord[]) : [];
      } catch {
        this.recordsCache = [];
      }
      this.notifyListeners();
      return;
    }

    if (this.activeUid === uid && this.unsub) return;
    this.stopAuthSync();
    this.activeUid = uid;

    if (!isProfessionalRole(role) && !isAdmin) {
      return;
    }

    const q = isAdmin
      ? collection(db, 'psychologicalRecords')
      : query(collection(db, 'psychologicalRecords'), where('professionalId', '==', uid));

    this.unsub = onSnapshot(
      q,
      snapshot => {
        const docs: PsychologicalRecord[] = [];
        snapshot.forEach(d => docs.push(d.data() as PsychologicalRecord));
        this.recordsCache = docs;
        this.notifyListeners();
      },
      error => {
        handleFirestoreError(error, OperationType.LIST, 'psychologicalRecords');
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
    this.activeUid = null;
    if (isFirebaseConfigured) {
      this.recordsCache = [];
    }
    this.notifyListeners();
  }

  private notifyListeners(): void {
    this.listeners.forEach(listener => {
      try {
        listener([...this.recordsCache]);
      } catch {
        // ignore isolated subscriber errors
      }
    });
  }

  subscribe(listener: (records: PsychologicalRecord[]) => void): () => void {
    this.listeners.add(listener);
    if (this.recordsCache.length > 0) {
      listener([...this.recordsCache]);
    }
    return () => {
      this.listeners.delete(listener);
    };
  }

  private getRecords(): PsychologicalRecord[] {
    return this.recordsCache;
  }

  async syncRecordToFirestore(record: PsychologicalRecord): Promise<void> {
    if (!isFirebaseConfigured || !db) {
      this.persistLocally();
      return;
    }
    const path = `psychologicalRecords/${record.id}`;
    try {
      await setDoc(doc(db, 'psychologicalRecords', record.id), stripUndefinedDeep(record));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  getAllRecords(): PsychologicalRecord[] {
    return this.getRecords();
  }

  getRecordsByProfessional(professionalId: string): PsychologicalRecord[] {
    return this.getRecords().filter(r => r.professionalId === professionalId);
  }

  getRecordById(recordId: string): PsychologicalRecord | undefined {
    return this.getRecords().find(r => r.id === recordId);
  }

  getRecordByPatientAndProfessional(patientId: string, professionalId: string): PsychologicalRecord | undefined {
    return this.getRecords().find(
      r => r.patientId === patientId && r.professionalId === professionalId
    );
  }

  createRecord(
    recordData: Omit<PsychologicalRecord, 'id' | 'createdAt' | 'updatedAt' | 'auditLogs' | 'retentionUntil'>,
    actor: { id: string; name: string; role: string }
  ): { success: boolean; record?: PsychologicalRecord; error?: string } {
    const records = this.getRecords();
    const existing = records.find(
      r => r.patientId === recordData.patientId && r.professionalId === recordData.professionalId
    );

    if (existing) {
      return {
        success: false,
        error: 'Este paciente já possui um prontuário cadastrado com você. Abra o prontuário existente.',
        record: existing,
      };
    }

    const now = new Date().toISOString();
    const isMinor = recordSecurity.isMinor(recordData.identification.birthDate);

    const initialAudit = recordSecurity.createAuditEntry(
      'criacao_prontuario',
      actor,
      `Abertura de prontuário clínico para ${recordData.identification.fullName}. Conforme COFFITO nº 414/2012 e LGPD.`
    );

    const newRecord: PsychologicalRecord = {
      ...recordData,
      id: `pront_${recordData.patientId}_${recordData.professionalId}_${Date.now().toString(36)}`,
      createdAt: now,
      updatedAt: now,
      isMinor,
      auditLogs: [initialAudit],
      isEncrypted: true,
      encryptionAlgorithm: 'AES-256-GCM',
      retentionUntil: recordSecurity.calculateRetentionDate(getLocalDateYYYYMMDD()),
    };

    this.recordsCache = [newRecord, ...this.recordsCache.filter(r => r.id !== newRecord.id)];
    this.notifyListeners();

    this.syncRecordToFirestore(newRecord).catch(() => {});

    return { success: true, record: newRecord };
  }

  updateRecordData(
    recordId: string,
    updates: Partial<Omit<PsychologicalRecord, 'id' | 'patientId' | 'professionalId' | 'sessions' | 'auditLogs'>>,
    actor: { id: string; name: string; role: string }
  ): PsychologicalRecord | undefined {
    const records = this.getRecords();
    const index = records.findIndex(r => r.id === recordId);
    if (index === -1) return undefined;

    const current = records[index];
    const now = new Date().toISOString();

    const auditEntry = recordSecurity.createAuditEntry(
      'edicao_dados',
      actor,
      'Atualização de dados cadastrais/clínicos do prontuário.'
    );

    const updated: PsychologicalRecord = {
      ...current,
      ...updates,
      updatedAt: now,
      auditLogs: [auditEntry, ...current.auditLogs],
    };

    this.recordsCache = this.recordsCache.map(r => (r.id === updated.id ? updated : r));
    this.notifyListeners();

    this.syncRecordToFirestore(updated).catch(() => {});

    return updated;
  }

  addSessionEvolution(
    recordId: string,
    sessionInput: Omit<EvolutionSession, 'id' | 'sessionNumber' | 'createdAt' | 'updatedAt' | 'versions'>,
    actor: { id: string; name: string; role: string }
  ): { success: boolean; session?: EvolutionSession; record?: PsychologicalRecord; error?: string } {
    const records = this.getRecords();
    const index = records.findIndex(r => r.id === recordId);
    if (index === -1) return { success: false, error: 'Prontuário não encontrado.' };

    const record = records[index];
    const sessionCount = record.sessions.length;
    const sessionNumber = sessionCount + 1;
    const now = new Date().toISOString();

    const newSession: EvolutionSession = {
      ...sessionInput,
      id: `sess_${record.patientId}_${sessionNumber}_${Date.now().toString(36)}`,
      sessionNumber,
      createdAt: now,
      updatedAt: now,
      versions: [],
    };

    const auditEntry = recordSecurity.createAuditEntry(
      'registro_sessao',
      actor,
      `Registro da Sessão de Evolução nº ${sessionNumber} realizada em ${newSession.date}.`
    );

    const updatedRecord: PsychologicalRecord = {
      ...record,
      sessions: [newSession, ...record.sessions],
      updatedAt: now,
      retentionUntil: recordSecurity.calculateRetentionDate(newSession.date),
      auditLogs: [auditEntry, ...record.auditLogs],
    };

    this.recordsCache = this.recordsCache.map(r => (r.id === updatedRecord.id ? updatedRecord : r));
    this.notifyListeners();

    this.syncRecordToFirestore(updatedRecord).catch(() => {});

    return { success: true, session: newSession, record: updatedRecord };
  }

  updateSessionEvolution(
    recordId: string,
    sessionId: string,
    updatedData: Partial<EvolutionSession>,
    changesSummary: string,
    actor: { id: string; name: string; role: string }
  ): { success: boolean; session?: EvolutionSession; record?: PsychologicalRecord; error?: string } {
    const records = this.getRecords();
    const index = records.findIndex(r => r.id === recordId);
    if (index === -1) return { success: false, error: 'Prontuário não encontrado.' };

    const record = records[index];
    const sessionIndex = record.sessions.findIndex(s => s.id === sessionId);
    if (sessionIndex === -1) return { success: false, error: 'Sessão não encontrada no prontuário.' };

    const oldSession = record.sessions[sessionIndex];
    const now = new Date().toISOString();

    const versionSnapshot: SessionVersionHistory = {
      versionNumber: oldSession.versions.length + 1,
      editedAt: now,
      editedBy: `${actor.name} (${actor.role})`,
      authorId: actor.id,
      changesSummary: changesSummary || 'Edição de anotações da evolução clínica.',
      previousContent: {
        summaryContent: oldSession.summaryContent,
        interventions: oldSession.interventions,
        evolutionScore: oldSession.evolutionScore,
        evolutionTrend: oldSession.evolutionTrend,
        evolutionNotes: oldSession.evolutionNotes,
        emotionalState: oldSession.emotionalState,
        nextSessionTasks: oldSession.nextSessionTasks,
      },
    };

    const newSession: EvolutionSession = {
      ...oldSession,
      ...updatedData,
      updatedAt: now,
      versions: [versionSnapshot, ...oldSession.versions],
    };

    const auditEntry = recordSecurity.createAuditEntry(
      'edicao_sessao',
      actor,
      `Edição da Sessão nº ${oldSession.sessionNumber} gerando Versão nº ${versionSnapshot.versionNumber}. Justificativa: ${changesSummary}`
    );

    const updatedSessions = [...record.sessions];
    updatedSessions[sessionIndex] = newSession;

    const updatedRecord: PsychologicalRecord = {
      ...record,
      sessions: updatedSessions,
      updatedAt: now,
      auditLogs: [auditEntry, ...record.auditLogs],
    };

    this.recordsCache = this.recordsCache.map(r => (r.id === updatedRecord.id ? updatedRecord : r));
    this.notifyListeners();

    this.syncRecordToFirestore(updatedRecord).catch(() => {});

    return { success: true, session: newSession, record: updatedRecord };
  }

  updateRecordStatus(
    recordId: string,
    status: RecordStatus,
    closureReason: string | undefined,
    actor: { id: string; name: string; role: string }
  ): PsychologicalRecord | undefined {
    const records = this.getRecords();
    const index = records.findIndex(r => r.id === recordId);
    if (index === -1) return undefined;

    const current = records[index];
    const now = new Date().toISOString();
    const closureDate = status !== 'active' && status !== 'paused' ? getLocalDateYYYYMMDD() : undefined;

    const auditEntry = recordSecurity.createAuditEntry(
      'alteracao_status',
      actor,
      `Alteração de status do prontuário para "${status}". Motivo: ${closureReason || 'Não informado'}`
    );

    const updated: PsychologicalRecord = {
      ...current,
      status,
      closureDate,
      closureReason,
      updatedAt: now,
      retentionUntil: closureDate
        ? recordSecurity.calculateRetentionDate(closureDate)
        : current.retentionUntil,
      auditLogs: [auditEntry, ...current.auditLogs],
    };

    this.recordsCache = this.recordsCache.map(r => (r.id === updated.id ? updated : r));
    this.notifyListeners();

    this.syncRecordToFirestore(updated).catch(() => {});

    return updated;
  }

  addAttachment(
    recordId: string,
    attachment: Omit<GeneralAttachment, 'id' | 'uploadedAt'>,
    actor: { id: string; name: string; role: string }
  ): PsychologicalRecord | undefined {
    const records = this.getRecords();
    const index = records.findIndex(r => r.id === recordId);
    if (index === -1) return undefined;

    const current = records[index];
    const now = new Date().toISOString();

    const newAtt: GeneralAttachment = {
      ...attachment,
      id: 'att_' + Date.now().toString(36),
      uploadedAt: now,
    };

    const auditEntry = recordSecurity.createAuditEntry(
      'edicao_dados',
      actor,
      `Anexo de documento inserido no prontuário: "${attachment.name}".`
    );

    const updated: PsychologicalRecord = {
      ...current,
      attachments: [newAtt, ...current.attachments],
      updatedAt: now,
      auditLogs: [auditEntry, ...current.auditLogs],
    };

    this.recordsCache = this.recordsCache.map(r => (r.id === updated.id ? updated : r));
    this.notifyListeners();

    this.syncRecordToFirestore(updated).catch(() => {});

    return updated;
  }

  addMilestoneToRecord(
    recordId: string,
    milestone: ClinicalMilestone,
    actor: { id: string; name: string; role: string }
  ): PsychologicalRecord | undefined {
    const records = this.getRecords();
    const index = records.findIndex(r => r.id === recordId);
    if (index === -1) return undefined;

    const current = records[index];
    const now = new Date().toISOString();
    const existingMilestones = current.milestones || [];
    const updatedMilestones = [...existingMilestones, milestone];

    const auditEntry = recordSecurity.createAuditEntry(
      'edicao_dados',
      actor,
      `Registro de marco clínico na Jornada do Paciente: "${milestone.title}".`
    );

    const updated: PsychologicalRecord = {
      ...current,
      milestones: updatedMilestones,
      updatedAt: now,
      auditLogs: [auditEntry, ...current.auditLogs],
    };

    this.recordsCache = this.recordsCache.map(r => (r.id === updated.id ? updated : r));
    this.notifyListeners();

    this.syncRecordToFirestore(updated).catch(() => {});

    return updated;
  }

  logAuditAction(
    recordId: string,
    action: AuditLogEntry['action'],
    actor: { id: string; name: string; role: string },
    details: string
  ): void {
    const records = this.getRecords();
    const index = records.findIndex(r => r.id === recordId);
    if (index === -1) return;

    const current = records[index];
    const auditEntry = recordSecurity.createAuditEntry(action, actor, details);

    const updated = {
      ...current,
      auditLogs: [auditEntry, ...current.auditLogs],
    };

    this.recordsCache = this.recordsCache.map(r => (r.id === updated.id ? updated : r));
    this.notifyListeners();

    this.syncRecordToFirestore(updated).catch(() => {});
  }
}

export const psychologicalRecordStorage = new PsychologicalRecordStorageService();
