import { ClinicalForm, FormQuestion } from '../types/clinicalForm';

export interface FormTemplatePreset {
  id: string;
  title: string;
  description: string;
  category: ClinicalForm['category'];
  periodicity: ClinicalForm['periodicity'];
  recommendedFor: string;
  questions: FormQuestion[];
}

export const CLINICAL_FORM_TEMPLATES: FormTemplatePreset[] = [
  {
    id: 'tmpl_eva_pain',
    title: 'Escala Visual Analógica de Dor (EVA) & Mobilidade Funcional',
    description: 'Protocolo de acompanhamento longitudinal de dor, rigidez articular e amplitude de movimento entre sessões de fisioterapia, quiropraxia ou osteopatia.',
    category: 'anxiety',
    periodicity: 'weekly',
    recommendedFor: 'Pacientes com dor lombar, cervical, lesões articulares ou em pós-operatório.',
    questions: [
      {
        id: 'q_eva_1',
        title: 'Qual foi o seu nível médio de dor nos últimos 7 dias? (Escala EVA de 0 a 10)',
        description: '0 = Sem nenhuma dor | 10 = Dor máxima incapacitante',
        type: 'likert_scale',
        required: true,
        scaleConfig: {
          min: 0,
          max: 10,
          minLabel: '0 - Sem dor / Conforto total',
          maxLabel: '10 - Dor intensa / Limitação severa',
        },
      },
      {
        id: 'q_eva_2',
        title: 'Com que frequência a dor limitou suas atividades diárias ou treinos nesta semana?',
        type: 'radio',
        required: true,
        options: [
          'Nenhum dia (0 pontos)',
          'Em poucos movimentos (1 ponto)',
          'Mais da metade dos dias (2 pontos)',
          'Quase todos os dias / Limitação constante (3 pontos)',
        ],
      },
      {
        id: 'q_eva_3',
        title: 'Em qual período do dia o desconforto ou rigidez aparece com mais intensidade?',
        type: 'checkbox',
        required: false,
        options: [
          'Ao acordar (rigidez matinal)',
          'Após longos períodos sentado(a)',
          'Durante caminhadas ou subida de escadas',
          'Durante ou após exercícios físicos',
          'À noite ao deitar',
          'Sem variação perceptível',
        ],
      },
      {
        id: 'q_eva_4',
        title: 'Houve algum episódio de travamento agudo, formigamento ou perda de força nesta semana?',
        type: 'yes_no_justification',
        required: true,
        justificationPrompt: 'Se sim, descreva em qual região e após qual movimento ocorreu:',
      },
      {
        id: 'q_eva_5',
        title: 'Observações sobre sua evolução de mobilidade ou dúvidas para a próxima sessão:',
        type: 'textarea',
        required: false,
      },
    ],
  },
  {
    id: 'tmpl_weekly_recovery',
    title: 'Acompanhamento Semanal de Recuperação, Sono & Energia Corporal',
    description: 'Monitoramento do estado de recuperação muscular, qualidade do sono, adesão ao treino/cinesioterapia e vitalidade.',
    category: 'mood',
    periodicity: 'weekly',
    recommendedFor: 'Pacientes em reabilitação contínua, treinamento com personal, fisiologia ou yoga.',
    questions: [
      {
        id: 'q_rec_1',
        title: 'Como você avalia sua disposição física e conforto corporal nesta semana? (0 a 10)',
        description: '0 = Fadiga intensa / Muito travado | 10 = Corpo leve, disposto e sem dores',
        type: 'likert_scale',
        required: true,
        scaleConfig: {
          min: 0,
          max: 10,
          minLabel: '0 - Fadiga / Rigidez intensa',
          maxLabel: '10 - Plena disposição e mobilidade',
        },
      },
      {
        id: 'q_rec_2',
        title: 'Como foi a qualidade do seu sono e descanso muscular nos últimos 7 dias?',
        type: 'radio',
        required: true,
        options: [
          'Excelente (7 a 9 horas reparadoras)',
          'Boa (Acordei descansado na maioria dos dias)',
          'Irregular (Acordei com rigidez ou sono leve)',
          'Muito ruim (Dor ou cansaço prejudicaram o sono)',
        ],
      },
      {
        id: 'q_rec_3',
        title: 'Você conseguiu realizar as séries de exercícios, alongamentos ou orientações domiciliares?',
        type: 'yes_no_justification',
        required: true,
        justificationPrompt: 'Quantas vezes na semana praticou ou o que dificultou?',
      },
      {
        id: 'q_rec_4',
        title: 'Quais sensações corporais predominaram durante a semana?',
        type: 'checkbox',
        required: false,
        options: [
          'Leveza e boa amplitude',
          'Ganho de força / estabilidade',
          'Dor muscular tardia de treino',
          'Tensão em ombros ou lombar',
          'Cansaço ou fadiga acumulada',
          'Alívio após sessão manual / acupuntura',
        ],
      },
      {
        id: 'q_rec_5',
        title: 'Relato livre: treinos realizados, metas alcançadas ou desconfortos pontuais:',
        type: 'textarea',
        required: false,
      },
    ],
  },
  {
    id: 'tmpl_session_checkin',
    title: 'Check-in Pós-Atendimento & Resposta Funcional',
    description: 'Avaliação da resposta imediata às condutas manuais, ajustes quiropráticos, acupuntura ou prescrição de exercícios.',
    category: 'followup',
    periodicity: 'weekly',
    recommendedFor: 'Pacientes em acompanhamento ativo após sessão clínica ou ajuste de protocolo.',
    questions: [
      {
        id: 'q_chk_1',
        title: 'Em uma escala de 0 a 10, quanto alívio ou melhora funcional você percebeu após o último atendimento?',
        type: 'likert_scale',
        required: true,
        scaleConfig: {
          min: 0,
          max: 10,
          minLabel: '0 - Sem melhora perceptível',
          maxLabel: '10 - Alívio expressivo e liberdade de movimento',
        },
      },
      {
        id: 'q_chk_2',
        title: 'Conseguiu aplicar as orientações posturais, ergonômicas ou exercícios combinados?',
        type: 'yes_no_justification',
        required: true,
        justificationPrompt: 'Como o seu corpo respondeu durante a execução?',
      },
      {
        id: 'q_chk_3',
        title: 'Qual foi o principal avanço funcional que você percebeu nesta semana?',
        type: 'textarea',
        required: true,
      },
      {
        id: 'q_chk_4',
        title: 'Há algum ponto de dor ou movimento específico que deseja reavaliar no próximo encontro?',
        type: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'tmpl_nutrition_performance',
    title: 'Check-in Nutricional, Hidratação & Performance Física',
    description: 'Monitoramento de adesão alimentar, energia pré/pós-treino, função gastrointestinal e recuperação tecidual.',
    category: 'burnout',
    periodicity: 'biweekly',
    recommendedFor: 'Pacientes acompanhados por nutricionista, fisiologista, personal trainer ou avaliador físico.',
    questions: [
      {
        id: 'q_nut_1',
        title: 'Qual foi o seu nível de adesão ao plano alimentar e metas de hidratação nesta quinzena? (0 a 10)',
        type: 'likert_scale',
        required: true,
        scaleConfig: {
          min: 0,
          max: 10,
          minLabel: '0 - Baixa adesão / Rotina desregulada',
          maxLabel: '10 - Adesão plena e consistente',
        },
      },
      {
        id: 'q_nut_2',
        title: 'Como esteve seu nível de energia durante os treinos ou jornada de trabalho?',
        type: 'radio',
        required: true,
        options: [
          'Alto e constante',
          'Bom na maior parte do tempo',
          'Oscilante (quedas de energia à tarde)',
          'Baixo / Cansaço frequente',
        ],
      },
      {
        id: 'q_nut_3',
        title: 'Notou algum sinal físico ou metabólico relevante recentemente?',
        type: 'checkbox',
        required: false,
        options: [
          'Melhora na recuperação muscular',
          'Inchaço abdominal ou desconforto gástrico',
          'Fome excessiva à noite',
          'Câimbras ou fadiga precoce',
          'Sono mais restaurador',
        ],
      },
      {
        id: 'q_nut_4',
        title: 'Conseguiu manter a ingestão hídrica e horários das refeições conforme combinado?',
        type: 'yes_no_justification',
        required: true,
        justificationPrompt: 'Qual foi a maior facilidade ou dificuldade na rotina?',
      },
    ],
  },
  {
    id: 'tmpl_initial_intake',
    title: 'Anamnese Funcional Inicial & Histórico de Lesões',
    description: 'Questionário preliminar para mapear queixa física principal, cirurgias, exames prévios, rotina de movimento e objetivos.',
    category: 'anamnesis',
    periodicity: 'on_demand',
    recommendedFor: 'Novos pacientes antes da primeira avaliação presencial ou teleconsultoria.',
    questions: [
      {
        id: 'q_int_1',
        title: 'Descreva com suas palavras qual é a sua principal queixa física, região de dor ou objetivo com o acompanhamento:',
        type: 'textarea',
        required: true,
      },
      {
        id: 'q_int_2',
        title: 'De 0 a 10, quanto essa queixa interfere hoje no seu trabalho, sono ou prática esportiva?',
        type: 'likert_scale',
        required: true,
        scaleConfig: {
          min: 0,
          max: 10,
          minLabel: '0 - Sem interferência',
          maxLabel: '10 - Limitação total das atividades',
        },
      },
      {
        id: 'q_int_3',
        title: 'Já passou por cirurgias, fraturas, fisioterapia ou exames de imagem relacionados (raio-X, ressonância)?',
        type: 'yes_no_justification',
        required: true,
        justificationPrompt: 'Se sim, informe quais regiões, datas aproximadas e resultados principais:',
      },
      {
        id: 'q_int_4',
        title: 'Como é o seu nível atual de atividade física semanal?',
        type: 'radio',
        required: true,
        options: [
          'Sedentário(a) / Trabalho majoritariamente sentado',
          'Caminhadas leves ou atividades ocasionais (1 a 2x/sem)',
          'Praticante regular de exercícios (3 a 4x/sem)',
          'Atleta amador ou alta frequência de treinos (5x ou mais/sem)',
        ],
      },
      {
        id: 'q_int_5',
        title: 'Qual resultado concreto você espera conquistar nos próximos 30 a 90 dias?',
        type: 'textarea',
        required: true,
      },
    ],
  },
];
