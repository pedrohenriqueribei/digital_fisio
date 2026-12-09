import { MoodEntry, MoodLevel, MoodConfig } from '../types/mood';
import { getLocalDateYYYYMMDD } from '../utils/dateUtils';
import { apiRequest } from './apiClient';
import {
  db,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
  stripUndefinedDeep,
} from './firebase';
import {
  collection,
  doc,
  setDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  Unsubscribe,
} from 'firebase/firestore';

export const MOOD_LEVELS_CONFIG: Record<MoodLevel, MoodConfig> = {
  5: {
    level: 5,
    label: 'Excelente',
    sublabel: 'Sem dor, alta mobilidade e disposição plena',
    emoji: '✨',
    iconName: 'Laugh',
    color: '#10b981',
    bgColor: 'bg-emerald-50 text-emerald-800',
    borderColor: 'border-emerald-300',
    darkBgColor: 'dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    score: 5,
  },
  4: {
    level: 4,
    label: 'Bem',
    sublabel: 'Desconforto mínimo, boa amplitude de movimento',
    emoji: '😊',
    iconName: 'Smile',
    color: '#0f766e',
    bgColor: 'bg-teal-50 text-teal-800',
    borderColor: 'border-teal-300',
    darkBgColor: 'dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    score: 4,
  },
  3: {
    level: 3,
    label: 'Moderado',
    sublabel: 'Rigidez leve ou fadiga controlada no dia',
    emoji: '😐',
    iconName: 'Meh',
    color: '#0d9488',
    bgColor: 'bg-slate-100 text-slate-800',
    borderColor: 'border-slate-300',
    darkBgColor: 'dark:bg-slate-800/80 dark:text-slate-200 dark:border-slate-700',
    score: 3,
  },
  2: {
    level: 2,
    label: 'Limitado',
    sublabel: 'Dor perceptível ou restrição funcional pontual',
    emoji: '😔',
    iconName: 'Frown',
    color: '#f59e0b',
    bgColor: 'bg-amber-50 text-amber-800',
    borderColor: 'border-amber-300',
    darkBgColor: 'dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    score: 2,
  },
  1: {
    level: 1,
    label: 'Dor Aguda',
    sublabel: 'Dor intensa, travamento ou crise de desconforto',
    emoji: '🌧️',
    iconName: 'CloudRain',
    color: '#ef4444',
    bgColor: 'bg-rose-50 text-rose-800',
    borderColor: 'border-rose-300',
    darkBgColor: 'dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    score: 1,
  },
};

export const COMMON_FEELINGS = [
  'Sem Dor',
  'Com Mobilidade',
  'Recuperado(a)',
  'Energizado(a)',
  'Dor Leve',
  'Rigidez Matinal',
  'Fadiga Muscular',
  'Tensão Cervical/Lombar',
  'Focado(a)',
  'Desconforto Articular',
  'Tensionado(a)',
  'Relaxado(a)',
  'Aliviado(a)',
  'Motivado(a)',
];

export const INFLUENCE_FACTORS = [
  'Fisioterapia / Reabilitação',
  'Treino / Exercício Físico',
  'Sono',
  'Postura / Ergonomia',
  'Alongamento / Yoga',
  'Alimentação & Hidratação',
  'Trabalho / Esforço Repetitivo',
  'Descanso / Recovery',
  'Quiropraxia / Terapia Manual',
  'Estresse Corporal',
];

type MoodListener = (entries: MoodEntry[]) => void;

class MoodTrackerStorage {
  private entriesCache: MoodEntry[] = [];
  private listeners: MoodListener[] = [];
  private unsub: Unsubscribe | null = null;
  private activeUid: string | null = null;

  public startAuthSync(uid: string): void {
    if (!isFirebaseConfigured || !db) {
      this.activeUid = uid;
      apiRequest<{ entries: MoodEntry[] }>('/api/mood-entries')
        .then(res => {
          this.entriesCache = Array.isArray(res.entries) ? res.entries : [];
          this.notify();
        })
        .catch(err => {
          console.error('Erro ao carregar diário do MySQL:', err);
        });
      return;
    }

    if (this.activeUid === uid && this.unsub) return;
    this.stopAuthSync();
    this.activeUid = uid;

    const q = query(collection(db, 'moodEntries'), where('patientId', '==', uid));
    this.unsub = onSnapshot(
      q,
      snapshot => {
        const list: MoodEntry[] = [];
        snapshot.forEach(d => list.push(d.data() as MoodEntry));
        this.entriesCache = list;
        this.notify();
      },
      err => handleFirestoreError(err, OperationType.LIST, 'moodEntries')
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
    this.entriesCache = [];
    this.notify();
  }

  public subscribe(listener: MoodListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  private notify() {
    const all = this.getAllEntries();
    this.listeners.forEach(l => {
      try {
        l(all);
      } catch {
        // ignore isolated subscriber errors
      }
    });
  }

  public getAllEntries(): MoodEntry[] {
    return [...this.entriesCache];
  }

  public getEntriesByPatient(patientId: string): MoodEntry[] {
    if (!patientId) return [];
    return this.entriesCache
      .filter(e => e.patientId === patientId)
      .sort((a, b) => a.date.localeCompare(b.date));
  }

  public getEntryForDate(patientId: string, dateStr: string): MoodEntry | undefined {
    return this.getEntriesByPatient(patientId).find(e => e.date === dateStr);
  }

  public saveEntry(entry: Omit<MoodEntry, 'id' | 'createdAt'> & { id?: string }): MoodEntry {
    const existingIndex = this.entriesCache.findIndex(
      e => (entry.id && e.id === entry.id) || (e.patientId === entry.patientId && e.date === entry.date)
    );

    const now = new Date().toISOString();
    let saved: MoodEntry;

    if (existingIndex >= 0) {
      saved = stripUndefinedDeep({
        ...this.entriesCache[existingIndex],
        ...entry,
        updatedAt: now,
      });
      this.entriesCache = this.entriesCache.map((item, idx) => (idx === existingIndex ? saved : item));
    } else {
      saved = stripUndefinedDeep({
        id: entry.id || `mood_${entry.patientId}_${entry.date}`,
        createdAt: now,
        ...entry,
      });
      this.entriesCache = [...this.entriesCache, saved];
    }

    this.notify();

    if (isFirebaseConfigured && db) {
      setDoc(doc(db, 'moodEntries', saved.id), saved, { merge: true }).catch(err => {
        handleFirestoreError(err, OperationType.WRITE, `moodEntries/${saved.id}`);
      });
    } else {
      apiRequest<{ entry: MoodEntry }>('/api/mood-entries', {
        method: 'POST',
        body: JSON.stringify(saved),
      })
        .then(res => {
          if (res?.entry) {
            this.entriesCache = this.entriesCache.map(e => (e.id === res.entry.id ? res.entry : e));
            this.notify();
          }
        })
        .catch(err => {
          console.error('Erro ao salvar registro de bem-estar no MySQL:', err);
        });
    }

    return saved;
  }

  public deleteEntry(id: string): void {
    const previous = this.entriesCache;
    this.entriesCache = this.entriesCache.filter(e => e.id !== id);
    this.notify();

    if (isFirebaseConfigured && db) {
      deleteDoc(doc(db, 'moodEntries', id)).catch(err => {
        handleFirestoreError(err, OperationType.DELETE, `moodEntries/${id}`);
      });
    } else {
      apiRequest<{ deleted: boolean }>(`/api/mood-entries/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(err => {
        console.error('Erro ao excluir registro do diário no MySQL:', err);
        this.entriesCache = previous;
        this.notify();
      });
    }
  }

  public calculateStreak(patientId: string): number {
    const entries = this.getEntriesByPatient(patientId);
    if (!entries.length) return 0;

    const dates = new Set(entries.map(e => e.date));
    let streak = 0;

    const today = new Date();
    const todayStr = getLocalDateYYYYMMDD(today);
    const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const yesterdayStr = getLocalDateYYYYMMDD(yesterday);

    if (!dates.has(todayStr) && !dates.has(yesterdayStr)) {
      return 0;
    }

    const current = dates.has(todayStr)
      ? new Date(today.getFullYear(), today.getMonth(), today.getDate())
      : yesterday;

    while (true) {
      const str = getLocalDateYYYYMMDD(current);
      if (dates.has(str)) {
        streak++;
        current.setDate(current.getDate() - 1);
      } else {
        break;
      }
    }

    return streak;
  }
}

export const moodTrackerStorage = new MoodTrackerStorage();
