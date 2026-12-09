/**
 * Utilitários de formatação de datas e horas no padrão oficial brasileiro (dd/mm/aaaa).
 * Garante compatibilidade sem desvios de fuso horário em strings ISO ou 'aaaa-mm-dd'.
 */

/**
 * Converte data no formato 'aaaa-mm-dd', 'aaaa/mm/dd', ISO timestamp ou Date
 * para o formato brasileiro 'dd/mm/aaaa'.
 */
export function formatDateBR(dateVal?: string | Date | null): string {
  if (!dateVal) return '';

  if (dateVal instanceof Date) {
    if (isNaN(dateVal.getTime())) return '';
    return dateVal.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  }

  const str = String(dateVal).trim();
  if (!str) return '';

  // Se já estiver no formato dd/mm/aaaa
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) {
    return str;
  }

  // Se começar com aaaa-mm-dd ou aaaa/mm/dd (evita desvio de timezone UTC em new Date('YYYY-MM-DD'))
  const isoMatch = str.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/);
  if (isoMatch) {
    const [_, year, month, day] = isoMatch;
    return `${day}/${month}/${year}`;
  }

  // Tenta parse nativo se for formato com timestamp
  try {
    const parsed = new Date(str);
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    }
  } catch {
    // fallback
  }

  return str;
}

/**
 * Converte data e hora para o formato brasileiro 'dd/mm/aaaa às HH:mm'
 * ou 'dd/mm/aaaa às HH:mm:ss'.
 */
export function formatDateTimeBR(dateVal?: string | Date | null, includeSeconds = false): string {
  if (!dateVal) return '';

  try {
    const parsed = typeof dateVal === 'string' ? new Date(dateVal) : dateVal;
    if (!(parsed instanceof Date) || isNaN(parsed.getTime())) {
      return formatDateBR(dateVal);
    }

    const d = parsed.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
    const t = parsed.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
      ...(includeSeconds ? { second: '2-digit' } : {}),
    });

    return `${d} às ${t}`;
  } catch {
    return formatDateBR(dateVal);
  }
}

/**
 * Retorna a data local no formato 'YYYY-MM-DD' sem deslocamento de fuso UTC.
 */
export function getLocalDateYYYYMMDD(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Soma ou subtrai dias em horário local e retorna no formato 'YYYY-MM-DD'.
 */
export function addLocalDaysYYYYMMDD(days: number, from: Date = new Date()): string {
  const copy = new Date(from.getFullYear(), from.getMonth(), from.getDate() + days);
  return getLocalDateYYYYMMDD(copy);
}

/**
 * Faz o parse de uma string 'YYYY-MM-DD' para Date local ao meio-dia (12:00),
 * evitando desvios de fuso horário ou horário de verão (DST).
 */
export function parseLocalYYYYMMDD(dateStr?: string | null): Date | null {
  if (!dateStr) return null;
  const match = String(dateStr).trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(year, month - 1, day, 12, 0, 0);
  if (
    isNaN(dt.getTime()) ||
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null;
  }
  return dt;
}

/**
 * Calcula quantos dias reais do calendário dentro do intervalo [startDateStr, endDateStr]
 * correspondem aos dias da semana selecionados (0 = Domingo .. 6 = Sábado).
 */
export function getPeriodDayStats(
  startDateStr: string,
  endDateStr: string,
  selectedDays: number[]
): {
  totalMatchingDays: number;
  occurrencesByDay: Record<number, number>;
  activeWeekdaysInPeriod: number[];
} {
  const occurrencesByDay: Record<number, number> = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
  const start = parseLocalYYYYMMDD(startDateStr);
  const end = parseLocalYYYYMMDD(endDateStr);
  if (!start || !end || start > end || selectedDays.length === 0) {
    return { totalMatchingDays: 0, occurrencesByDay, activeWeekdaysInPeriod: [] };
  }

  const selectedSet = new Set(selectedDays);
  let totalMatchingDays = 0;

  const cursor = new Date(start.getFullYear(), start.getMonth(), start.getDate(), 12, 0, 0);
  while (cursor <= end) {
    const dow = cursor.getDay();
    if (selectedSet.has(dow)) {
      occurrencesByDay[dow] = (occurrencesByDay[dow] || 0) + 1;
      totalMatchingDays++;
    }
    cursor.setDate(cursor.getDate() + 1);
  }

  const activeWeekdaysInPeriod = selectedDays.filter(d => (occurrencesByDay[d] || 0) > 0);
  return { totalMatchingDays, occurrencesByDay, activeWeekdaysInPeriod };
}

/**
 * Retorna o total de vagas reais (datas disponíveis) representadas por um registro de disponibilidade.
 * Slots por período contam todas as ocorrências do dia da semana entre startDate e endDate;
 * slots semanais contínuos representam 1 horário recorrente.
 */
export function countSlotVagas(slot: {
  dayOfWeek: number;
  startDate?: string;
  endDate?: string;
}): number {
  if (slot.startDate && slot.endDate) {
    const { totalMatchingDays } = getPeriodDayStats(
      slot.startDate,
      slot.endDate,
      [slot.dayOfWeek]
    );
    return totalMatchingDays;
  }
  return 1;
}
