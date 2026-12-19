import { AgendaAppointment, AgendaBlockedSlot } from '../types/agenda';
import { addLocalDaysYYYYMMDD, getLocalDateYYYYMMDD } from '../utils/dateUtils';

export const AGENDA_STORAGE_KEY = 'digitalfisio_agenda_demo_v1';

export interface AgendaSeedState {
  appointments: AgendaAppointment[];
  blockedSlots: AgendaBlockedSlot[];
}

export const KNOWN_CLIENTS: { name: string; phone: string; defaultService: string }[] = [
  { name: 'Mariana Costa', phone: '(11) 98412-3309', defaultService: 'Fisioterapia Ortopédica' },
  { name: 'Rafael Nogueira', phone: '(11) 99104-7821', defaultService: 'Reabilitação Pós-Operatória' },
  { name: 'Camila Ferreira', phone: '(11) 97230-4510', defaultService: 'Pilates Clínico Individual' },
  { name: 'Lucas Andrade', phone: '(11) 96588-1904', defaultService: 'Avaliação Biomecânica' },
  { name: 'Beatriz Oliveira', phone: '(11) 98845-2276', defaultService: 'Liberação Miofascial' },
  { name: 'Henrique Almeida', phone: '(11) 99321-6044', defaultService: 'Osteopatia Estrutural' },
  { name: 'Fernanda Ribeiro', phone: '(11) 97619-8832', defaultService: 'Fisioterapia Respiratória' },
  { name: 'Gabriel Martins', phone: '(11) 98107-5128', defaultService: 'Dry Needling & Analgesia' },
  { name: 'Juliana Mendes', phone: '(11) 99740-1463', defaultService: 'Pilates Clínico Individual' },
  { name: 'Thiago Barbosa', phone: '(11) 96954-3081', defaultService: 'Fisioterapia Ortopédica' },
];

/**
 * Gera dados mockados realistas ancorados na data local atual para demonstrar
 * todos os estados na tela: realizados, agendados/confirmados, horários vagos,
 * bloqueio de intervalo e dia vazio (domingo / próxima semana).
 */
export function buildAgendaSeedData(baseDate: Date = new Date()): AgendaSeedState {
  const today = getLocalDateYYYYMMDD(baseDate);
  const minus1 = addLocalDaysYYYYMMDD(-1, baseDate);
  const minus2 = addLocalDaysYYYYMMDD(-2, baseDate);
  const plus1 = addLocalDaysYYYYMMDD(1, baseDate);
  const plus2 = addLocalDaysYYYYMMDD(2, baseDate);
  const plus3 = addLocalDaysYYYYMMDD(3, baseDate);
  const plus4 = addLocalDaysYYYYMMDD(4, baseDate);

  // Calcula domingo da semana atual para garantir sempre um dia vazio demonstrativo
  const dayOfWeek = baseDate.getDay(); // 0 = Dom
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const mondayStr = addLocalDaysYYYYMMDD(diffToMonday, baseDate);
  const tuesdayStr = addLocalDaysYYYYMMDD(diffToMonday + 1, baseDate);
  const wednesdayStr = addLocalDaysYYYYMMDD(diffToMonday + 2, baseDate);
  const thursdayStr = addLocalDaysYYYYMMDD(diffToMonday + 3, baseDate);
  const fridayStr = addLocalDaysYYYYMMDD(diffToMonday + 4, baseDate);
  const saturdayStr = addLocalDaysYYYYMMDD(diffToMonday + 5, baseDate);
  const sundayStr = addLocalDaysYYYYMMDD(diffToMonday + 6, baseDate);

  // Garante que as datas de preenchimento nunca caiam no domingo vazio
  const safeDay = (candidate: string, fallback: string) =>
    candidate === sundayStr ? fallback : candidate;

  const dPrev1 = safeDay(minus1, mondayStr);
  const dPrev2 = safeDay(minus2, tuesdayStr);
  const dNext1 = safeDay(plus1, wednesdayStr);
  const dNext2 = safeDay(plus2, thursdayStr);
  const dNext3 = safeDay(plus3, fridayStr);
  const dNext4 = safeDay(plus4, saturdayStr);

  const appointments: AgendaAppointment[] = [
    // --- HOJE: mistura clara de realizados, agendados, confirmados e horários vagos ---
    {
      id: 'apt-today-08',
      date: today,
      startTime: '08:00',
      endTime: '09:00',
      clientName: 'Beatriz Oliveira',
      clientPhone: '(11) 98845-2276',
      service: 'Liberação Miofascial',
      modality: 'presencial',
      status: 'realizado',
      roomOrAddress: 'Sala 02 — Unidade Jardins',
      durationMinutes: 60,
      sessionValue: 160,
      notes: 'Redução significativa de tensão em trapézio superior e região escapular. Paciente relatou melhora da mobilidade cervical (EVA 6 → 2). Mantida prescrição de alongamentos ativos diários.',
      completedAt: `${today}T09:02:00`,
    },
    {
      id: 'apt-today-09',
      date: today,
      startTime: '09:00',
      endTime: '10:00',
      clientName: 'Rafael Nogueira',
      clientPhone: '(11) 99104-7821',
      service: 'Reabilitação Pós-Operatória',
      modality: 'presencial',
      status: 'realizado',
      roomOrAddress: 'Sala 01 — Ginásio Terapêutico',
      durationMinutes: 60,
      sessionValue: 200,
      notes: '6ª semana pós-LCA. Ganho de flexão para 118° sem derrame articular. Exercícios de cadeia cinética fechada evoluídos com boa estabilidade de joelho direito.',
      completedAt: `${today}T10:05:00`,
    },
    // 10:00 - 11:00 -> Horário vago intencional!
    {
      id: 'apt-today-11',
      date: today,
      startTime: '11:00',
      endTime: '12:00',
      clientName: 'Mariana Costa',
      clientPhone: '(11) 98412-3309',
      service: 'Fisioterapia Ortopédica',
      modality: 'presencial',
      status: 'confirmado',
      roomOrAddress: 'Sala 02 — Unidade Jardins',
      durationMinutes: 60,
      sessionValue: 180,
      notes: 'Retorno de lombalgia crônica. Avaliar resposta aos exercícios de estabilização lombar realizados na semana passada.',
    },
    // 12:00 - 13:00 -> Bloqueado (Almoço)
    // 13:00 - 14:00 -> Horário vago intencional!
    {
      id: 'apt-today-14',
      date: today,
      startTime: '14:00',
      endTime: '15:00',
      clientName: 'Lucas Andrade',
      clientPhone: '(11) 96588-1904',
      service: 'Avaliação Biomecânica',
      modality: 'presencial',
      status: 'agendado',
      roomOrAddress: 'Sala 03 — Estúdio de Análise',
      durationMinutes: 60,
      sessionValue: 240,
      notes: 'Primeira consulta. Corredor amador preparando-se para meia maratona; queixa de dor anterior no joelho esquerdo após 8 km.',
    },
    {
      id: 'apt-today-15',
      date: today,
      startTime: '15:00',
      endTime: '16:00',
      clientName: 'Fernanda Ribeiro',
      clientPhone: '(11) 97619-8832',
      service: 'Fisioterapia Respiratória',
      modality: 'home_care',
      status: 'confirmado',
      roomOrAddress: 'Av. Angélica, 1420 — Higienópolis',
      durationMinutes: 60,
      sessionValue: 210,
      notes: 'Levar inspirômetro de incentivo e oxímetro portátil.',
    },
    // 16:00 - 17:00 -> Horário vago intencional!
    {
      id: 'apt-today-17',
      date: today,
      startTime: '17:00',
      endTime: '18:00',
      clientName: 'Henrique Almeida',
      clientPhone: '(11) 99321-6044',
      service: 'Osteopatia Estrutural',
      modality: 'online',
      status: 'agendado',
      roomOrAddress: 'Teleconsulta Segura Digital Fisio',
      durationMinutes: 60,
      sessionValue: 180,
      notes: 'Orientação ergonômica e revisão da sequência de mobilidade torácica.',
    },
    // 18:00 - 19:00 -> Horário vago intencional!

    // --- OUTROS DIAS DA SEMANA (para enriquecer a visualização Semanal) ---
    {
      id: 'apt-prev1-09',
      date: dPrev1,
      startTime: '09:00',
      endTime: '10:00',
      clientName: 'Camila Ferreira',
      clientPhone: '(11) 97230-4510',
      service: 'Pilates Clínico Individual',
      modality: 'presencial',
      status: 'realizado',
      roomOrAddress: 'Estúdio Pilates',
      durationMinutes: 60,
      sessionValue: 170,
      notes: 'Excelente controle de power house e dissociação de quadril. Sem queixa álgica durante a sessão.',
      completedAt: `${dPrev1}T10:00:00`,
    },
    {
      id: 'apt-prev1-11',
      date: dPrev1,
      startTime: '11:00',
      endTime: '12:00',
      clientName: 'Gabriel Martins',
      clientPhone: '(11) 98107-5128',
      service: 'Dry Needling & Analgesia',
      modality: 'presencial',
      status: 'realizado',
      roomOrAddress: 'Sala 02 — Unidade Jardins',
      durationMinutes: 60,
      sessionValue: 190,
      notes: 'Aplicação em pontos-gatilho de glúteo médio e piriforme. Orientado a manter hidratação e evitar corrida por 24h.',
      completedAt: `${dPrev1}T12:04:00`,
    },
    {
      id: 'apt-prev1-15',
      date: dPrev1,
      startTime: '15:00',
      endTime: '16:00',
      clientName: 'Juliana Mendes',
      clientPhone: '(11) 99740-1463',
      service: 'Pilates Clínico Individual',
      modality: 'presencial',
      status: 'realizado',
      roomOrAddress: 'Estúdio Pilates',
      durationMinutes: 60,
      sessionValue: 170,
      notes: 'Progressão de molas no Reformer com boa simetria bilateral.',
      completedAt: `${dPrev1}T16:00:00`,
    },
    {
      id: 'apt-prev2-10',
      date: dPrev2,
      startTime: '10:00',
      endTime: '11:00',
      clientName: 'Thiago Barbosa',
      clientPhone: '(11) 96954-3081',
      service: 'Fisioterapia Ortopédica',
      modality: 'presencial',
      status: 'realizado',
      roomOrAddress: 'Sala 01 — Ginásio Terapêutico',
      durationMinutes: 60,
      sessionValue: 180,
      notes: 'Tendinopatia patelar em fase de fortalecimento excêntrico. Dor pós-sessão controlada (EVA 2).',
      completedAt: `${dPrev2}T11:00:00`,
    },
    {
      id: 'apt-prev2-14',
      date: dPrev2,
      startTime: '14:00',
      endTime: '15:00',
      clientName: 'Mariana Costa',
      clientPhone: '(11) 98412-3309',
      service: 'Fisioterapia Ortopédica',
      modality: 'presencial',
      status: 'realizado',
      roomOrAddress: 'Sala 02 — Unidade Jardins',
      durationMinutes: 60,
      sessionValue: 180,
      notes: 'Mobilização articular lombar + exercícios de ponte e dead bug assistido.',
      completedAt: `${dPrev2}T15:01:00`,
    },
    {
      id: 'apt-next1-09',
      date: dNext1,
      startTime: '09:00',
      endTime: '10:00',
      clientName: 'Camila Ferreira',
      clientPhone: '(11) 97230-4510',
      service: 'Pilates Clínico Individual',
      modality: 'presencial',
      status: 'confirmado',
      roomOrAddress: 'Estúdio Pilates',
      durationMinutes: 60,
      sessionValue: 170,
    },
    {
      id: 'apt-next1-14',
      date: dNext1,
      startTime: '14:00',
      endTime: '15:00',
      clientName: 'Gabriel Martins',
      clientPhone: '(11) 98107-5128',
      service: 'Fisioterapia Ortopédica',
      modality: 'presencial',
      status: 'agendado',
      roomOrAddress: 'Sala 01 — Ginásio Terapêutico',
      durationMinutes: 60,
      sessionValue: 180,
    },
    {
      id: 'apt-next1-16',
      date: dNext1,
      startTime: '16:00',
      endTime: '17:00',
      clientName: 'Rafael Nogueira',
      clientPhone: '(11) 99104-7821',
      service: 'Reabilitação Pós-Operatória',
      modality: 'presencial',
      status: 'confirmado',
      roomOrAddress: 'Sala 01 — Ginásio Terapêutico',
      durationMinutes: 60,
      sessionValue: 200,
    },
    {
      id: 'apt-next2-10',
      date: dNext2,
      startTime: '10:00',
      endTime: '11:00',
      clientName: 'Juliana Mendes',
      clientPhone: '(11) 99740-1463',
      service: 'Pilates Clínico Individual',
      modality: 'presencial',
      status: 'confirmado',
      roomOrAddress: 'Estúdio Pilates',
      durationMinutes: 60,
      sessionValue: 170,
    },
    {
      id: 'apt-next2-15',
      date: dNext2,
      startTime: '15:00',
      endTime: '16:00',
      clientName: 'Thiago Barbosa',
      clientPhone: '(11) 96954-3081',
      service: 'Avaliação Biomecânica',
      modality: 'presencial',
      status: 'agendado',
      roomOrAddress: 'Sala 03 — Estúdio de Análise',
      durationMinutes: 60,
      sessionValue: 240,
    },
    {
      id: 'apt-next3-08',
      date: dNext3,
      startTime: '08:00',
      endTime: '09:00',
      clientName: 'Beatriz Oliveira',
      clientPhone: '(11) 98845-2276',
      service: 'Liberação Miofascial',
      modality: 'presencial',
      status: 'confirmado',
      roomOrAddress: 'Sala 02 — Unidade Jardins',
      durationMinutes: 60,
      sessionValue: 160,
    },
    {
      id: 'apt-next4-11',
      date: dNext4,
      startTime: '11:00',
      endTime: '12:00',
      clientName: 'Fernanda Ribeiro',
      clientPhone: '(11) 97619-8832',
      service: 'Fisioterapia Respiratória',
      modality: 'home_care',
      status: 'agendado',
      roomOrAddress: 'Av. Angélica, 1420 — Higienópolis',
      durationMinutes: 60,
      sessionValue: 210,
    },
  ];

  // Remove eventuais duplicatas de data+horário caso today colida com offsets
  const uniqueMap = new Map<string, AgendaAppointment>();
  for (const apt of appointments) {
    const key = `${apt.date}|${apt.startTime}`;
    if (!uniqueMap.has(key)) {
      uniqueMap.set(key, apt);
    }
  }

  const blockedSlots: AgendaBlockedSlot[] = [
    {
      id: 'blk-today-lunch',
      date: today,
      startTime: '12:00',
      endTime: '13:00',
      reason: 'Intervalo de almoço',
    },
    {
      id: 'blk-wed-lunch',
      date: wednesdayStr,
      startTime: '12:00',
      endTime: '13:00',
      reason: 'Intervalo de almoço',
    },
    {
      id: 'blk-fri-team',
      date: fridayStr,
      startTime: '12:00',
      endTime: '13:00',
      reason: 'Reunião clínica',
    },
  ].filter((blk, index, arr) =>
    arr.findIndex(item => item.date === blk.date && item.startTime === blk.startTime) === index
  );

  // Evita bloquear um horário já ocupado
  const filteredBlocked = blockedSlots.filter(
    blk => !uniqueMap.has(`${blk.date}|${blk.startTime}`)
  );

  return {
    appointments: Array.from(uniqueMap.values()).sort((a, b) =>
      `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`)
    ),
    blockedSlots: filteredBlocked,
  };
}

export function loadAgendaState(): AgendaSeedState {
  try {
    const raw = window.localStorage.getItem(AGENDA_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AgendaSeedState;
      if (Array.isArray(parsed?.appointments) && Array.isArray(parsed?.blockedSlots)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage errors
  }
  return buildAgendaSeedData();
}

export function saveAgendaState(state: AgendaSeedState): void {
  try {
    window.localStorage.setItem(AGENDA_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function clearAgendaState(): void {
  try {
    window.localStorage.removeItem(AGENDA_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
