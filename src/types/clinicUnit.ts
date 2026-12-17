export interface ClinicUnitPhoto {
  id: string;
  url: string;
  category: 'fachada' | 'recepcao' | 'consultorio' | 'outro';
  label?: string;
  isCover?: boolean;
  order?: number;
  highlightTag?: string;
  createdAt?: string;
}

export type AccessibilityId =
  | 'rampa'
  | 'elevador'
  | 'banheiro_adaptado'
  | 'piso_tatile'
  | 'portas_largas'
  | 'vagas_reservadas'
  | 'sinalizacao_braille';

export interface AccessibilityOption {
  id: AccessibilityId;
  label: string;
  description: string;
}

export const ACCESSIBILITY_OPTIONS: AccessibilityOption[] = [
  { id: 'rampa', label: 'Rampa de Acesso', description: 'Rampa com inclinação padrão e corrimão contínuo' },
  { id: 'elevador', label: 'Elevador Acessível', description: 'Cabine ampla com botões táteis e avisos sonoros' },
  { id: 'banheiro_adaptado', label: 'Banheiro Adaptado (PCD)', description: 'Barras de apoio, porta larga e sanitário adaptado' },
  { id: 'piso_tatile', label: 'Piso Tátil & Alerta', description: 'Sinalização podotátil na entrada e corredores' },
  { id: 'portas_largas', label: 'Portas Largas (≥ 80cm)', description: 'Passagem desobstruída para cadeiras de rodas e macas' },
  { id: 'vagas_reservadas', label: 'Vagas Reservadas PCD', description: 'Estacionamento com vaga sinalizada em frente à unidade' },
  { id: 'sinalizacao_braille', label: 'Sinalização em Braille', description: 'Placas dos consultórios com leitura em braille' },
];

export type CareTypeId =
  | 'presencial'
  | 'teleconsulta'
  | 'infantil_atipicidades'
  | 'casal_familia'
  | 'grupo'
  | 'plantao_acolhimento';

export interface CareTypeOption {
  id: CareTypeId;
  label: string;
  badge: string;
  description: string;
}

export const CARE_TYPE_OPTIONS: CareTypeOption[] = [
  { id: 'presencial', label: 'Atendimento Presencial & Consultório', badge: 'Presencial', description: 'Salas equipadas com macas elétricas, avaliação postural e recursos eletrotermofototerápicos' },
  { id: 'teleconsulta', label: 'Salas para Teleatendimento / Teleconsultoria', badge: 'Teleatendimento', description: 'Espaço reservado com iluminação ampla para orientação de exercícios, postura e nutrição online' },
  { id: 'infantil_atipicidades', label: 'Reabilitação Pediátrica & Neurodesenvolvimento', badge: 'Pediátrico / Neuro', description: 'Tatames, integração sensorial, terapia ocupacional e fonoaudiologia especializada' },
  { id: 'casal_familia', label: 'Estúdio de Pilates, Yoga & Cinesioterapia', badge: 'Pilates & Yoga', description: 'Equipamentos de Pilates clínico, barras, tapetes e ambiente para mobilidade e respiração' },
  { id: 'grupo', label: 'Treinamento Funcional & Grupos Terapêuticos', badge: 'Performance & Grupos', description: 'Área para treinamento de força, recuperação esportiva e avaliação física' },
  { id: 'plantao_acolhimento', label: 'Pronto Atendimento de Dor Aguda & Recovery', badge: 'Alívio & Recovery', description: 'Atendimento rápido para travamentos agudos de coluna, quiropraxia, osteopatia e liberação miofascial' },
];

export interface ClinicUnit {
  id: string;
  // 1. Dados Jurídicos e Regulatórios
  cnpj: string; // Máscara 99.999.999/9999-99
  tradeName: string; // Nome Fantasia
  legalName: string; // Razão Social
  cnesNumber?: string; // Número do CNES (opcional/obrigatório conforme regra)
  technicalLeadName: string; // Profissional Responsável Técnico - Nome
  technicalLeadCrp: string; // Registro do Responsável Técnico (CREFITO/CREF/CRN/CRFa)

  // 2. Contato e Mídias
  landlinePhone?: string; // Telefone Fixo (com máscara)
  receptionWhatsapp?: string; // WhatsApp da Recepção (com máscara)
  institutionalEmail?: string; // E-mail Institucional
  photos: ClinicUnitPhoto[]; // Fotos da Unidade (fachada, recepção, consultórios)

  // 3. Endereço Completo
  zipCode: string; // CEP (com busca automática por API/ViaCEP)
  street: string; // Logradouro
  number: string; // Número
  complement?: string; // Complemento
  neighborhood: string; // Bairro
  city: string; // Cidade
  state: string; // UF
  coordinates?: {
    lat: number;
    lng: number;
  };

  // 4. Estrutura e Operação
  operatingHours: string; // Horário de Funcionamento (ex: Seg a Sex das 08h às 20h)
  accessibilityItems: string[]; // Itens de Acessibilidade (rampa, elevador, banheiro adaptado...)
  serviceTypes: string[]; // Tipos de Atendimento (Presencial, Salas para Teleconsulta, Infantil/Atipicidades...)
  guestWifiName?: string; // Nome opcional da rede Wi-Fi para visitantes (sem senha fixa hardcoded)
  guestWifiNote?: string; // Orientação para obter acesso Wi-Fi na recepção

  isActive?: boolean;
  createdByUserId?: string;
  createdAt: string;
  updatedAt: string;
}
