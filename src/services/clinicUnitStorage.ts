import { ClinicUnit, ClinicUnitPhoto } from '../types/clinicUnit';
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
  getDoc,
  getDocs,
  deleteDoc,
} from 'firebase/firestore';

const STORAGE_KEY = 'digitalfisio_clinic_units_v1';
const LEGACY_STORAGE_KEY = 'psiconnect_clinic_units_v1';
const FIRESTORE_COLLECTION = 'clinicUnits';

export const SAMPLE_CLINIC_PHOTOS: ClinicUnitPhoto[] = [
  {
    id: 'sample_fachada_1',
    category: 'fachada',
    url: 'https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?auto=format&fit=crop&w=1000&q=80',
    label: 'Fachada Principal & Entrada Acessível',
    highlightTag: 'Acesso Nível da Rua',
    isCover: true,
  },
  {
    id: 'sample_fachada_2',
    category: 'fachada',
    url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1000&q=80',
    label: 'Edifício Corporativo & Portaria Acessível',
    highlightTag: 'Estacionamento & Elevador',
  },
  {
    id: 'sample_recepcao_1',
    category: 'recepcao',
    url: 'https://images.unsplash.com/photo-1629909613654-28e377c37b09?auto=format&fit=crop&w=1000&q=80',
    label: 'Recepção Acolhedora & Sala de Espera Climatizada',
    highlightTag: 'Conforto & Hidratação',
  },
  {
    id: 'sample_recepcao_2',
    category: 'recepcao',
    url: 'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1000&q=80',
    label: 'Balcão de Check-in Digital e Triagem',
    highlightTag: 'Check-in QR Code',
  },
  {
    id: 'sample_consultorio_1',
    category: 'consultorio',
    url: 'https://images.unsplash.com/photo-1576091160550-2173dba999ef?auto=format&fit=crop&w=1000&q=80',
    label: 'Sala de Fisioterapia, Quiropraxia & Avaliação',
    highlightTag: 'Maca Elétrica & Ergonomia',
  },
  {
    id: 'sample_consultorio_pilates',
    category: 'consultorio',
    url: 'https://images.unsplash.com/photo-1518611012118-696072aa579a?auto=format&fit=crop&w=1000&q=80',
    label: 'Estúdio de Cinesioterapia, Pilates Clínico & Yoga',
    highlightTag: 'Mobilidade & Reeducação Postural',
  },
  {
    id: 'sample_teleconsulta',
    category: 'consultorio',
    url: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?auto=format&fit=crop&w=1000&q=80',
    label: 'Estúdio para Teleconsultoria & Prescrição Online',
    highlightTag: 'Fibra Óptica & Câmera HD',
  },
  {
    id: 'sample_consultorio_recovery',
    category: 'consultorio',
    url: 'https://images.unsplash.com/photo-1571019613454-1cb2f99b2d8b?auto=format&fit=crop&w=1000&q=80',
    label: 'Área de Treinamento Funcional, Fisiologia & Recovery',
    highlightTag: 'Biomecânica & Performance',
  },
  {
    id: 'sample_acessibilidade',
    category: 'outro',
    url: 'https://images.unsplash.com/photo-1584622650111-993a426fbf0a?auto=format&fit=crop&w=1000&q=80',
    label: 'Sanitário Adaptado PCD & Rampa de Acesso',
    highlightTag: 'Norma ABNT NBR 9050',
  },
];

const REMOVED_SEED_UNIT_IDS = new Set([
  'unit_jardins_matriz',
  'unit_alphaville_saude',
  'unit_botafogo_acolhe',
]);

class ClinicUnitStorageService {
  private inMemoryCache: ClinicUnit[] | null = null;

  constructor() {
    try {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  public getClinicUnits(): ClinicUnit[] {
    if (this.inMemoryCache) {
      return this.inMemoryCache;
    }

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          const cleaned = parsed.filter((u: ClinicUnit) => !REMOVED_SEED_UNIT_IDS.has(u.id));
          if (cleaned.length !== parsed.length) {
            this.persistLocally(cleaned);
          }
          this.inMemoryCache = cleaned;
          return cleaned;
        }
      }
    } catch {
      // ignore storage errors
    }

    this.inMemoryCache = [];
    return this.inMemoryCache;
  }

  public getClinicUnitById(id: string): ClinicUnit | undefined {
    const list = this.getClinicUnits();
    return list.find(u => u.id === id);
  }

  public async fetchClinicUnitByIdFromFirestore(id: string): Promise<ClinicUnit | undefined> {
    const cached = this.getClinicUnitById(id);
    if (cached) return cached;
    if (!isFirebaseConfigured || !db) return undefined;
    try {
      const snap = await getDoc(doc(db, FIRESTORE_COLLECTION, id));
      if (snap.exists()) {
        const unit = snap.data() as ClinicUnit;
        if (!REMOVED_SEED_UNIT_IDS.has(unit.id)) {
          const current = this.getClinicUnits();
          const updated = [unit, ...current.filter(u => u.id !== unit.id)];
          this.inMemoryCache = updated;
          this.persistLocally(updated);
          return unit;
        }
      }
    } catch {
      // handled cleanly by caller
    }
    return undefined;
  }

  public async fetchClinicUnitsFromFirestore(): Promise<ClinicUnit[]> {
    if (!isFirebaseConfigured || !db) {
      return this.getClinicUnits();
    }
    try {
      const colRef = collection(db, FIRESTORE_COLLECTION);
      const snapshot = await getDocs(colRef);
      const remoteUnits: ClinicUnit[] = snapshot.docs
        .map(d => d.data() as ClinicUnit)
        .filter(u => !REMOVED_SEED_UNIT_IDS.has(u.id));
      this.inMemoryCache = remoteUnits;
      this.persistLocally(remoteUnits);
      return remoteUnits;
    } catch {
      return this.getClinicUnits();
    }
  }

  public async saveClinicUnit(unit: ClinicUnit): Promise<ClinicUnit> {
    const list = this.getClinicUnits();
    const existingIndex = list.findIndex(u => u.id === unit.id);
    let updatedList: ClinicUnit[];

    const unitToSave: ClinicUnit = stripUndefinedDeep({
      ...unit,
      updatedAt: new Date().toISOString(),
      createdAt: unit.createdAt || new Date().toISOString(),
    });

    if (existingIndex >= 0) {
      updatedList = [...list];
      updatedList[existingIndex] = unitToSave;
    } else {
      updatedList = [unitToSave, ...list];
    }

    this.inMemoryCache = updatedList;
    this.persistLocally(updatedList);

    if (isFirebaseConfigured && db) {
      try {
        const docRef = doc(db, FIRESTORE_COLLECTION, unitToSave.id);
        await setDoc(docRef, unitToSave);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `${FIRESTORE_COLLECTION}/${unitToSave.id}`);
      }
    }

    return unitToSave;
  }

  public async deleteClinicUnit(unitId: string): Promise<void> {
    const list = this.getClinicUnits();
    const updated = list.filter(u => u.id !== unitId);
    this.inMemoryCache = updated;
    this.persistLocally(updated);

    if (isFirebaseConfigured && db) {
      try {
        const docRef = doc(db, FIRESTORE_COLLECTION, unitId);
        await deleteDoc(docRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${FIRESTORE_COLLECTION}/${unitId}`);
      }
    }
  }

  private persistLocally(units: ClinicUnit[]) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(units));
    } catch {
      // ignore quota errors
    }
  }
}

export const clinicUnitStorage = new ClinicUnitStorageService();
