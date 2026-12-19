export type AgendaViewMode = 'day' | 'week';

export type AgendaStatusFilter = 'all' | 'scheduled' | 'open' | 'completed';

export type AgendaAppointmentStatus =
  | 'agendado'
  | 'confirmado'
  | 'realizado'
  | 'cancelado';

export type AgendaModality = 'presencial' | 'home_care' | 'online';

export interface AgendaAppointment {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  clientName: string;
  clientPhone: string;
  service: string;
  modality: AgendaModality;
  status: AgendaAppointmentStatus;
  roomOrAddress?: string;
  notes?: string;
  durationMinutes: number;
  sessionValue?: number;
  completedAt?: string;
  cancelledReason?: string;
}

export interface AgendaBlockedSlot {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  reason: string;
}

export interface AgendaToast {
  id: number;
  message: string;
  tone: 'success' | 'info' | 'warning';
}

export const AGENDA_START_HOUR = 8;
export const AGENDA_END_HOUR = 18; // last slot starts at 18:00 (18:00 - 19:00)

export const AGENDA_HOURS: string[] = Array.from(
  { length: AGENDA_END_HOUR - AGENDA_START_HOUR + 1 },
  (_, idx) => `${String(AGENDA_START_HOUR + idx).padStart(2, '0')}:00`
);

export const addOneHour = (time: string): string => {
  const [hStr, mStr] = time.split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  const next = h + 1;
  return `${String(next).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
};

export const AGENDA_SERVICES: { label: string; duration: number; value: number }[] = [
  { label: 'Fisioterapia Ortopédica', duration: 60, value: 180 },
  { label: 'Avaliação Biomecânica', duration: 60, value: 240 },
  { label: 'Liberação Miofascial', duration: 60, value: 160 },
  { label: 'Pilates Clínico Individual', duration: 60, value: 170 },
  { label: 'Osteopatia Estrutural', duration: 60, value: 220 },
  { label: 'Reabilitação Pós-Operatória', duration: 60, value: 200 },
  { label: 'Dry Needling & Analgesia', duration: 60, value: 190 },
  { label: 'Fisioterapia Respiratória', duration: 60, value: 180 },
];

export const MODALITY_LABELS: Record<AgendaModality, string> = {
  presencial: 'Na clínica',
  home_care: 'Home Care',
  online: 'Teleconsulta',
};

export const STATUS_LABELS: Record<AgendaAppointmentStatus, string> = {
  agendado: 'Aguardando confirmação',
  confirmado: 'Confirmado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
};

export const SHORT_STATUS_LABELS: Record<AgendaAppointmentStatus, string> = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  realizado: 'Realizado',
  cancelado: 'Cancelado',
};

export const BLOCK_REASON_SUGGESTIONS: string[] = [
  'Intervalo de almoço',
  'Reunião clínica',
  'Evolução de prontuários',
  'Compromisso pessoal',
  'Manutenção da sala',
];
