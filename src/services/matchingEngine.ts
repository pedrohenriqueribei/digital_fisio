import {
  User,
  PatientMatchingProfile,
  ProfessionalMatchingProfile,
  PatientMatchResult,
  MatchScoreBreakdown,
  AgeGroup,
  MaritalStatus,
  CLINICAL_EXPERIENCE_TAGS,
} from '../types';

export const MATCHING_WEIGHTS = {
  AGE_GROUP: 30,      // 30% da pontuação total (Faixa Etária)
  REASONS: 30,        // 30% da pontuação total (Motivos / Queixas Físicas e Objetivos)
  MARITAL_STATUS: 20, // 20% da pontuação total (Rotina & Estado Civil)
  CHILDREN: 20,       // 20% da pontuação total (Contexto Familiar)
} as const;

export const REASONS_FOR_CARE_LIST = [
  { id: 'back_spine_pain', label: 'Dor Lombar, Cervical ou Hérnia de Disco', category: 'rehabilitation' },
  { id: 'ortho_postop', label: 'Reabilitação Ortopédica & Pós-Operatório', category: 'rehabilitation' },
  { id: 'sports_injury', label: 'Lesão Esportiva & Retorno ao Esporte', category: 'rehabilitation' },
  { id: 'posture_chiro_osteo', label: 'Postura, Quiropraxia & Alinhamento Vertebral', category: 'rehabilitation' },
  { id: 'chronic_pain_acupuncture', label: 'Dor Crônica, Fibromialgia & Acupuntura', category: 'rehabilitation' },
  { id: 'muscle_recovery_massage', label: 'Tensão Muscular, Liberação Miofascial & Recovery', category: 'rehabilitation' },
  { id: 'ot_ergonomics', label: 'Terapia Ocupacional, LER/DORT & Ergonomia', category: 'rehabilitation' },
  { id: 'podiatry_gait', label: 'Saúde dos Pés, Pisada & Podologia Clínica', category: 'rehabilitation' },
  { id: 'speech_dtm', label: 'Fonoaudiologia, Voz, Deglutição & DTM', category: 'rehabilitation' },
  { id: 'strength_personal', label: 'Condicionamento, Hipertrofia & Personal Trainer', category: 'wellness' },
  { id: 'physiology_performance', label: 'Fisiologia do Exercício & Performance Esportiva', category: 'wellness' },
  { id: 'nutrition_clinical', label: 'Nutrição Clínica, Esportiva & Reeducação Alimentar', category: 'wellness' },
  { id: 'physical_evaluation', label: 'Avaliação Física, Postural & Composição Corporal', category: 'wellness' },
  { id: 'yoga_mobility', label: 'Yoga, Mobilidade Articular & Respiração', category: 'wellness' },
];

export const PROFESSIONAL_AFFINITY_TAGS = [
  'Dor Lombar & Coluna',
  'Reabilitação Ortopédica & Pós-Operatório',
  'Fisioterapia Esportiva & Retorno ao Treino',
  'Quiropraxia & Osteopatia Estrutural',
  'RPG, Pilates Clínico & Postura',
  'Liberação Miofascial & Massoterapia',
  'Acupuntura & Controle de Dor Crônica',
  'Terapia Ocupacional & Ergonomia',
  'Podologia Clínica & Biomecânica da Pisada',
  'Fonoaudiologia & Motricidade Orofacial',
  'Personal Trainer & Transição Pós-Fisio',
  'Fisiologia do Exercício & Controle de Carga',
  'Nutrição Clínica & Esportiva',
  'Avaliação Física & Cineantropometria',
  'Yoga Terapêutico & Mobilidade',
];

export const AGE_GROUP_LABELS: Record<AgeGroup, string> = {
  '18-25': '18 a 25 anos (Jovem Adulto / Atleta)',
  '26-35': '26 a 35 anos (Início de Vida Adulta)',
  '36-50': '36 a 50 anos (Plena Maturidade)',
  '51+': 'Acima de 50 anos (Longevidade & Sênior)',
};

export const MARITAL_STATUS_LABELS: Record<MaritalStatus, string> = {
  single: 'Solteiro(a)',
  married: 'Casado(a)',
  stable_union: 'União Estável',
  divorced: 'Divorciado(a)',
  widowed: 'Viúvo(a)',
};

export { CLINICAL_EXPERIENCE_TAGS };

const REASON_TO_TAG_MAP: Record<string, string[]> = {
  'Dor Lombar, Cervical ou Hérnia de Disco': [
    'Dor Lombar & Coluna',
    'Postura & RPG / Pilates',
    'Quiropraxia & Osteopatia',
    'Hérnia de Disco',
    'Coluna',
  ],
  'Reabilitação Ortopédica & Pós-Operatório': [
    'Reabilitação Ortopédica',
    'Pós-Operatório (Joelho/Ombro)',
    'Fisioterapia Ortopédica',
    'Reabilitação',
  ],
  'Lesão Esportiva & Retorno ao Esporte': [
    'Fisioterapia Esportiva',
    'Fisioterapia Esportiva & Retorno ao Treino',
    'Liberação Miofascial',
    'Fisiologia & Performance',
  ],
  'Postura, Quiropraxia & Alinhamento Vertebral': [
    'Quiropraxia & Osteopatia',
    'Postura & RPG / Pilates',
    'Dor Lombar & Coluna',
    'Osteopatia',
  ],
  'Dor Crônica, Fibromialgia & Acupuntura': [
    'Dor Crônica & Fibromialgia',
    'Acupuntura & Medicina Chinesa',
    'Acupuntura & Controle de Dor Crônica',
  ],
  'Tensão Muscular, Liberação Miofascial & Recovery': [
    'Liberação Miofascial',
    'Liberação Miofascial & Massoterapia',
    'Dor Crônica & Fibromialgia',
  ],
  'Terapia Ocupacional, LER/DORT & Ergonomia': [
    'Terapia Ocupacional & LER/DORT',
    'Terapia Ocupacional & Ergonomia',
  ],
  'Saúde dos Pés, Pisada & Podologia Clínica': [
    'Podologia & Pisada',
    'Podologia Clínica & Biomecânica da Pisada',
  ],
  'Fonoaudiologia, Voz, Deglutição & DTM': [
    'Fonoaudiologia & DTM',
    'Fonoaudiologia & Motricidade Orofacial',
  ],
  'Condicionamento, Hipertrofia & Personal Trainer': [
    'Hipertrofia & Condicionamento',
    'Personal Trainer & Transição Pós-Fisio',
    'Fisiologia & Performance',
  ],
  'Fisiologia do Exercício & Performance Esportiva': [
    'Fisiologia & Performance',
    'Fisiologia do Exercício & Controle de Carga',
    'Avaliação Física & Biomecânica',
  ],
  'Nutrição Clínica, Esportiva & Reeducação Alimentar': [
    'Nutrição Esportiva & Clínica',
    'Nutrição Clínica & Esportiva',
  ],
  'Avaliação Física, Postural & Composição Corporal': [
    'Avaliação Física & Biomecânica',
    'Avaliação Física & Cineantropometria',
    'Postura & RPG / Pilates',
  ],
  'Yoga, Mobilidade Articular & Respiração': [
    'Yoga, Mobilidade & Respiração',
    'Yoga Terapêutico & Mobilidade',
    'Postura & RPG / Pilates',
  ],
};

export function calculateMatchScore(
  professional: User,
  patient: User
): {
  score: number;
  scoreBreakdown: MatchScoreBreakdown;
  highlights: string[];
  sharedTags: string[];
  matchedClinicalTags: string[];
  matchedSpecializations: string[];
  matchedFormations: string[];
} {
  const profProfile: ProfessionalMatchingProfile = professional.professionalProfile || {
    ageGroup: '36-50',
    approximateAge: 38,
    maritalStatus: 'married',
    hasChildren: false,
    affinityTags: professional.clinicalTags || professional.approaches || [],
    formations: professional.formations || [],
    specializations: professional.specializations || [],
    updatedAt: new Date().toISOString(),
  };

  const patProfile: PatientMatchingProfile | undefined = patient.patientProfile;

  if (!patProfile) {
    const fallbackBreakdown: MatchScoreBreakdown = {
      ageGroupScore: 15,
      reasonsScore: 15,
      maritalScore: 10,
      childrenScore: 10,
      totalScore: 50,
    };
    return {
      score: 50,
      scoreBreakdown: fallbackBreakdown,
      highlights: ['Perfil preliminar sem triagem funcional completa'],
      sharedTags: [],
      matchedClinicalTags: [],
      matchedSpecializations: [],
      matchedFormations: [],
    };
  }

  const highlights: string[] = [];
  const sharedTags: string[] = [];
  const matchedClinicalTags: string[] = [];
  const matchedSpecializations: string[] = [];
  const matchedFormations: string[] = [];

  // 1. Faixa Etária (30 pts)
  let ageGroupScore = 0;
  if (profProfile.ageGroup === patProfile.ageGroup) {
    ageGroupScore = 30;
    highlights.push(`Faixa etária compatível: ${AGE_GROUP_LABELS[patProfile.ageGroup]} (30/30 pts)`);
  } else {
    const order: AgeGroup[] = ['18-25', '26-35', '36-50', '51+'];
    const pIndex = order.indexOf(profProfile.ageGroup);
    const patIndex = order.indexOf(patProfile.ageGroup);
    const distance = Math.abs(pIndex - patIndex);

    if (distance === 1) {
      ageGroupScore = 15;
      highlights.push(`Faixas etárias adjacentes compatíveis (15/30 pts)`);
    }
  }

  // 2. Queixas Físicas, Especializações & Formações (30 pts)
  let reasonsScore = 0;
  const profClinicalTags = professional.clinicalTags || [];
  const profSpecializations = professional.specializations || profProfile.specializations || [];
  const profFormations = professional.formations || profProfile.formations || [];
  const profApproaches = professional.approaches || [];
  const profAffinityTags = profProfile.affinityTags || [];

  const allProfSearchTerms = [
    ...profClinicalTags,
    ...profSpecializations,
    ...profFormations,
    ...profApproaches,
    ...profAffinityTags,
  ].map(t => t.toLowerCase().trim());

  let matchedReasonsCount = 0;
  for (const reason of patProfile.reasonsForCare) {
    const rLower = reason.toLowerCase().trim();
    const relatedTags = (REASON_TO_TAG_MAP[reason] || []).map(t => t.toLowerCase().trim());

    const directHit = allProfSearchTerms.some(term => term.includes(rLower) || rLower.includes(term));
    const semanticHit = relatedTags.some(tag =>
      allProfSearchTerms.some(term => term.includes(tag) || tag.includes(term))
    );

    if (directHit || semanticHit) {
      matchedReasonsCount++;
      if (!sharedTags.includes(reason)) {
        sharedTags.push(reason);
      }
    }
  }

  profSpecializations.forEach(spec => {
    const sLower = spec.toLowerCase().trim();
    const matchesReason = patProfile.reasonsForCare.some(reason => {
      const rLower = reason.toLowerCase();
      const mapped = (REASON_TO_TAG_MAP[reason] || []).map(m => m.toLowerCase().trim());
      return rLower.includes(sLower) || sLower.includes(rLower) || mapped.some(m => sLower.includes(m) || m.includes(sLower));
    });

    const matchesNote = patProfile.personalNote
      ? patProfile.personalNote.toLowerCase().split(/[ ,.;:!?]+/).some(word => word.length >= 4 && sLower.includes(word))
      : false;

    if ((matchesReason || matchesNote) && !matchedSpecializations.includes(spec)) {
      matchedSpecializations.push(spec);
    }
  });

  profFormations.forEach(form => {
    const fLower = form.toLowerCase().trim();
    const matchesReason = patProfile.reasonsForCare.some(reason => {
      const mapped = (REASON_TO_TAG_MAP[reason] || []).map(m => m.toLowerCase().trim());
      return mapped.some(m => fLower.includes(m));
    });

    const isWellnessAffinity =
      (fLower.includes('educação física') || fLower.includes('nutrição') || fLower.includes('fisiologia') || fLower.includes('yoga')) &&
      (patProfile.preferredCareCategory === 'wellness' ||
        patProfile.reasonsForCare.some(
          r => r.includes('Nutrição') || r.includes('Personal') || r.includes('Fisiologia') || r.includes('Yoga')
        ));

    const isRehabAffinity =
      (fLower.includes('fisioterapia') || fLower.includes('quiropraxia') || fLower.includes('osteopatia') || fLower.includes('acupuntura') || fLower.includes('ocupacional') || fLower.includes('fonoaudiologia') || fLower.includes('podologia')) &&
      patProfile.reasonsForCare.some(
        r => r.includes('Dor') || r.includes('Reabilitação') || r.includes('Lesão') || r.includes('Postura') || r.includes('Terapia Ocupacional') || r.includes('Podologia') || r.includes('Fonoaudiologia')
      );

    if ((matchesReason || isWellnessAffinity || isRehabAffinity) && !matchedFormations.includes(form)) {
      matchedFormations.push(form);
    }
  });

  profClinicalTags.forEach(cTag => {
    const cLower = cTag.toLowerCase().trim();
    const isDirectlyRelevant = patProfile.reasonsForCare.some(reason => {
      const rLower = reason.toLowerCase();
      const mapped = (REASON_TO_TAG_MAP[reason] || []).map(m => m.toLowerCase().trim());
      return rLower.includes(cLower) || cLower.includes(rLower) || mapped.includes(cLower);
    });

    const matchesNote = patProfile.personalNote
      ? patProfile.personalNote.toLowerCase().includes(cLower)
      : false;

    if ((isDirectlyRelevant || matchesNote) && !matchedClinicalTags.includes(cTag)) {
      matchedClinicalTags.push(cTag);
    }
  });

  if (patProfile.reasonsForCare.length > 0) {
    const ratio = matchedReasonsCount / patProfile.reasonsForCare.length;
    const baseComplaintPoints = Math.round(ratio * 14);
    const specBonus = Math.min(8, matchedSpecializations.length * 4);
    const formBonus = Math.min(4, matchedFormations.length * 2);
    const clinicalTagBonus = Math.min(4, matchedClinicalTags.length * 2);

    reasonsScore = Math.min(30, baseComplaintPoints + specBonus + formBonus + clinicalTagBonus);

    if (matchedSpecializations.length > 0) {
      highlights.push(`Especialidade clínica afim: ${matchedSpecializations.join(', ')}`);
    }
    if (matchedFormations.length > 0) {
      highlights.push(`Formação qualificada: ${matchedFormations.join(', ')}`);
    }
    if (matchedClinicalTags.length > 0) {
      highlights.push(`Experiência prática comprovada: ${matchedClinicalTags.join(', ')}`);
    } else if (matchedReasonsCount > 0) {
      highlights.push(`Afinidade com os objetivos do paciente (${matchedReasonsCount}/${patProfile.reasonsForCare.length} demandas)`);
    }

    if (patProfile.personalNote && (matchedSpecializations.length > 0 || matchedClinicalTags.length > 0)) {
      highlights.push('Relato de dor ou objetivo contemplado diretamente nas especialidades');
    }
  } else {
    reasonsScore = 15;
  }
  reasonsScore = Math.max(0, Math.min(30, reasonsScore));

  // 3. Rotina & Estado Civil (20 pts)
  let maritalScore = 0;
  const isProfCoupled = profProfile.maritalStatus === 'married' || profProfile.maritalStatus === 'stable_union';
  const isPatCoupled = patProfile.maritalStatus === 'married' || patProfile.maritalStatus === 'stable_union';

  if (profProfile.maritalStatus === patProfile.maritalStatus) {
    maritalScore = 20;
    highlights.push(`Perfil de rotina em comum: ${MARITAL_STATUS_LABELS[patProfile.maritalStatus]} (20/20 pts)`);
  } else if (isProfCoupled && isPatCoupled) {
    maritalScore = 18;
    highlights.push('Rotina familiar similar compatível (18/20 pts)');
  } else if (!isProfCoupled && !isPatCoupled) {
    maritalScore = 12;
    highlights.push('Rotina independente compatível (12/20 pts)');
  }
  maritalScore = Math.max(0, Math.min(20, maritalScore));

  // 4. Contexto Familiar (20 pts)
  let childrenScore = 0;
  if (profProfile.hasChildren && patProfile.hasChildren) {
    childrenScore = 20;
    highlights.push('Experiência compartilhada com rotina familiar e filhos (20/20 pts)');
  } else if (!profProfile.hasChildren && !patProfile.hasChildren) {
    childrenScore = 16;
    highlights.push('Rotina de horários e disponibilidade compatível (16/20 pts)');
  }
  childrenScore = Math.max(0, Math.min(20, childrenScore));

  const rawTotal = ageGroupScore + reasonsScore + maritalScore + childrenScore;
  const totalScore = Math.min(100, Math.max(0, rawTotal));

  const scoreBreakdown: MatchScoreBreakdown = {
    ageGroupScore,
    reasonsScore,
    maritalScore,
    childrenScore,
    totalScore,
  };

  return {
    score: totalScore,
    scoreBreakdown,
    highlights,
    sharedTags,
    matchedClinicalTags,
    matchedSpecializations,
    matchedFormations,
  };
}

export function getRecommendedPatientsForProfessional(
  professional: User,
  allPatients: User[]
): PatientMatchResult[] {
  const results: PatientMatchResult[] = allPatients
    .filter(patient => patient.role === 'patient')
    .map(patient => {
      const {
        score,
        scoreBreakdown,
        highlights,
        sharedTags,
        matchedClinicalTags,
        matchedSpecializations,
        matchedFormations,
      } = calculateMatchScore(professional, patient);
      return {
        patient,
        score,
        scoreBreakdown,
        matchHighlights: highlights,
        sharedTags,
        matchedClinicalTags,
        matchedSpecializations,
        matchedFormations,
      };
    });

  return results.sort((a, b) => b.score - a.score);
}
