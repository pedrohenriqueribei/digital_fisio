export type ProfessionalType =
  | 'physiotherapist'
  | 'chiropractor'
  | 'occupational_therapist'
  | 'massage_therapist'
  | 'acupuncturist'
  | 'personal_trainer'
  | 'physiologist'
  | 'nutritionist'
  | 'podiatrist'
  | 'speech_therapist'
  | 'physical_evaluator'
  | 'yoga_instructor'
  | 'osteopath';

export type UserRole = 'patient' | ProfessionalType | 'professional';

export type CareCategory = 'rehabilitation' | 'wellness';

export interface ProfessionalTypeMeta {
  type: ProfessionalType;
  label: string;
  pluralLabel: string;
  shortDesc: string;
  category: CareCategory;
  categoryLabel: string;
  credentialLabel: string;
  credentialShort: string;
  credentialPlaceholder: string;
  requiresCredential: boolean;
  description: string;
  defaultRate: number;
  defaultDuration: number;
  defaultApproaches: string[];
}

export const PROFESSIONAL_TYPES_ORDER: ProfessionalType[] = [
  'physiotherapist',
  'chiropractor',
  'osteopath',
  'occupational_therapist',
  'massage_therapist',
  'acupuncturist',
  'personal_trainer',
  'physiologist',
  'nutritionist',
  'podiatrist',
  'speech_therapist',
  'physical_evaluator',
  'yoga_instructor',
];

export const MAIN_APPROACH_OPTIONS: string[] = [
  'Fisioterapia Ortopédica & Traumatológica',
  'Fisioterapia Esportiva & Biomecânica',
  'Fisioterapia Neurofuncional',
  'Fisioterapia Pélvica & Saúde da Mulher',
  'Fisioterapia Respiratória & Cardiopulmonar',
  'RPG (Reeducação Postural Global) & Pilates Clínico',
  'Quiropraxia Clínica & Ajustes Vertebrais',
  'Osteopatia Estrutural, Visceral e Craniana',
  'Terapia Manual & Liberação Miofascial',
  'Terapia Ocupacional & Reabilitação de AVDs',
  'Acupuntura & Medicina Tradicional Chinesa',
  'Massoterapia Terapêutica & Desportiva',
  'Fonoaudiologia Clínica, Voz & Motricidade Orofacial',
  'Podologia Clínica, Biomecânica & Órteses',
  'Nutrição Clínica, Esportiva & Funcional',
  'Fisiologia do Exercício & Prescrição Baseada em Evidências',
  'Treinamento Funcional, Força & Hipertrofia',
  'Avaliação Física, Cineantropometria & Postural',
  'Hatha Yoga, Vinyasa & Respiração Restaurativa',
];

export const PROFESSIONAL_TYPES_CONFIG: Record<ProfessionalType, ProfessionalTypeMeta> = {
  physiotherapist: {
    type: 'physiotherapist',
    label: 'Fisioterapeuta',
    pluralLabel: 'Fisioterapeutas',
    shortDesc: 'Reabilitação física & CREFITO',
    category: 'rehabilitation',
    categoryLabel: 'Fisioterapia & Reabilitação Clínica',
    credentialLabel: 'Registro Profissional (CREFITO)',
    credentialShort: 'CREFITO',
    credentialPlaceholder: 'Ex: CREFITO-3/245890-F',
    requiresCredential: true,
    description: 'Diagnóstico cinesiológico funcional, reabilitação ortopédica, esportiva, neurofuncional, respiratória e prevenção de lesões.',
    defaultRate: 180,
    defaultDuration: 50,
    defaultApproaches: [
      'Fisioterapia Ortopédica & Traumatológica',
      'Fisioterapia Esportiva & Biomecânica',
      'RPG (Reeducação Postural Global) & Pilates Clínico',
      'Terapia Manual & Liberação Miofascial',
      'Fisioterapia Neurofuncional',
    ],
  },
  chiropractor: {
    type: 'chiropractor',
    label: 'Quiropraxista',
    pluralLabel: 'Quiropraxistas',
    shortDesc: 'Coluna, articulações & ajustes',
    category: 'rehabilitation',
    categoryLabel: 'Quiropraxia & Alinhamento Vertebral',
    credentialLabel: 'Registro ABQ / Certificação em Quiropraxia',
    credentialShort: 'ABQ / Reg.',
    credentialPlaceholder: 'Ex: ABQ 1042 / Bacharel em Quiropraxia',
    requiresCredential: false,
    description: 'Diagnóstico, tratamento e prevenção de disfunções neuromusculoesqueléticas e desalinhamentos da coluna vertebral.',
    defaultRate: 200,
    defaultDuration: 45,
    defaultApproaches: [
      'Quiropraxia Clínica & Ajustes Vertebrais',
      'Terapia Manual & Liberação Miofascial',
      'Fisioterapia Ortopédica & Traumatológica',
    ],
  },
  osteopath: {
    type: 'osteopath',
    label: 'Osteopata',
    pluralLabel: 'Osteopatas',
    shortDesc: 'Osteopatia estrutural & visceral',
    category: 'rehabilitation',
    categoryLabel: 'Osteopatia & Terapia Manual',
    credentialLabel: 'Registro CREFITO / RBrO (Osteopatia)',
    credentialShort: 'CREFITO / RBrO',
    credentialPlaceholder: 'Ex: CREFITO-3/198420-F · RBrO',
    requiresCredential: false,
    description: 'Abordagem manual integrativa atuando sobre mobilidade articular, fáscias, sistema visceral e craniano.',
    defaultRate: 220,
    defaultDuration: 50,
    defaultApproaches: [
      'Osteopatia Estrutural, Visceral e Craniana',
      'Terapia Manual & Liberação Miofascial',
      'RPG (Reeducação Postural Global) & Pilates Clínico',
    ],
  },
  occupational_therapist: {
    type: 'occupational_therapist',
    label: 'Terapeuta Ocupacional',
    pluralLabel: 'Terapeutas Ocupacionais',
    shortDesc: 'Autonomia, AVDs & ergonomia',
    category: 'rehabilitation',
    categoryLabel: 'Terapia Ocupacional & Funcionalidade',
    credentialLabel: 'Registro Profissional (CREFITO - TO)',
    credentialShort: 'CREFITO-TO',
    credentialPlaceholder: 'Ex: CREFITO-3/18420-TO',
    requiresCredential: true,
    description: 'Promoção de autonomia, reabilitação motora fina, adaptação ergonômica, integração sensorial e atividades da vida diária.',
    defaultRate: 170,
    defaultDuration: 50,
    defaultApproaches: [
      'Terapia Ocupacional & Reabilitação de AVDs',
      'Fisioterapia Neurofuncional',
    ],
  },
  massage_therapist: {
    type: 'massage_therapist',
    label: 'Massoterapeuta',
    pluralLabel: 'Massoterapeutas',
    shortDesc: 'Massagem terapêutica & recovery',
    category: 'rehabilitation',
    categoryLabel: 'Massoterapia & Recuperação Muscular',
    credentialLabel: 'Certificação Técnica / Registro Profissional',
    credentialShort: 'Certificação',
    credentialPlaceholder: 'Ex: Técnico em Massoterapia · CRT 44210',
    requiresCredential: false,
    description: 'Técnicas manuais de alívio de dor miofascial, drenagem linfática, recuperação muscular pós-treino e relaxamento.',
    defaultRate: 140,
    defaultDuration: 50,
    defaultApproaches: [
      'Massoterapia Terapêutica & Desportiva',
      'Terapia Manual & Liberação Miofascial',
    ],
  },
  acupuncturist: {
    type: 'acupuncturist',
    label: 'Acupunturista',
    pluralLabel: 'Acupunturistas',
    shortDesc: 'Acupuntura, dor & MTC',
    category: 'rehabilitation',
    categoryLabel: 'Acupuntura & Medicina Integrativa',
    credentialLabel: 'Registro / Especialização em Acupuntura',
    credentialShort: 'Reg. MTC',
    credentialPlaceholder: 'Ex: CREFITO-Acupuntura / CRA 3102',
    requiresCredential: false,
    description: 'Analgesia, controle de dor crônica, modulação inflamatória e reequilíbrio sistêmico pela Medicina Tradicional Chinesa.',
    defaultRate: 160,
    defaultDuration: 50,
    defaultApproaches: [
      'Acupuntura & Medicina Tradicional Chinesa',
      'Terapia Manual & Liberação Miofascial',
    ],
  },
  podiatrist: {
    type: 'podiatrist',
    label: 'Podólogo(a)',
    pluralLabel: 'Podólogos',
    shortDesc: 'Saúde dos pés, pisada & órteses',
    category: 'rehabilitation',
    categoryLabel: 'Podologia Clínica & Biomecânica',
    credentialLabel: 'Registro Técnico / Graduação em Podologia',
    credentialShort: 'Reg. Podologia',
    credentialPlaceholder: 'Ex: ABP 2241 / Tecnólogo em Podologia',
    requiresCredential: false,
    description: 'Cuidados clínicos dos pés, prevenção de lesões em atletas e diabéticos, órteses ungueais e análise da pisada.',
    defaultRate: 130,
    defaultDuration: 45,
    defaultApproaches: [
      'Podologia Clínica, Biomecânica & Órteses',
    ],
  },
  speech_therapist: {
    type: 'speech_therapist',
    label: 'Fonoaudiólogo(a)',
    pluralLabel: 'Fonoaudiólogos',
    shortDesc: 'Fala, deglutição, voz & CRFa',
    category: 'rehabilitation',
    categoryLabel: 'Fonoaudiologia & Motricidade',
    credentialLabel: 'Registro Profissional (CRFa)',
    credentialShort: 'CRFa',
    credentialPlaceholder: 'Ex: CRFa 2-19480',
    requiresCredential: true,
    description: 'Reabilitação da comunicação, voz, motricidade orofacial, disfagia, DTM e reabilitação auditiva.',
    defaultRate: 170,
    defaultDuration: 50,
    defaultApproaches: [
      'Fonoaudiologia Clínica, Voz & Motricidade Orofacial',
    ],
  },
  personal_trainer: {
    type: 'personal_trainer',
    label: 'Personal Trainer',
    pluralLabel: 'Personal Trainers',
    shortDesc: 'Treino personalizado & CREF',
    category: 'wellness',
    categoryLabel: 'Treinamento Físico & Condicionamento',
    credentialLabel: 'Registro Profissional (CREF)',
    credentialShort: 'CREF',
    credentialPlaceholder: 'Ex: CREF 098412-G/SP',
    requiresCredential: true,
    description: 'Prescrição individualizada de exercício físico, ganho de força, transição pós-reabilitação e prevenção de lesões.',
    defaultRate: 150,
    defaultDuration: 60,
    defaultApproaches: [
      'Treinamento Funcional, Força & Hipertrofia',
      'Fisiologia do Exercício & Prescrição Baseada em Evidências',
    ],
  },
  physiologist: {
    type: 'physiologist',
    label: 'Fisiologista',
    pluralLabel: 'Fisiologistas',
    shortDesc: 'Fisiologia do exercício & performance',
    category: 'wellness',
    categoryLabel: 'Fisiologia do Exercício & Saúde Metabólica',
    credentialLabel: 'Registro Profissional (CREF / Especialidade)',
    credentialShort: 'CREF / Fisiol.',
    credentialPlaceholder: 'Ex: CREF 054120-G/SP · Esp. Fisiologia',
    requiresCredential: false,
    description: 'Controle de carga, limiares metabólicos, ergoespirometria, prescrição clínica para grupos especiais e alto rendimento.',
    defaultRate: 210,
    defaultDuration: 60,
    defaultApproaches: [
      'Fisiologia do Exercício & Prescrição Baseada em Evidências',
      'Avaliação Física, Cineantropometria & Postural',
    ],
  },
  nutritionist: {
    type: 'nutritionist',
    label: 'Nutricionista',
    pluralLabel: 'Nutricionistas',
    shortDesc: 'Nutrição clínica, esportiva & CRN',
    category: 'wellness',
    categoryLabel: 'Nutrição Clínica & Esportiva',
    credentialLabel: 'Registro Profissional (CRN)',
    credentialShort: 'CRN',
    credentialPlaceholder: 'Ex: CRN-3 54812',
    requiresCredential: true,
    description: 'Planejamento alimentar clínico e esportivo, suporte à recuperação tecidual, composição corporal e performance.',
    defaultRate: 180,
    defaultDuration: 50,
    defaultApproaches: [
      'Nutrição Clínica, Esportiva & Funcional',
    ],
  },
  physical_evaluator: {
    type: 'physical_evaluator',
    label: 'Avaliador(a) Físico(a)',
    pluralLabel: 'Avaliadores Físicos',
    shortDesc: 'Composição corporal & testes físicos',
    category: 'wellness',
    categoryLabel: 'Avaliação Física & Biomecânica',
    credentialLabel: 'Registro Profissional (CREF / CREFITO)',
    credentialShort: 'CREF / Aval.',
    credentialPlaceholder: 'Ex: CREF 087311-G/SP',
    requiresCredential: false,
    description: 'Bioimpedância, dobras cutâneas, análise postural computadorizada, testes funcionais e mapeamento de assimetrias.',
    defaultRate: 140,
    defaultDuration: 45,
    defaultApproaches: [
      'Avaliação Física, Cineantropometria & Postural',
      'Fisiologia do Exercício & Prescrição Baseada em Evidências',
    ],
  },
  yoga_instructor: {
    type: 'yoga_instructor',
    label: 'Instrutor(a) de Yoga',
    pluralLabel: 'Instrutores de Yoga',
    shortDesc: 'Mobilidade, respiração & consciência corporal',
    category: 'wellness',
    categoryLabel: 'Yoga, Mobilidade & Consciência Corporal',
    credentialLabel: 'Certificação / Registro Yoga Alliance / RYT',
    credentialShort: 'RYT / Cert.',
    credentialPlaceholder: 'Ex: RYT-500 / Formação em Hatha Yoga',
    requiresCredential: false,
    description: 'Práticas guiadas de flexibilidade, alinhamento postural, controle respiratório (pranayama) e manejo do estresse corporal.',
    defaultRate: 130,
    defaultDuration: 60,
    defaultApproaches: [
      'Hatha Yoga, Vinyasa & Respiração Restaurativa',
      'RPG (Reeducação Postural Global) & Pilates Clínico',
    ],
  },
};

export const resolveProfessionalType = (roleOrType?: string | null): ProfessionalType => {
  if (roleOrType && roleOrType in PROFESSIONAL_TYPES_CONFIG) {
    return roleOrType as ProfessionalType;
  }
  return 'physiotherapist';
};

export const resolveCareCategory = (profType: ProfessionalType): CareCategory => {
  return PROFESSIONAL_TYPES_CONFIG[profType]?.category || 'rehabilitation';
};

export const isProfessionalRole = (role?: string | null): boolean => {
  if (!role) return false;
  if (role === 'professional') return true;
  return role in PROFESSIONAL_TYPES_CONFIG;
};

export const isProfessionalAcceptingPatients = (user?: User | null): boolean => {
  if (!user) return true;
  if (typeof user.isAcceptingNewPatients === 'boolean') {
    return user.isAcceptingNewPatients;
  }
  if (typeof user.professionalProfile?.acceptsNewMatchedPatients === 'boolean') {
    return user.professionalProfile.acceptsNewMatchedPatients;
  }
  return true;
};

export type AgeGroup = '18-25' | '26-35' | '36-50' | '51+';
export type MaritalStatus = 'single' | 'married' | 'stable_union' | 'divorced' | 'widowed';

export interface PatientMatchingProfile {
  ageGroup: AgeGroup;
  approximateAge?: number;
  maritalStatus: MaritalStatus;
  hasChildren: boolean;
  childrenDetails?: string;
  reasonsForCare: string[];
  personalNote?: string;
  preferredCareCategory?: CareCategory | 'both';
  preferredGender?: 'female' | 'male' | 'no_preference';
  completedAt: string;
}

export interface ProfessionalMatchingProfile {
  ageGroup: AgeGroup;
  approximateAge?: number;
  maritalStatus?: MaritalStatus;
  hasChildren?: boolean;
  yearsOfExperience?: number;
  affinityTags: string[];
  preferredPatientAgeGroups?: AgeGroup[];
  acceptsNewMatchedPatients?: boolean;
  welcomeIntro?: string;
  formations?: string[];
  specializations?: string[];
  updatedAt: string;
}

export const SUGGESTED_FORMATIONS_BY_TYPE: Record<ProfessionalType, string[]> = {
  physiotherapist: [
    'Graduação em Fisioterapia',
    'Pós-Graduação em Fisioterapia Ortopédica e Traumatológica',
    'Especialização em Fisioterapia Esportiva (SONAFE)',
    'Formação Completa em Pilates Clínico & RPG',
    'Mestrado em Ciências da Reabilitação',
  ],
  chiropractor: [
    'Bacharelado em Quiropraxia',
    'Especialização em Quiropraxia Clínica e Esportiva',
    'Formação em Técnica Thompson / Gonstead / Activator',
    'Pós-Graduação em Biomecânica da Coluna Vertebral',
  ],
  osteopath: [
    'Formação Completa em Osteopatia (D.O.)',
    'Graduação em Fisioterapia + Pós-Graduação em Osteopatia',
    'Especialização em Osteopatia Visceral e Craniana',
    'Formação em Terapia Manual Integrativa',
  ],
  occupational_therapist: [
    'Graduação em Terapia Ocupacional',
    'Especialização em Reabilitação Neurológica e Motora',
    'Formação em Integração Sensorial & Tecnologia Assistiva',
    'Pós-Graduação em Ergonomia e Saúde do Trabalhador',
  ],
  massage_therapist: [
    'Formação Técnica em Massoterapia Clínica',
    'Especialização em Liberação Miofascial & Ventosaterapia',
    'Certificação em Drenagem Linfática Manual (Método Vodder/Leduc)',
    'Curso Avançado em Massagem Desportiva e Recovery',
  ],
  acupuncturist: [
    'Pós-Graduação em Acupuntura e Medicina Tradicional Chinesa',
    'Especialização em Acupuntura Aplicada à Dor Crônica',
    'Formação em Dry Needling, Eletroacupuntura e Auriculoterapia',
    'Graduação na Área da Saúde (Fisioterapia / Biomedicina / Enfermagem)',
  ],
  personal_trainer: [
    'Bacharelado em Educação Física',
    'Pós-Graduação em Treinamento de Força e Biomecânica',
    'Especialização em Exercício para Grupos Especiais e Reabilitação',
    'Certificação em Treinamento Funcional e Mobilidade',
  ],
  physiologist: [
    'Pós-Graduação / Mestrado em Fisiologia do Exercício',
    'Bacharelado em Educação Física ou Fisioterapia',
    'Especialização em Ergoespirometria e Controle de Carga',
    'Doutorado em Ciências do Esporte e Saúde Metabólica',
  ],
  nutritionist: [
    'Graduação em Nutrição',
    'Pós-Graduação em Nutrição Esportiva e Funcional',
    'Especialização em Nutrição Clínica e Modulação Inflamatória',
    'Certificação Internacional em Antropometria (ISAK)',
  ],
  podiatrist: [
    'Tecnólogo / Graduação em Podologia',
    'Técnico em Podologia Clínica',
    'Especialização em Pé Diabético e Podoposturologia',
    'Formação em Órteses Ungueais e Biomecânica da Pisada',
  ],
  speech_therapist: [
    'Graduação em Fonoaudiologia',
    'Especialização em Motricidade Orofacial e DTM',
    'Pós-Graduação em Disfagia e Fonoaudiologia Hospitalar',
    'Especialização em Voz Clínica e Ocupacional',
  ],
  physical_evaluator: [
    'Bacharelado em Educação Física ou Fisioterapia',
    'Especialização em Avaliação Física, Postural e Cineantropometria',
    'Certificação em Bioimpedância e Análise Biomecânica 2D/3D',
    'Formação em Triagem Funcional do Movimento (FMS)',
  ],
  yoga_instructor: [
    'Formação de Instrutores de Hatha / Vinyasa Yoga (RYT 200/500)',
    'Especialização em Yoga Terapêutico e Alinhamento Postural',
    'Formação em Pranayama, Mobilidade Articular e Meditação',
    'Pós-Graduação em Yoga, Saúde Integrativa e Biomecânica',
  ],
};

export const SUGGESTED_SPECIALIZATIONS_BY_TYPE: Record<ProfessionalType, string[]> = {
  physiotherapist: [
    'Dor Lombar, Hérnia de Disco e Coluna',
    'Reabilitação Pós-Operatória (Joelho, Ombro, Quadril)',
    'Fisioterapia Esportiva e Retorno ao Esporte',
    'Pilates Clínico e Reeducação Postural (RPG)',
    'Fisioterapia Neurofuncional e AVC',
    'Fisioterapia Pélvica e Saúde da Mulher',
    'DTM / Dor Orofacial e Cefaleia Cervicogênica',
  ],
  chiropractor: [
    'Hérnia de Disco, Lombalgia e Ciatalgia',
    'Cervicalgia e Tensão Suboccipital',
    'Ajuste Quiroprático para Atletas',
    'Correção de Assimetrias Pélvicas e Posturais',
  ],
  osteopath: [
    'Osteopatia Estrutural e Articular',
    'Osteopatia Visceral e Distúrbios Gastrointestinais',
    'Osteopatia Craniana, Enxaqueca e DTM',
    'Dor Crônica e Cadeias Lesionais',
  ],
  occupational_therapist: [
    'Reabilitação de Membros Superiores e Mão',
    'Independência nas Atividades de Vida Diária (AVDs)',
    'Ergonomia e Readaptação Laboral (LER/DORT)',
    'Integração Sensorial e Neurodesenvolvimento',
  ],
  massage_therapist: [
    'Liberação Miofascial e Pontos-Gatilho',
    'Recovery Muscular Pós-Prova / Pós-Treino',
    'Drenagem Linfática Manual e Pós-Operatório',
    'Relaxamento Terapêutico e Alívio de Tensão Cervical',
  ],
  acupuncturist: [
    'Tratamento de Dor Crônica e Fibromialgia',
    'Acupuntura Esportiva e Recuperação de Tendinites',
    'Controle de Enxaqueca, Insônia e Estresse',
    'Eletroacupuntura e Dry Needling',
  ],
  personal_trainer: [
    'Hipertrofia, Força e Composição Corporal',
    'Transição Pós-Fisioterapia e Prevenção de Lesões',
    'Condicionamento para Corrida e Esportes',
    'Treinamento Funcional para Idosos e Longevidade',
  ],
  physiologist: [
    'Prescrição de Exercício para Hipertensão e Diabetes',
    'Otimização de Limiar Anaeróbio e VO2 Máx',
    'Periodização e Monitoramento de Fadiga Muscular',
    'Reabilitação Cardiopulmonar e Metabólica',
  ],
  nutritionist: [
    'Nutrição Esportiva e Suplementação Baseada em Evidências',
    'Emagrecimento Sustentável e Recomposição Corporal',
    'Nutrição Anti-Inflamatória e Recuperação Tecidual',
    'Saúde Intestinal e Nutrição Clínica',
  ],
  podiatrist: [
    'Tratamento de Unha Encravada (Onicocriptose) e Órteses',
    'Cuidados Preventivos com Pé Diabético',
    'Podologia Esportiva para Corredores',
    'Avaliação da Pisada e Palmilhas Posturais',
  ],
  speech_therapist: [
    'Motricidade Orofacial, Respiração e DTM',
    'Saúde Vocal e Reabilitação da Voz',
    'Reabilitação de Disfagia e Deglutição',
    'Fonoaudiologia Neurofuncional e Afasia',
  ],
  physical_evaluator: [
    'Avaliação de Composição Corporal e Dobras Cutâneas',
    'Avaliação Postural e Fotogrametria Computadorizada',
    'Testes de Força, Flexibilidade e Simetria Funcional',
    'Mapeamento de Risco de Lesões para Atletas',
  ],
  yoga_instructor: [
    'Yoga Terapêutico para Dor nas Costas e Postura',
    'Mobilidade Articular e Flexibilidade Funcional',
    'Técnicas Respiratórias (Pranayama) e Redução de Estresse',
    'Yoga Restaurativo e Recuperação Ativa',
  ],
};

export const CLINICAL_EXPERIENCE_TAGS = [
  'Dor Lombar & Coluna',
  'Reabilitação Ortopédica',
  'Pós-Operatório (Joelho/Ombro)',
  'Fisioterapia Esportiva',
  'Postura & RPG / Pilates',
  'Quiropraxia & Osteopatia',
  'Dor Crônica & Fibromialgia',
  'Liberação Miofascial',
  'Hipertrofia & Condicionamento',
  'Nutrição Esportiva & Clínica',
  'Fisiologia & Performance',
  'Acupuntura & Medicina Chinesa',
  'Terapia Ocupacional & LER/DORT',
  'Podologia & Pisada',
  'Fonoaudiologia & DTM',
  'Avaliação Física & Biomecânica',
  'Yoga, Mobilidade & Respiração',
] as const;

export interface MatchScoreBreakdown {
  ageGroupScore: number;
  reasonsScore: number;
  maritalScore: number;
  childrenScore: number;
  totalScore: number;
}

export interface PatientMatchResult {
  patient: User;
  score: number;
  scoreBreakdown: MatchScoreBreakdown;
  matchHighlights: string[];
  sharedTags: string[];
  matchedClinicalTags?: string[];
  matchedSpecializations?: string[];
  matchedFormations?: string[];
}

export interface ProfileGalleryPhoto {
  id: string;
  url: string;
  caption?: string;
  category?: 'consultorio' | 'teleconsulta' | 'recepcao' | 'certificacao' | 'ambiente' | 'outro';
  order: number;
}

export interface ProfessionalReference {
  id: string;
  name: string;
  roleOrTitle: string;
  institutionOrCrp?: string;
  relationship?: string;
  quote?: string;
  verifiedYear?: string;
}

export interface OnlineCareToolOption {
  id: string;
  label: string;
  description: string;
  category: 'video' | 'clinical' | 'security';
}

export const ONLINE_CARE_TOOL_OPTIONS: OnlineCareToolOption[] = [
  {
    id: 'native_webrtc',
    label: 'Sala Virtual Criptografada Digital Fisio',
    description: 'Videochamada WebRTC ponta a ponta para teleconsultoria, orientação de exercícios e acompanhamento direto no navegador.',
    category: 'video',
  },
  {
    id: 'external_video',
    label: 'Google Meet / Zoom Dedicado',
    description: 'Sala de videoconferência externa configurada com link exclusivo de acesso.',
    category: 'video',
  },
  {
    id: 'clinical_forms',
    label: 'Formulários Clínicos & Escalas de Dor / Funcionalidade',
    description: 'Envio seguro de EVA de dor, avaliação postural, anamnese nutricional e questionários funcionais com resposta criptografada.',
    category: 'clinical',
  },
  {
    id: 'mood_tracker',
    label: 'Diário de Dor, Mobilidade & Bem-Estar',
    description: 'Acompanhamento contínuo de dor, energia, sono e recuperação entre sessões.',
    category: 'clinical',
  },
  {
    id: 'encrypted_pep',
    label: 'Prontuário Eletrônico Multidisciplinar Criptografado',
    description: 'Registros clínicos protegidos com criptografia em conformidade com a LGPD e normativas dos conselhos (COFFITO/CFN/CONFEF/CFFa).',
    category: 'security',
  },
  {
    id: 'session_chat',
    label: 'Chat Privado Durante a Sessão',
    description: 'Troca de mensagens, links de séries de exercícios e orientações em tempo real na sala protegida.',
    category: 'video',
  },
  {
    id: 'therapeutic_exercises',
    label: 'Protocolo de Exercícios & Orientações Domiciliares',
    description: 'Plano de cinesioterapia, alongamentos, postura e orientações nutricionais compartilhadas após o atendimento.',
    category: 'clinical',
  },
];

export interface InPersonLocation {
  enabled: boolean;
  placeName?: string;
  zipCode?: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  accessibilityNotes?: string;
  arrivalInstructions?: string;
  coordinates?: {
    lat: number;
    lng: number;
  };
}

export interface PatientTestimonial {
  id: string;
  professionalId: string;
  patientId: string;
  patientName: string;
  isAnonymousInitials?: boolean;
  rating: number;
  comment: string;
  careType?: string;
  createdAt: string;
}

export type VerificationStatus = 'none' | 'pending' | 'approved' | 'rejected';

export const ADMIN_BOOTSTRAP_EMAIL = 'digitalfisio.plataforma@gmail.com';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isAdmin?: boolean;
  emailVerified?: boolean;
  verificationStatus?: VerificationStatus;
  requestedRole?: Exclude<UserRole, 'patient'>;
  verifiedAt?: string;
  verifiedBy?: string;
  verificationRejectionReason?: string;
  professionalType?: ProfessionalType;
  careCategory?: CareCategory;
  phone?: string;
  crp?: string; // Mantido por compatibilidade técnica (armazena CREFITO/CREF/CRN/CRFa/Registro)
  registrationNumber?: string;
  ministryOrChurch?: string; // Clínica, estúdio, centro de reabilitação ou instituição vinculada
  bio?: string;
  hourlyRate?: number;
  sessionDuration?: number;
  approaches?: string[];
  formations?: string[];
  specializations?: string[];
  clinicalTags?: string[];
  avatar?: string;
  city?: string;
  state?: string;
  defaultMeetingType?: 'native' | 'external';
  externalMeetingUrl?: string;
  patientProfile?: PatientMatchingProfile;
  professionalProfile?: ProfessionalMatchingProfile;
  isAcceptingNewPatients?: boolean;
  clinicUnitId?: string;
  clinicUnit?: import('./clinicUnit').ClinicUnit;
  galleryPhotos?: ProfileGalleryPhoto[];
  professionalReferences?: ProfessionalReference[];
  onlineTools?: string[];
  customOnlineTools?: string[];
  inPersonLocation?: InPersonLocation;
  accountStatus?: 'active' | 'suspended';
  subscriptionPlanId?: string;
  subscriptionStatus?: 'trial' | 'active' | 'past_due' | 'cancelled';
  subscriptionBillingCycle?: 'monthly' | 'annual';
  subscriptionStartedAt?: string;
  joinedAt: string;
}

export interface PublicProfessional {
  id: string;
  name: string;
  role: Exclude<UserRole, 'patient'>;
  professionalType: ProfessionalType;
  careCategory: CareCategory;
  crp?: string;
  registrationNumber?: string;
  ministryOrChurch?: string;
  bio?: string;
  hourlyRate?: number;
  sessionDuration?: number;
  approaches?: string[];
  formations?: string[];
  specializations?: string[];
  clinicalTags?: string[];
  avatar?: string;
  city?: string;
  state?: string;
  defaultMeetingType?: 'native' | 'external';
  externalMeetingUrl?: string;
  professionalProfile?: ProfessionalMatchingProfile;
  isAcceptingNewPatients?: boolean;
  clinicUnitId?: string;
  galleryPhotos?: ProfileGalleryPhoto[];
  professionalReferences?: ProfessionalReference[];
  onlineTools?: string[];
  customOnlineTools?: string[];
  inPersonLocation?: InPersonLocation;
  verifiedAt?: string;
  joinedAt: string;
}

export interface MatchingProfile {
  id: string;
  patientId: string;
  displayInitials: string;
  patientProfile: PatientMatchingProfile;
  updatedAt: string;
}

export interface PatientInvite {
  id: string;
  professionalId: string;
  professionalName: string;
  patientId: string;
  patientName: string;
  message: string;
  proposedDate?: string;
  proposedTime?: string;
  profileLink: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface ClinicCheckin {
  id: string;
  unitId: string;
  unitOwnerId?: string;
  unitTradeName: string;
  patientId?: string;
  patientName: string;
  patientPhone?: string;
  targetProfessionalName: string;
  createdAt: string;
}

export interface AvailabilitySlot {
  id: string;
  psychologistId: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  isActive: boolean;
  startDate?: string;
  endDate?: string;
  isSocial?: boolean;
  socialRate?: number;
}

export type AppointmentStatus = 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
export type MeetingType = 'native' | 'external';

export interface Appointment {
  id: string;
  psychologistId: string;
  psychologistName: string;
  psychologistAvatar?: string;
  psychologistCrp?: string;
  professionalType?: ProfessionalType;
  careCategory?: CareCategory;
  patientId: string;
  patientName: string;
  patientEmail: string;
  patientPhone?: string;
  date: string;
  time: string;
  endTime: string;
  status: AppointmentStatus;
  meetingType: MeetingType;
  meetingUrl?: string;
  notesFromPatient?: string;
  isSocial?: boolean;
  socialRate?: number;
  createdAt: string;
}

export interface MedicalRecord {
  id: string;
  appointmentId: string;
  patientId: string;
  patientName: string;
  psychologistId: string;
  professionalType?: ProfessionalType;
  careCategory?: CareCategory;
  sessionDate: string;
  chiefComplaint: string;
  clinicalEvolution: string;
  privateNotes: string;
  recommendations?: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  appointmentId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  timestamp: string;
}

export * from './psychologicalRecord';
export * from './clinicalForm';
export * from './clinicUnit';
