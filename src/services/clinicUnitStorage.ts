import { ClinicUnit, ClinicUnitPhoto } from '../types/clinicUnit';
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
  getDoc,
  getDocs,
  deleteDoc,
} from 'firebase/firestore';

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
  private inMemoryCache: ClinicUnit[] = [];

  constructor() {
    if (!isFirebaseConfigured) {
      this.fetchClinicUnitsFromFirestore().catch(() => {});
    }
  }

  public getClinicUnits(): ClinicUnit[] {
    return this.inMemoryCache;
  }

  public getClinicUnitById(id: string): ClinicUnit | undefined {
    return this.inMemoryCache.find(u => u.id === id);
  }

  public async fetchClinicUnitByIdFromFirestore(id: string): Promise<ClinicUnit | undefined> {
    const cached = this.getClinicUnitById(id);
    if (cached) return cached;
    if (!isFirebaseConfigured || !db) {
      try {
        const res = await apiRequest<{ unit: ClinicUnit }>(`/api/clinic-units/${encodeURIComponent(id)}`);
        if (res?.unit) {
          this.inMemoryCache = [res.unit, ...this.inMemoryCache.filter(u => u.id !== res.unit.id)];
          return res.unit;
        }
      } catch {
        return undefined;
      }
      return undefined;
    }

    try {
      const snap = await getDoc(doc(db, FIRESTORE_COLLECTION, id));
      if (snap.exists()) {
        const unit = snap.data() as ClinicUnit;
        if (!REMOVED_SEED_UNIT_IDS.has(unit.id)) {
          this.inMemoryCache = [unit, ...this.inMemoryCache.filter(u => u.id !== unit.id)];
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
      try {
        const res = await apiRequest<{ units: ClinicUnit[] }>('/api/clinic-units');
        const list = Array.isArray(res?.units) ? res.units : [];
        this.inMemoryCache = list;
        return list;
      } catch (err) {
        console.error('Erro ao carregar unidades de clínica do MySQL:', err);
        return this.inMemoryCache;
      }
    }
    try {
      const colRef = collection(db, FIRESTORE_COLLECTION);
      const snapshot = await getDocs(colRef);
      const remoteUnits: ClinicUnit[] = snapshot.docs
        .map(d => d.data() as ClinicUnit)
        .filter(u => !REMOVED_SEED_UNIT_IDS.has(u.id));
      this.inMemoryCache = remoteUnits;
      return remoteUnits;
    } catch {
      return this.inMemoryCache;
    }
  }

  public async saveClinicUnit(unit: ClinicUnit): Promise<ClinicUnit> {
    const unitToSave: ClinicUnit = stripUndefinedDeep({
      ...unit,
      updatedAt: new Date().toISOString(),
      createdAt: unit.createdAt || new Date().toISOString(),
    });

    if (isFirebaseConfigured && db) {
      try {
        const docRef = doc(db, FIRESTORE_COLLECTION, unitToSave.id);
        await setDoc(docRef, unitToSave);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `${FIRESTORE_COLLECTION}/${unitToSave.id}`);
      }
      this.inMemoryCache = [unitToSave, ...this.inMemoryCache.filter(u => u.id !== unitToSave.id)];
      return unitToSave;
    }

    const res = await apiRequest<{ unit: ClinicUnit }>('/api/clinic-units', {
      method: 'POST',
      body: JSON.stringify(unitToSave),
    });
    const persisted = res.unit || unitToSave;
    this.inMemoryCache = [persisted, ...this.inMemoryCache.filter(u => u.id !== persisted.id)];
    return persisted;
  }

  public async deleteClinicUnit(unitId: string): Promise<void> {
    if (isFirebaseConfigured && db) {
      try {
        const docRef = doc(db, FIRESTORE_COLLECTION, unitId);
        await deleteDoc(docRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `${FIRESTORE_COLLECTION}/${unitId}`);
      }
      this.inMemoryCache = this.inMemoryCache.filter(u => u.id !== unitId);
      return;
    }

    await apiRequest<{ deleted: boolean }>(`/api/clinic-units/${encodeURIComponent(unitId)}`, {
      method: 'DELETE',
    });
    this.inMemoryCache = this.inMemoryCache.filter(u => u.id !== unitId);
  }
}

export const clinicUnitStorage = new ClinicUnitStorageService();
