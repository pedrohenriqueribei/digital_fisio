export type RecordStatus = 'active' | 'paused' | 'discharged' | 'abandoned' | 'referred';

export const RECORD_STATUS_LABELS: Record<RecordStatus, { label: string; color: string; bg: string; border: string }> = {
  active: { label: 'Ativo em Atendimento', color: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200' },
  paused: { label: 'Em Pausa Temporária', color: 'text-amber-800', bg: 'bg-amber-50', border: 'border-amber-200' },
  discharged: { label: 'Alta Clínica Concluída', color: 'text-teal-800', bg: 'bg-teal-50', border: 'border-teal-200' },
  abandoned: { label: 'Abandono de Tratamento', color: 'text-rose-800', bg: 'bg-rose-50', border: 'border-rose-200' },
  referred: { label: 'Encaminhado a Outro Especialista', color: 'text-emerald-800', bg: 'bg-emerald-50', border: 'border-emerald-200' },
};

export type SuicideRiskLevel = 'none' | 'passive' | 'active' | 'imminent';
export type SelfHarmRiskLevel = 'none' | 'historical' | 'recent' | 'active';
export type ViolenceRiskLevel = 'none' | 'domestic' | 'third_party' | 'other';

export interface IdentifiedRisks {
  suicideRisk: SuicideRiskLevel;
  selfHarmRisk: SelfHarmRiskLevel;
  violenceRisk: ViolenceRiskLevel;
  hasActiveRisk: boolean;
  riskObservations?: string;
  safetyPlanActive?: boolean;
}

export type EvolutionTrend = 'melhora' | 'estavel' | 'piora';

export interface EvolutionScaleInfo {
  score: number; // 1 to 5
  trend: EvolutionTrend;
  label: string;
  description: string;
}

export const EVOLUTION_SCALE_MAP: Record<number, EvolutionScaleInfo> = {
  1: { score: 1, trend: 'piora', label: '1 - Piora Significativa', description: 'Agravamento acentuado de dor, limitação funcional intensa ou restrição aguda de movimento.' },
  2: { score: 2, trend: 'piora', label: '2 - Leve Piora', description: 'Oscilação negativa de desconforto, sobrecarga pontual ou reativação de queixas.' },
  3: { score: 3, trend: 'estavel', label: '3 - Estável / Sem Alterações', description: 'Manutenção do quadro funcional, sem recaídas nem ganhos substanciais de amplitude ou força.' },
  4: { score: 4, trend: 'melhora', label: '4 - Melhora Progressiva', description: 'Redução evidente de dor, ganho de mobilidade e boa adesão aos exercícios/condutas.' },
  5: { score: 5, trend: 'melhora', label: '5 - Melhora Expressiva / Excelente', description: 'Alta autonomia funcional, recuperação biomecânica avançada, aproximação da alta clínica.' },
};

export interface SessionAttachment {
  id: string;
  name: string;
  category: 'test' | 'medical_report' | 'homework' | 'tcle' | 'other';
  url: string;
  size: string;
  uploadedAt: string;
}

export interface SessionVersionHistory {
  versionNumber: number;
  editedAt: string;
  editedBy: string;
  authorId: string;
  changesSummary: string;
  previousContent: {
    summaryContent: string;
    interventions: string;
    evolutionScore: number;
    evolutionTrend: EvolutionTrend;
    evolutionNotes: string;
    emotionalState: string;
    nextSessionTasks?: string;
  };
}

export interface EvolutionSession {
  id: string;
  sessionNumber: number; // 1, 2, 3...
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  modality: 'online' | 'presencial';
  emotionalState: string; // Estado funcional / percepção de dor (ex: Dor moderada EVA 5, Boa amplitude, Fadiga)
  summaryContent: string; // Resumo do conteúdo da sessão (dado sensível criptografado)
  interventions: string; // Intervenções, cinesioterapia, ajustes e condutas realizadas (dado sensível criptografado)
  evolutionTrend: EvolutionTrend;
  evolutionScore: number; // 1 a 5
  evolutionNotes: string; // Observações da evolução
  risks: IdentifiedRisks; // Sinais de alerta / bandeiras vermelhas clínicas
  nextSessionTasks?: string; // Exercícios domiciliares / orientações para a próxima sessão
  nextSessionAppointmentId?: string; // Vinculado a agendamento
  nextSessionDate?: string; // Data e horário previsto
  attachments?: SessionAttachment[];
  createdAt: string;
  updatedAt: string;
  versions: SessionVersionHistory[]; // Histórico imutável de alterações
  milestoneAchieved?: string; // Marco clínico alcançado nesta sessão
  milestoneCategory?: 'alliance' | 'insight' | 'symptom_reduction' | 'behavioral' | 'autonomy' | 'discharge';
}

export interface ClinicalMilestone {
  id: string;
  title: string;
  description: string;
  sessionNumber?: number;
  date: string;
  category: 'alliance' | 'insight' | 'symptom_reduction' | 'behavioral' | 'autonomy' | 'discharge';
  achieved: boolean;
  notes?: string;
}

export interface RecordIdentification {
  fullName: string;
  socialName?: string;
  birthDate: string; // YYYY-MM-DD
  gender: string; // Feminino, Masculino, Não-binário, Outro
  cpf: string;
  phone: string;
  email: string;
  street: string;
  number: string;
  complement?: string;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  profession: string;
  education: string;
  maritalStatus: string;
}

export interface LegalGuardian {
  name: string;
  relationship: string; // Mãe, Pai, Tutor Legal, etc.
  cpf: string;
  contact: string;
}

export interface EmergencyContact {
  name: string;
  relationship: string;
  phonePrimary: string;
  phoneSecondary?: string;
}

export interface ResponsibleProfessional {
  id: string;
  name: string;
  type: import('./index').ProfessionalType;
  role?: string;
  registration: string; // CREFITO, CREF, CRN, CRFa, ABQ, etc.
  email?: string;
}

export interface InitialDemand {
  chiefComplaint: string; // Queixa principal
  reasonForCare: string; // Motivo da busca / região acometida
  treatmentStartDate: string; // Data de início
  referral?: string; // Encaminhamento (ortopedista, médico do esporte, etc.)
}

export interface PatientClinicalHistory {
  familyHistory: string; // Histórico familiar e comorbidades
  socialHistory: string; // Rotina de trabalho, esporte, ergonomia
  previousMentalHealth: string; // Cirurgias prévias, lesões anteriores e diagnósticos
  medications: string; // Medicações em uso atual e suplementação
  psychiatricFollowUp: boolean; // Faz acompanhamento médico / ortopédico paralelo?
  psychiatristName?: string;
  hospitalizationHistory: string; // Histórico de internações ou cirurgias
}

export interface InitialAssessment {
  diagnosticHypothesis: string; // Diagnóstico cinesiológico funcional / CID-11 / Avaliação física
  theoreticalApproach: string; // Cinesioterapia, Quiropraxia, Osteopatia, Pilates, Nutrição, etc.
}

export interface TherapeuticPlan {
  goals: string[]; // Objetivos funcionais do tratamento
  sessionFrequency: 'weekly' | 'biweekly' | 'twice_weekly' | 'monthly';
  strategiesAndTechniques: string[];
  reassessmentMilestone?: string;
}

export interface ConsentsAndLGPD {
  tcleAccepted: boolean;
  tcleAcceptedAt?: string;
  lgpdAuthorized: boolean;
  lgpdAuthorizedAt?: string;
  signatureType: 'digital' | 'electronic' | 'manual';
  signedBy: string;
  consentDocumentUrl?: string;
}

export interface GeneralAttachment {
  id: string;
  name: string;
  category: 'tcle' | 'scale_inventory' | 'psychiatric_report' | 'school_report' | 'legal_document' | 'other';
  fileType: string;
  size: string;
  url?: string;
  uploadedAt: string;
  notes?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action:
    | 'visualizacao'
    | 'criacao_prontuario'
    | 'edicao_dados'
    | 'registro_sessao'
    | 'edicao_sessao'
    | 'exportacao_pdf'
    | 'alteracao_status';
  actorId: string;
  actorName: string;
  actorRole: string;
  ipOrDevice: string;
  details: string;
  legalBasis: string; // 'Resolução COFFITO nº 414/2012 & LGPD Art. 11'
}

export interface PsychologicalRecord {
  id: string;
  patientId: string;
  professionalId: string;
  createdAt: string;
  updatedAt: string;
  status: RecordStatus;
  closureDate?: string;
  closureReason?: string;

  // 1. Identificação
  identification: RecordIdentification;

  // 2. Responsável legal (obrigatório se menor de 18 anos)
  isMinor: boolean;
  legalGuardian?: LegalGuardian;

  // 3. Contato de emergência
  emergencyContact: EmergencyContact;

  // 4. Profissional responsável
  professional: ResponsibleProfessional;

  // 5. Demanda inicial
  initialDemand: InitialDemand;

  // 6. Histórico
  history: PatientClinicalHistory;

  // 7. Avaliação inicial
  initialAssessment: InitialAssessment;

  // 8. Plano terapêutico
  therapeuticPlan: TherapeuticPlan;

  // 9. Consentimentos
  consents: ConsentsAndLGPD;

  // Registros de Sessões (Evoluções)
  sessions: EvolutionSession[];

  // Marcos Clínicos da Jornada do Paciente
  milestones?: ClinicalMilestone[];

  // Anexos gerais do prontuário
  attachments: GeneralAttachment[];

  // Logs de Auditoria
  auditLogs: AuditLogEntry[];

  // Campos dinâmicos personalizados (separados por nível de sigilo)
  customFields?: Record<string, string | number | boolean>; // Apenas campos 'compartilhavel'
  privateNotes?: Record<string, string | number | boolean>; // Apenas campos 'sigiloso' (exclusivo do profissional autor)
  templateUpdatedAt?: string;

  // Conformidade & Criptografia
  isEncrypted: boolean;
  encryptionAlgorithm: string;
  retentionUntil: string; // Guarda legal obrigatória conforme COFFITO nº 414/2012 e CFM/LGPD
}

// =============================================================================
// Configuração Dinâmica do Prontuário por Profissional / Tenant
// =============================================================================

export type FieldPrivacy = 'compartilhavel' | 'sigiloso';
export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'select' | 'checkbox';

export interface MedicalRecordSectionConfig {
  id: string;
  title: string;
  badge?: string;
  description?: string;
  order: number;
  isSystemSection: boolean;
  defaultPrivacy?: FieldPrivacy;
}

export interface MedicalRecordFieldConfig {
  id: string;
  label: string;
  sectionId: string;        // ex: 'identificacao', 'demanda', 'historico', 'avaliacao_plano', 'anotacoes_pessoais'
  type: FieldType;
  placeholder?: string;
  options?: string[];       // usado quando type === 'select'
  required: boolean;
  isSystemField: boolean;   // true = campo nativo obrigatório ou do sistema (impede exclusão quando normativo)
  isNormativeRequired?: boolean; // true = obrigatório normativo (exibe badge e impede exclusão)
  privacy: FieldPrivacy;    // define se entra no PDF/compartilhamento ou se é exclusivo do profissional
  order: number;
}

export interface ProfessionalRecordTemplate {
  id?: string;
  professionalId: string;
  tenantId: string;
  updatedAt: string;
  sections: MedicalRecordSectionConfig[];
  fields: MedicalRecordFieldConfig[];
}

export const DEFAULT_RECORD_SECTIONS: MedicalRecordSectionConfig[] = [
  {
    id: 'identificacao',
    title: 'Identificação Completa do Paciente',
    badge: '1',
    description: 'Dados cadastrais e civis exigidos pelos Conselhos de Saúde.',
    order: 1,
    isSystemSection: true,
    defaultPrivacy: 'compartilhavel',
  },
  {
    id: 'responsavel_legal',
    title: 'Responsável Legal',
    badge: '2',
    description: 'Preenchimento obrigatório para pacientes menores de 18 anos.',
    order: 2,
    isSystemSection: true,
    defaultPrivacy: 'compartilhavel',
  },
  {
    id: 'contato_emergencia',
    title: 'Contato de Emergência',
    badge: '3',
    description: 'Pessoa de confiança para acionamento em urgências clínicas.',
    order: 3,
    isSystemSection: true,
    defaultPrivacy: 'compartilhavel',
  },
  {
    id: 'demanda',
    title: 'Demanda Inicial & Queixa Principal',
    badge: '5',
    description: 'Queixa apresentada e motivo que originou o acompanhamento.',
    order: 4,
    isSystemSection: true,
    defaultPrivacy: 'compartilhavel',
  },
  {
    id: 'historico',
    title: 'Histórico Clínico e Social',
    badge: '6',
    description: 'Antecedentes familiares, rotina, lesões prévias e medicações.',
    order: 5,
    isSystemSection: true,
    defaultPrivacy: 'compartilhavel',
  },
  {
    id: 'avaliacao_plano',
    title: 'Avaliação Inicial & Plano Terapêutico',
    badge: '7 & 8',
    description: 'Impressão clínica, abordagem e objetivos pactuados.',
    order: 6,
    isSystemSection: true,
    defaultPrivacy: 'compartilhavel',
  },
  {
    id: 'consentimentos',
    title: 'Consentimentos (TCLE & LGPD)',
    badge: '9 & 10',
    description: 'Aceites legais obrigatórios para tratamento de dados sensíveis.',
    order: 7,
    isSystemSection: true,
    defaultPrivacy: 'compartilhavel',
  },
];

export const DEFAULT_RECORD_FIELDS: MedicalRecordFieldConfig[] = [
  // 1. Identificação
  {
    id: 'fullName',
    label: 'Nome Completo',
    sectionId: 'identificacao',
    type: 'text',
    placeholder: 'Nome civil completo do paciente',
    required: true,
    isSystemField: true,
    isNormativeRequired: true,
    privacy: 'compartilhavel',
    order: 1,
  },
  {
    id: 'socialName',
    label: 'Nome Social',
    sectionId: 'identificacao',
    type: 'text',
    placeholder: 'Se houver',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 2,
  },
  {
    id: 'birthDate',
    label: 'Data de Nascimento',
    sectionId: 'identificacao',
    type: 'date',
    required: true,
    isSystemField: true,
    isNormativeRequired: true,
    privacy: 'compartilhavel',
    order: 3,
  },
  {
    id: 'gender',
    label: 'Sexo / Gênero',
    sectionId: 'identificacao',
    type: 'select',
    options: ['Feminino', 'Masculino', 'Não-binário', 'Outro'],
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 4,
  },
  {
    id: 'cpf',
    label: 'CPF',
    sectionId: 'identificacao',
    type: 'text',
    placeholder: '000.000.000-00',
    required: true,
    isSystemField: true,
    isNormativeRequired: true,
    privacy: 'compartilhavel',
    order: 5,
  },
  {
    id: 'phone',
    label: 'Telefone Principal',
    sectionId: 'identificacao',
    type: 'text',
    placeholder: '(11) 90000-0000',
    required: true,
    isSystemField: true,
    isNormativeRequired: true,
    privacy: 'compartilhavel',
    order: 6,
  },
  {
    id: 'email',
    label: 'E-mail',
    sectionId: 'identificacao',
    type: 'text',
    placeholder: 'paciente@exemplo.com',
    required: true,
    isSystemField: true,
    isNormativeRequired: true,
    privacy: 'compartilhavel',
    order: 7,
  },
  {
    id: 'maritalStatus',
    label: 'Estado Civil',
    sectionId: 'identificacao',
    type: 'select',
    options: ['Solteiro(a)', 'Casado(a)', 'União Estável', 'Divorciado(a)', 'Viúvo(a)'],
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 8,
  },
  {
    id: 'profession',
    label: 'Profissão / Ocupação',
    sectionId: 'identificacao',
    type: 'text',
    placeholder: 'Ex: Engenheiro, Estudante...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 9,
  },
  {
    id: 'education',
    label: 'Escolaridade',
    sectionId: 'identificacao',
    type: 'select',
    options: [
      'Ensino Fundamental',
      'Ensino Médio Incompleto',
      'Ensino Médio Completo',
      'Superior Incompleto',
      'Superior Completo',
      'Pós-graduação Completa',
    ],
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 10,
  },
  {
    id: 'cityState',
    label: 'Cidade / UF',
    sectionId: 'identificacao',
    type: 'text',
    placeholder: 'São Paulo - SP',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 11,
  },

  // 2. Responsável Legal
  {
    id: 'guardianName',
    label: 'Nome do Responsável Legal',
    sectionId: 'responsavel_legal',
    type: 'text',
    placeholder: 'Nome completo do pai, mãe ou tutor',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 1,
  },
  {
    id: 'guardianRelationship',
    label: 'Parentesco',
    sectionId: 'responsavel_legal',
    type: 'text',
    placeholder: 'Ex: Mãe, Pai, Tutor Legal',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 2,
  },
  {
    id: 'guardianCpf',
    label: 'CPF do Responsável',
    sectionId: 'responsavel_legal',
    type: 'text',
    placeholder: '000.000.000-00',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 3,
  },
  {
    id: 'guardianContact',
    label: 'Contato do Responsável',
    sectionId: 'responsavel_legal',
    type: 'text',
    placeholder: 'Telefone e e-mail de contato do responsável legal',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 4,
  },

  // 3. Contato de Emergência
  {
    id: 'emergencyName',
    label: 'Nome do Contato',
    sectionId: 'contato_emergencia',
    type: 'text',
    placeholder: 'Nome do contato de confiança',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 1,
  },
  {
    id: 'emergencyRelationship',
    label: 'Vínculo / Parentesco',
    sectionId: 'contato_emergencia',
    type: 'text',
    placeholder: 'Ex: Cônjuge, Irmão, Amigo...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 2,
  },
  {
    id: 'emergencyPhonePrimary',
    label: 'Telefone de Emergência',
    sectionId: 'contato_emergencia',
    type: 'text',
    placeholder: '(11) 90000-0000',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 3,
  },

  // 5. Demanda Inicial
  {
    id: 'chiefComplaint',
    label: 'Queixa Principal Apresentada',
    sectionId: 'demanda',
    type: 'textarea',
    placeholder: 'Descreva a queixa que motivou a procura do atendimento...',
    required: true,
    isSystemField: true,
    isNormativeRequired: true,
    privacy: 'compartilhavel',
    order: 1,
  },
  {
    id: 'reasonForCare',
    label: 'Motivo da Busca',
    sectionId: 'demanda',
    type: 'text',
    placeholder: 'Ex: Lombalgia crônica, lesão esportiva, indicação médica...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 2,
  },
  {
    id: 'referral',
    label: 'Encaminhamento (se houver)',
    sectionId: 'demanda',
    type: 'text',
    placeholder: 'Ex: Dr. Marcelo (Ortopedista), Clínica parceira, Busca espontânea...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 3,
  },

  // 6. Histórico Clínico e Social
  {
    id: 'familyHistory',
    label: 'Histórico Familiar',
    sectionId: 'historico',
    type: 'textarea',
    placeholder: 'Dinâmica familiar, antecedentes musculoesqueléticos ou metabólicos...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 1,
  },
  {
    id: 'socialHistory',
    label: 'Histórico Social & Rotina',
    sectionId: 'historico',
    type: 'textarea',
    placeholder: 'Trabalho, prática esportiva, ergonomia e rede de apoio...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 2,
  },
  {
    id: 'previousMentalHealth',
    label: 'Histórico Clínico / Lesões Anteriores',
    sectionId: 'historico',
    type: 'text',
    placeholder: 'Cirurgias, fisioterapias ou tratamentos prévios...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 3,
  },
  {
    id: 'medications',
    label: 'Uso de Medicações',
    sectionId: 'historico',
    type: 'text',
    placeholder: 'Fármacos contínuos e dosagens...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 4,
  },

  // 7 & 8. Avaliação Inicial & Plano Terapêutico
  {
    id: 'diagnosticHypothesis',
    label: 'Hipótese Diagnóstica / Impressão Clínica',
    sectionId: 'avaliacao_plano',
    type: 'text',
    placeholder: 'Ex: M54.5 - Lombalgia mecânica / déficit de mobilidade de quadril',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 1,
  },
  {
    id: 'theoreticalApproach',
    label: 'Abordagem / Especialidade Aplicada',
    sectionId: 'avaliacao_plano',
    type: 'text',
    placeholder: 'Ex: Fisioterapia Ortopédica, Quiropraxia, Osteopatia, Pilates Clínico...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 2,
  },
  {
    id: 'goalsText',
    label: 'Objetivos do Plano Terapêutico (um por linha)',
    sectionId: 'avaliacao_plano',
    type: 'textarea',
    placeholder: 'Descreva os objetivos funcionais pactuados...',
    required: false,
    isSystemField: true,
    isNormativeRequired: false,
    privacy: 'compartilhavel',
    order: 3,
  },

  // 9 & 10. Consentimentos
  {
    id: 'tcleAccepted',
    label: 'Termo de Consentimento Livre e Esclarecido (TCLE)',
    sectionId: 'consentimentos',
    type: 'checkbox',
    required: true,
    isSystemField: true,
    isNormativeRequired: true,
    privacy: 'compartilhavel',
    order: 1,
  },
  {
    id: 'lgpdAuthorized',
    label: 'Autorização LGPD para Tratamento de Dados Sensíveis',
    sectionId: 'consentimentos',
    type: 'checkbox',
    required: true,
    isSystemField: true,
    isNormativeRequired: true,
    privacy: 'compartilhavel',
    order: 2,
  },
];

export const NATIVE_FIELD_IDS = new Set(DEFAULT_RECORD_FIELDS.map(f => f.id));

export function createDefaultRecordTemplate(
  professionalId: string,
  tenantId: string
): ProfessionalRecordTemplate {
  return {
    id: buildRecordTemplateDocId(professionalId, tenantId),
    professionalId,
    tenantId,
    updatedAt: new Date().toISOString(),
    sections: DEFAULT_RECORD_SECTIONS.map(s => ({ ...s })),
    fields: DEFAULT_RECORD_FIELDS.map(f => ({
      ...f,
      options: f.options ? [...f.options] : undefined,
    })),
  };
}

export function buildRecordTemplateDocId(professionalId: string, tenantId: string): string {
  const safeTenant = (tenantId || professionalId || 'default').replace(/[^a-zA-Z0-9_.-]/g, '_');
  const safeProf = (professionalId || 'unknown').replace(/[^a-zA-Z0-9_.-]/g, '_');
  return `${safeTenant}__${safeProf}`.slice(0, 180);
}

