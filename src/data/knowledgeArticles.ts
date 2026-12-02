export interface KnowledgeArticleSection {
  heading: string;
  body: string;
}

export interface KnowledgeArticle {
  id: string;
  title: string;
  category: 'Reabilitação & Dor' | 'Ética & Sigilo' | 'Movimento & Nutrição' | 'Guia da Plataforma' | 'Emergência';
  readTime: string;
  summary: string;
  tags: string[];
  sections: KnowledgeArticleSection[];
  relatedTab?: string;
  relatedActionLabel?: string;
}

export const KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  {
    id: 'art-modalidades-cuidado',
    title: 'Como escolher o especialista ideal entre Reabilitação Clínica e Performance?',
    category: 'Reabilitação & Dor',
    readTime: '4 min de leitura',
    summary:
      'Entenda como fisioterapeutas, quiropraxistas, osteopatas, terapeutas ocupacionais, nutricionistas, personal trainers e demais especialistas atuam juntos no seu cuidado.',
    tags: ['fisioterapia', 'quiropraxia', 'osteopatia', 'terapia ocupacional', 'nutricionista', 'personal trainer', 'como escolher'],
    relatedTab: 'catalog',
    relatedActionLabel: 'Explorar Especialistas',
    sections: [
      {
        heading: 'Reabilitação & Terapias Clínicas',
        body: 'Indicado para tratamento de dor lombar e cervical, pós-operatórios, lesões ortopédicas ou esportivas, disfunções posturais, acupuntura, massoterapia clínica, podologia e fonoaudiologia.',
      },
      {
        heading: 'Movimento, Nutrição & Performance',
        body: 'Voltado a quem busca evolução contínua após a alta ou prevenção de lesões com Personal Trainers, Fisiologistas do Exercício, Nutricionistas, Avaliadores Físicos e Instrutores de Yoga.',
      },
      {
        heading: 'Cuidado multidisciplinar integrado',
        body: 'Na Digital Fisio, você pode combinar reabilitação física, suporte nutricional e prescrição segura de movimento no mesmo ecossistema.',
      },
    ],
  },
  {
    id: 'art-etica-cfp-lgpd',
    title: 'Teleatendimento, Ética Profissional e Sigilo (COFFITO & LGPD)',
    category: 'Ética & Sigilo',
    readTime: '5 min de leitura',
    summary:
      'Saiba como a Digital Fisio protege a confidencialidade dos atendimentos, avaliações físicas e dados clínicos conforme as normativas dos conselhos e LGPD.',
    tags: ['ética', 'coffito', 'crefito', 'crn', 'cref', 'crfa', 'sigilo', 'lgpd', 'privacidade', 'teleatendimento', 'criptografia'],
    relatedTab: 'contact',
    relatedActionLabel: 'Dúvidas sobre Ética? Fale Conosco',
    sections: [
      {
        heading: 'Conformidade com Conselhos de Classe',
        body: 'Profissionais regulamentados (CREFITO, CRN, CREF, CRFa) mantêm registro ativo e seguem as diretrizes de teleconsultoria, telemonitoramento e atendimento presencial seguro.',
      },
      {
        heading: 'Sigilo e Proteção de Dados Sensíveis (LGPD Art. 11)',
        body: 'Avaliações biomecânicas, anamneses, escalas de dor e prontuários são protegidos com criptografia AES-256-GCM e acesso restrito ao profissional responsável.',
      },
      {
        heading: 'Boas práticas na teleconsultoria de exercícios',
        body: 'Posicione a câmera em local iluminado com espaço livre para movimentação segura e utilize roupas confortáveis durante orientações posturais ou de treino.',
      },
    ],
  },
  {
    id: 'art-prontuario-pep',
    title: 'Prontuário Eletrônico Multidisciplinar (PEP) e Guarda Segura (COFFITO nº 414/2012)',
    category: 'Ética & Sigilo',
    readTime: '4 min de leitura',
    summary:
      'Como funcionam os registros de evolução funcional, avaliação cinético-funcional, criptografia e o acesso exclusivo do especialista.',
    tags: ['prontuário', 'pep', 'coffito 414/2012', 'evolução', 'avaliação física', 'sigilo profissional'],
    relatedTab: 'records',
    relatedActionLabel: 'Acessar Prontuários / Orientações',
    sections: [
      {
        heading: 'O que compõe o Prontuário de Reabilitação',
        body: 'Conforme a Resolução COFFITO nº 414/2012, o prontuário reúne identificação, queixa principal, avaliação funcional, objetivos terapêuticos, condutas executadas e evolução por sessão.',
      },
      {
        heading: 'Acesso restrito e criptografia',
        body: 'Na Digital Fisio, os registros são vinculados exclusivamente ao profissional responsável pelo atendimento, com trilha de auditoria imutável e criptografia ponta a ponta.',
      },
      {
        heading: 'Histórico de marcos e evolução',
        body: 'Profissionais de reabilitação, nutrição e movimento acompanham ganhos de amplitude, redução na escala EVA de dor e marcos funcionais rumo à autonomia.',
      },
    ],
  },
  {
    id: 'art-dor-lombar-postura',
    title: 'Dor Lombar, Cervicalgia e Lesões por Esforço: Quando Procurar Ajuda',
    category: 'Reabilitação & Dor',
    readTime: '4 min de leitura',
    summary:
      'Reconheça sinais de sobrecarga mecânica, hérnias, tendinites e saiba quando combinar fisioterapia, quiropraxia, osteopatia e ergonomia.',
    tags: ['dor lombar', 'coluna', 'cervical', 'hérnia', 'postura', 'ler/dort', 'tendinite', 'quiropraxia'],
    relatedTab: 'catalog',
    relatedActionLabel: 'Buscar Especialista em Coluna',
    sections: [
      {
        heading: 'Principais sinais de sobrecarga musculoesquelética',
        body: 'Rigidez matinal prolongada, dor irradiada para braços ou pernas, formigamentos, estalos articulares dolorosos e limitação progressiva ao agachar ou erguer peso.',
      },
      {
        heading: 'Abordagem baseada em movimento e terapia manual',
        body: 'Fisioterapeutas, quiropraxistas e osteopatas atuam no alívio da dor e restauração articular, enquanto terapia ocupacional, yoga e treinamento funcional consolidam a estabilidade.',
      },
    ],
  },
  {
    id: 'art-diario-humor',
    title: 'Diário de Dor, Mobilidade & Questionários Clínicos: Potencializando Sua Evolução',
    category: 'Guia da Plataforma',
    readTime: '3 min de leitura',
    summary:
      'Descubra como registrar seu nível de conforto, energia, sono e escalas de dor (EVA) gera gráficos úteis para você e seu especialista.',
    tags: ['diário', 'eva', 'questionários', 'escalas', 'dor', 'mobilidade', 'sono', 'energia'],
    relatedTab: 'mood_tracker',
    relatedActionLabel: 'Abrir Diário de Recuperação',
    sections: [
      {
        heading: 'Monitoramento diário em menos de 1 minuto',
        body: 'Registrar diariamente sua percepção de dor, energia, qualidade do sono e treinos realizados ajuda a identificar gatilhos de sobrecarga entre as sessões.',
      },
      {
        heading: 'Escalas e formulários clínicos',
        body: 'Quando seu profissional envia formulários de EVA de dor, avaliação postural ou check-in nutricional, suas respostas alimentam gráficos longitudinais de evolução.',
      },
    ],
  },
  {
    id: 'art-atendimento-social',
    title: 'Atendimento Social: Como Funcionam as Vagas Acessíveis na Digital Fisio',
    category: 'Guia da Plataforma',
    readTime: '3 min de leitura',
    summary:
      'Entenda como encontrar horários com valores sociais reduzidos disponibilizados por profissionais comprometidos com reabilitação e saúde acessível.',
    tags: ['atendimento social', 'vagas sociais', 'valor acessível', 'reabilitação', 'agendamento'],
    relatedTab: 'catalog',
    relatedActionLabel: 'Filtrar Vagas Sociais',
    sections: [
      {
        heading: 'Compromisso com o acesso à reabilitação e saúde',
        body: 'Especialistas parceiros podem marcar horários específicos em sua agenda semanal como Atendimento Social, oferecendo valores acessíveis para quem precisa de suporte contínuo.',
      },
      {
        heading: 'Como localizar vagas sociais',
        body: 'Na tela "Encontrar Especialista", ative o filtro "Filtrar vagas de Atendimento Social" para visualizar imediatamente os profissionais com horários sociais disponíveis.',
      },
    ],
  },
  {
    id: 'art-apoio-crise-cvv',
    title: 'Sinais de Alerta Médico & Canais de Emergência 24h (SAMU 192 / Bombeiros 193)',
    category: 'Emergência',
    readTime: '2 min de leitura',
    summary:
      'Informações essenciais para casos de trauma agudo, dor torácica ou emergência clínica. Teleatendimentos não substituem pronto-socorro.',
    tags: ['emergência', 'urgência', 'samu', '192', 'bombeiros', '193', 'trauma', 'pronto-socorro'],
    relatedTab: 'patient_records',
    relatedActionLabel: 'Ver Orientações de Cuidado',
    sections: [
      {
        heading: 'Emergência Médica Imediata (SAMU 192 / Corpo de Bombeiros 193)',
        body: 'Em caso de quedas graves com suspeita de fratura, perda súbita de força ou sensibilidade, dor no peito ou falta de ar intensa, acione imediatamente o SAMU (192) ou dirija-se ao pronto-socorro.',
      },
      {
        heading: 'Apoio Emocional Gratuito (CVV — Ligue 188)',
        body: 'Para situações de sofrimento emocional agudo ou crise psíquica, o Centro de Valorização da Vida atende gratuitamente 24 horas por dia pelo telefone 188.',
      },
    ],
  },
];
