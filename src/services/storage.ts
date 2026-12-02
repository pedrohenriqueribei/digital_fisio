import {
  User,
  UserRole,
  CareCategory,
  ProfessionalType,
  AvailabilitySlot,
  Appointment,
  MedicalRecord,
  ChatMessage,
  PatientMatchingProfile,
  ProfessionalMatchingProfile,
  PatientTestimonial,
  PublicProfessional,
  MatchingProfile,
  PatientInvite,
  ClinicCheckin,
  isProfessionalRole,
  resolveProfessionalType,
  resolveCareCategory,
} from '../types';
import {
  db,
  auth,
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
  updateDoc,
  onSnapshot,
  query,
  where,
  runTransaction,
  Unsubscribe,
} from 'firebase/firestore';

const STORAGE_KEYS = {
  USERS: 'digitalfisio_users_v1',
  PUBLIC_PROFS: 'digitalfisio_public_profs_v1',
  CURRENT_USER: 'digitalfisio_current_user_v1',
  SLOTS: 'digitalfisio_slots_v1',
  APPOINTMENTS: 'digitalfisio_appointments_v1',
  RECORDS: 'digitalfisio_medical_records_v1',
  CHAT: 'digitalfisio_chat_messages_v1',
  TESTIMONIALS: 'digitalfisio_testimonials_v1',
  INVITES: 'digitalfisio_invites_v1',
  CHECKINS: 'digitalfisio_checkins_v1',
  MATCHING_PROFILES: 'digitalfisio_matching_profiles_v1',
};

const LEGACY_KEYS = [
  'serpsi_users_v2',
  'serpsi_current_user_v2',
  'serpsi_slots_v1',
  'serpsi_appointments_v1',
  'serpsi_medical_records_v1',
  'serpsi_chat_messages_v1',
];

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function sanitizeUserForSession(user: User): User {
  const copy = { ...user } as User & { passwordHash?: unknown };
  delete copy.passwordHash;
  return copy;
}

function buildPublicProfessionalPayload(user: User): PublicProfessional | null {
  if (!isProfessionalRole(user.role)) return null;
  const profType: ProfessionalType = resolveProfessionalType(user.professionalType || user.role);
  const publicRole = (user.role === 'patient' ? profType : user.role) as Exclude<UserRole, 'patient'>;

  return stripUndefinedDeep({
    id: user.id,
    name: user.name,
    role: publicRole,
    professionalType: profType,
    careCategory: user.careCategory || resolveCareCategory(profType),
    crp: user.crp,
    registrationNumber: user.registrationNumber,
    ministryOrChurch: user.ministryOrChurch,
    bio: user.bio,
    hourlyRate: user.hourlyRate,
    sessionDuration: user.sessionDuration,
    approaches: user.approaches,
    formations: user.formations,
    specializations: user.specializations,
    clinicalTags: user.clinicalTags,
    avatar: user.avatar,
    city: user.city,
    state: user.state,
    defaultMeetingType: user.defaultMeetingType,
    externalMeetingUrl: user.externalMeetingUrl,
    professionalProfile: user.professionalProfile,
    isAcceptingNewPatients: user.isAcceptingNewPatients,
    clinicUnitId: user.clinicUnitId,
    galleryPhotos: user.galleryPhotos,
    professionalReferences: user.professionalReferences,
    onlineTools: user.onlineTools,
    customOnlineTools: user.customOnlineTools,
    inPersonLocation: user.inPersonLocation,
    verifiedAt: user.verifiedAt,
    joinedAt: user.joinedAt,
  });
}

function mapPublicProfessionalToUser(pub: PublicProfessional): User {
  return {
    id: pub.id,
    name: pub.name,
    email: '',
    role: pub.role,
    professionalType: pub.professionalType,
    careCategory: pub.careCategory,
    crp: pub.crp,
    registrationNumber: pub.registrationNumber,
    ministryOrChurch: pub.ministryOrChurch,
    bio: pub.bio,
    hourlyRate: pub.hourlyRate,
    sessionDuration: pub.sessionDuration,
    approaches: pub.approaches,
    formations: pub.formations,
    specializations: pub.specializations,
    clinicalTags: pub.clinicalTags,
    avatar: pub.avatar,
    city: pub.city,
    state: pub.state,
    defaultMeetingType: pub.defaultMeetingType,
    externalMeetingUrl: pub.externalMeetingUrl,
    professionalProfile: pub.professionalProfile,
    isAcceptingNewPatients: pub.isAcceptingNewPatients,
    clinicUnitId: pub.clinicUnitId,
    galleryPhotos: pub.galleryPhotos,
    professionalReferences: pub.professionalReferences,
    onlineTools: pub.onlineTools,
    customOnlineTools: pub.customOnlineTools,
    inPersonLocation: pub.inPersonLocation,
    verifiedAt: pub.verifiedAt,
    joinedAt: pub.joinedAt,
    verificationStatus: 'approved',
  };
}

function getInitialsLabel(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Paciente';
  if (parts.length === 1) return `${parts[0].charAt(0).toUpperCase()}.`;
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

class StorageService {
  private usersCache: User[] = [];
  private publicProfessionalsCache: PublicProfessional[] = [];
  private matchingProfilesCache: MatchingProfile[] = [];
  private slotsCache: AvailabilitySlot[] = [];
  private appointmentsCache: Appointment[] = [];
  private recordsCache: MedicalRecord[] = [];
  private messagesCache: ChatMessage[] = [];
  private testimonialsCache: PatientTestimonial[] = [];
  private invitesCache: PatientInvite[] = [];
  private checkinsCache: ClinicCheckin[] = [];

  private listeners: Set<() => void> = new Set();
  private publicUnsubs: Unsubscribe[] = [];
  private authUnsubs: Unsubscribe[] = [];
  private activeAuthUid: string | null = null;
  private usersLoaded = false;

  constructor() {
    try {
      LEGACY_KEYS.forEach(k => localStorage.removeItem(k));

      const storedUser = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (storedUser) {
        const parsed = JSON.parse(storedUser) as Partial<User> & { passwordHash?: unknown };
        if (!parsed?.id) {
          localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        } else if ('passwordHash' in parsed) {
          delete parsed.passwordHash;
          localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(parsed));
        }
      }
    } catch {
      // ignore storage availability errors
    }

    if (isFirebaseConfigured) {
      this.initPublicCatalogSync();
    } else {
      this.loadLocalCatalogCaches();
    }
  }

  private loadLocalCatalogCaches(): void {
    this.publicProfessionalsCache = readLocalJson<PublicProfessional[]>(STORAGE_KEYS.PUBLIC_PROFS, []);
    this.slotsCache = readLocalJson<AvailabilitySlot[]>(STORAGE_KEYS.SLOTS, []);
    this.testimonialsCache = readLocalJson<PatientTestimonial[]>(STORAGE_KEYS.TESTIMONIALS, []);
    this.usersCache = readLocalJson<User[]>(STORAGE_KEYS.USERS, []).map(sanitizeUserForSession);
    this.matchingProfilesCache = readLocalJson<MatchingProfile[]>(STORAGE_KEYS.MATCHING_PROFILES, []);
    this.appointmentsCache = readLocalJson<Appointment[]>(STORAGE_KEYS.APPOINTMENTS, []);
    this.recordsCache = readLocalJson<MedicalRecord[]>(STORAGE_KEYS.RECORDS, []);
    this.messagesCache = readLocalJson<ChatMessage[]>(STORAGE_KEYS.CHAT, []);
    this.invitesCache = readLocalJson<PatientInvite[]>(STORAGE_KEYS.INVITES, []);
    this.checkinsCache = readLocalJson<ClinicCheckin[]>(STORAGE_KEYS.CHECKINS, []);
    this.usersLoaded = true;
  }

  private initPublicCatalogSync(): void {
    if (!isFirebaseConfigured || !db) return;
    try {
      this.publicUnsubs.push(
        onSnapshot(
          collection(db, 'publicProfessionals'),
          snapshot => {
            const list: PublicProfessional[] = [];
            snapshot.forEach(d => list.push(d.data() as PublicProfessional));
            this.publicProfessionalsCache = list;
            this.notifyListeners();
          },
          () => {}
        )
      );

      this.publicUnsubs.push(
        onSnapshot(
          collection(db, 'slots'),
          snapshot => {
            const list: AvailabilitySlot[] = [];
            snapshot.forEach(d => list.push(d.data() as AvailabilitySlot));
            this.slotsCache = list;
            this.notifyListeners();
          },
          () => {}
        )
      );

      this.publicUnsubs.push(
        onSnapshot(
          collection(db, 'testimonials'),
          snapshot => {
            const list: PatientTestimonial[] = [];
            snapshot.forEach(d => list.push(d.data() as PatientTestimonial));
            this.testimonialsCache = list;
            this.notifyListeners();
          },
          () => {}
        )
      );
    } catch {
      // Ignore boot sync errors in offline mode
    }
  }

  public startAuthSync(uid: string, role: UserRole, isAdmin = false): void {
    if (!isFirebaseConfigured || !db) {
      this.activeAuthUid = uid;
      this.loadLocalCatalogCaches();
      this.notifyListeners();
      return;
    }

    if (this.activeAuthUid === uid && this.authUnsubs.length > 0) {
      return;
    }
    this.stopAuthSync();
    this.activeAuthUid = uid;

    const isProf = isProfessionalRole(role);

    if (isAdmin) {
      this.authUnsubs.push(
        onSnapshot(
          collection(db, 'users'),
          snapshot => {
            const list: User[] = [];
            snapshot.forEach(d => list.push(sanitizeUserForSession(d.data() as User)));
            this.usersCache = list;
            this.usersLoaded = true;
            this.notifyListeners();
          },
          err => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
    } else {
      this.authUnsubs.push(
        onSnapshot(
          doc(db, 'users', uid),
          snap => {
            if (snap.exists()) {
              const userObj = sanitizeUserForSession(snap.data() as User);
              this.usersCache = [userObj, ...this.usersCache.filter(u => u.id !== userObj.id)];
              this.usersLoaded = true;
              this.notifyListeners();
            }
          },
          err => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
        )
      );
    }

    const aptQuery = isAdmin
      ? collection(db, 'appointments')
      : isProf
      ? query(collection(db, 'appointments'), where('psychologistId', '==', uid))
      : query(collection(db, 'appointments'), where('patientId', '==', uid));

    this.authUnsubs.push(
      onSnapshot(
        aptQuery,
        snapshot => {
          const list: Appointment[] = [];
          snapshot.forEach(d => list.push(d.data() as Appointment));
          this.appointmentsCache = list;
          this.notifyListeners();
        },
        err => handleFirestoreError(err, OperationType.LIST, 'appointments')
      )
    );

    if (isProf || isAdmin) {
      const recQuery = isAdmin
        ? collection(db, 'medicalRecords')
        : query(collection(db, 'medicalRecords'), where('psychologistId', '==', uid));

      this.authUnsubs.push(
        onSnapshot(
          recQuery,
          snapshot => {
            const list: MedicalRecord[] = [];
            snapshot.forEach(d => list.push(d.data() as MedicalRecord));
            this.recordsCache = list;
            this.notifyListeners();
          },
          err => handleFirestoreError(err, OperationType.LIST, 'medicalRecords')
        )
      );

      this.authUnsubs.push(
        onSnapshot(
          collection(db, 'matchingProfiles'),
          snapshot => {
            const list: MatchingProfile[] = [];
            snapshot.forEach(d => list.push(d.data() as MatchingProfile));
            this.matchingProfilesCache = list;
            this.notifyListeners();
          },
          err => handleFirestoreError(err, OperationType.LIST, 'matchingProfiles')
        )
      );

      const checkinQuery = isAdmin
        ? collection(db, 'clinicCheckins')
        : query(collection(db, 'clinicCheckins'), where('unitOwnerId', '==', uid));
      this.authUnsubs.push(
        onSnapshot(
          checkinQuery,
          snapshot => {
            const list: ClinicCheckin[] = [];
            snapshot.forEach(d => list.push(d.data() as ClinicCheckin));
            this.checkinsCache = list;
            this.notifyListeners();
          },
          () => {}
        )
      );
    } else {
      this.authUnsubs.push(
        onSnapshot(
          doc(db, 'matchingProfiles', uid),
          snap => {
            if (snap.exists()) {
              const mp = snap.data() as MatchingProfile;
              this.matchingProfilesCache = [mp];
              this.notifyListeners();
            }
          },
          () => {}
        )
      );
    }

    const inviteQuery = isAdmin
      ? collection(db, 'patientInvites')
      : isProf
      ? query(collection(db, 'patientInvites'), where('professionalId', '==', uid))
      : query(collection(db, 'patientInvites'), where('patientId', '==', uid));

    this.authUnsubs.push(
      onSnapshot(
        inviteQuery,
        snapshot => {
          const list: PatientInvite[] = [];
          snapshot.forEach(d => list.push(d.data() as PatientInvite));
          this.invitesCache = list;
          this.notifyListeners();
        },
        err => handleFirestoreError(err, OperationType.LIST, 'patientInvites')
      )
    );
  }

  public stopAuthSync(): void {
    this.authUnsubs.forEach(u => {
      try {
        u();
      } catch {
        // ignore unsubscribe errors
      }
    });
    this.authUnsubs = [];
    this.activeAuthUid = null;
    if (isFirebaseConfigured) {
      this.usersCache = [];
      this.matchingProfilesCache = [];
      this.appointmentsCache = [];
      this.recordsCache = [];
      this.messagesCache = [];
      this.invitesCache = [];
      this.checkinsCache = [];
      this.usersLoaded = false;
    }
    this.notifyListeners();
  }

  private notifyListeners(): void {
    this.listeners.forEach(cb => {
      try {
        cb();
      } catch {
        // ignore isolated subscriber errors
      }
    });
  }

  subscribe(callback: () => void): () => void {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  }

  isUsersLoaded(): boolean {
    return this.usersLoaded;
  }

  // --- Auth & Users ---
  getUsers(): User[] {
    return this.usersCache;
  }

  getLocalUserByEmail(email: string): User | undefined {
    const normalized = email.trim().toLowerCase();
    return this.usersCache.find(u => u.email.trim().toLowerCase() === normalized);
  }

  getUserById(uid: string): User | undefined {
    const privateUser = this.usersCache.find(u => u.id === uid);
    if (privateUser) return privateUser;
    const pub = this.publicProfessionalsCache.find(p => p.id === uid);
    return pub ? mapPublicProfessionalToUser(pub) : undefined;
  }

  async fetchUserByIdFromFirestore(uid: string): Promise<User | null> {
    const cachedPrivate = this.usersCache.find(u => u.id === uid);
    if (cachedPrivate) return cachedPrivate;
    if (!isFirebaseConfigured || !db) return null;
    try {
      const snap = await getDoc(doc(db, 'users', uid));
      if (snap.exists()) {
        const user = sanitizeUserForSession(snap.data() as User);
        this.usersCache = [user, ...this.usersCache.filter(u => u.id !== user.id)];
        this.usersLoaded = true;
        this.notifyListeners();
        return user;
      }
      return null;
    } catch {
      return null;
    }
  }

  async fetchPublicProfessionalById(uid: string): Promise<User | null> {
    const cached = this.publicProfessionalsCache.find(p => p.id === uid);
    if (cached) return mapPublicProfessionalToUser(cached);
    if (!isFirebaseConfigured || !db) return null;
    try {
      const snap = await getDoc(doc(db, 'publicProfessionals', uid));
      if (snap.exists()) {
        const pub = snap.data() as PublicProfessional;
        this.publicProfessionalsCache = [pub, ...this.publicProfessionalsCache.filter(p => p.id !== pub.id)];
        this.notifyListeners();
        return mapPublicProfessionalToUser(pub);
      }
      return null;
    } catch {
      return null;
    }
  }

  async saveUserToFirestore(user: User): Promise<void> {
    const sanitized = sanitizeUserForSession(user);
    this.usersCache = [sanitized, ...this.usersCache.filter(u => u.id !== sanitized.id)];

    if (isProfessionalRole(sanitized.role)) {
      const pub = buildPublicProfessionalPayload(sanitized);
      if (pub) {
        this.publicProfessionalsCache = [pub, ...this.publicProfessionalsCache.filter(p => p.id !== pub.id)];
      }
    }

    if (sanitized.role === 'patient' && sanitized.patientProfile) {
      const mp: MatchingProfile = {
        id: sanitized.id,
        patientId: sanitized.id,
        displayInitials: getInitialsLabel(sanitized.name),
        patientProfile: sanitized.patientProfile,
        updatedAt: sanitized.patientProfile.completedAt || new Date().toISOString(),
      };
      this.matchingProfilesCache = [mp, ...this.matchingProfilesCache.filter(m => m.id !== mp.id)];
    }

    if (!isFirebaseConfigured || !db) {
      writeLocalJson(STORAGE_KEYS.USERS, this.usersCache);
      writeLocalJson(STORAGE_KEYS.PUBLIC_PROFS, this.publicProfessionalsCache);
      writeLocalJson(STORAGE_KEYS.MATCHING_PROFILES, this.matchingProfilesCache);
      this.notifyListeners();
      return;
    }

    const path = `users/${sanitized.id}`;
    try {
      const cleanData = stripUndefinedDeep(sanitized);
      await setDoc(doc(db, 'users', sanitized.id), cleanData, { merge: true });

      if (isProfessionalRole(sanitized.role)) {
        const pub = buildPublicProfessionalPayload(sanitized);
        if (pub) {
          await setDoc(doc(db, 'publicProfessionals', sanitized.id), pub, { merge: true });
        }
      }

      if (sanitized.role === 'patient' && sanitized.patientProfile) {
        const mp: MatchingProfile = {
          id: sanitized.id,
          patientId: sanitized.id,
          displayInitials: getInitialsLabel(sanitized.name),
          patientProfile: sanitized.patientProfile,
          updatedAt: sanitized.patientProfile.completedAt || new Date().toISOString(),
        };
        await setDoc(doc(db, 'matchingProfiles', sanitized.id), stripUndefinedDeep(mp), { merge: true });
      }

      this.notifyListeners();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }

  updateUser(updated: User): void {
    const sanitized = sanitizeUserForSession(updated);
    const existsInCache = this.usersCache.some(u => u.id === sanitized.id);
    this.usersCache = existsInCache
      ? this.usersCache.map(u => (u.id === sanitized.id ? sanitized : u))
      : [sanitized, ...this.usersCache];

    const currentUser = this.getCurrentUser();
    if (currentUser && currentUser.id === sanitized.id) {
      this.setCurrentUser(sanitized);
    }

    if (isProfessionalRole(sanitized.role)) {
      const pub = buildPublicProfessionalPayload(sanitized);
      if (pub) {
        this.publicProfessionalsCache = [pub, ...this.publicProfessionalsCache.filter(p => p.id !== pub.id)];
      }
    }

    if (sanitized.role === 'patient' && sanitized.patientProfile) {
      const mp: MatchingProfile = {
        id: sanitized.id,
        patientId: sanitized.id,
        displayInitials: getInitialsLabel(sanitized.name),
        patientProfile: sanitized.patientProfile,
        updatedAt: sanitized.patientProfile.completedAt || new Date().toISOString(),
      };
      this.matchingProfilesCache = [mp, ...this.matchingProfilesCache.filter(m => m.id !== mp.id)];
    }

    this.notifyListeners();

    if (!isFirebaseConfigured || !db) {
      writeLocalJson(STORAGE_KEYS.USERS, this.usersCache);
      writeLocalJson(STORAGE_KEYS.PUBLIC_PROFS, this.publicProfessionalsCache);
      writeLocalJson(STORAGE_KEYS.MATCHING_PROFILES, this.matchingProfilesCache);
      return;
    }

    const path = `users/${sanitized.id}`;
    const cleanData = stripUndefinedDeep(sanitized);
    setDoc(doc(db, 'users', sanitized.id), cleanData, { merge: true }).catch(error => {
      handleFirestoreError(error, OperationType.UPDATE, path);
    });

    if (isProfessionalRole(sanitized.role)) {
      const pub = buildPublicProfessionalPayload(sanitized);
      if (pub) {
        setDoc(doc(db, 'publicProfessionals', sanitized.id), pub, { merge: true }).catch(error => {
          handleFirestoreError(error, OperationType.WRITE, `publicProfessionals/${sanitized.id}`);
        });
      }
    }

    if (sanitized.role === 'patient' && sanitized.patientProfile) {
      const mp: MatchingProfile = {
        id: sanitized.id,
        patientId: sanitized.id,
        displayInitials: getInitialsLabel(sanitized.name),
        patientProfile: sanitized.patientProfile,
        updatedAt: sanitized.patientProfile.completedAt || new Date().toISOString(),
      };
      setDoc(doc(db, 'matchingProfiles', sanitized.id), stripUndefinedDeep(mp), { merge: true }).catch(error => {
        handleFirestoreError(error, OperationType.WRITE, `matchingProfiles/${sanitized.id}`);
      });
    }
  }

  async fetchPendingProfessionalsForAdmin(): Promise<User[]> {
    if (!isFirebaseConfigured || !db) {
      return this.usersCache.filter(u => u.verificationStatus === 'pending');
    }
    try {
      const q = query(collection(db, 'users'), where('verificationStatus', '==', 'pending'));
      const snap = await getDocs(q);
      return snap.docs.map(d => sanitizeUserForSession(d.data() as User));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'users');
    }
  }

  async approveProfessionalVerification(targetUser: User, adminUid: string): Promise<User> {
    const promotedType = resolveProfessionalType(targetUser.requestedRole || targetUser.professionalType);
    const now = new Date().toISOString();
    const updated: User = sanitizeUserForSession({
      ...targetUser,
      role: promotedType,
      professionalType: promotedType,
      careCategory: resolveCareCategory(promotedType),
      verificationStatus: 'approved',
      verifiedAt: now,
      verifiedBy: adminUid,
      verificationRejectionReason: undefined,
    });

    const pub = buildPublicProfessionalPayload(updated);
    if (pub) {
      this.publicProfessionalsCache = [pub, ...this.publicProfessionalsCache.filter(p => p.id !== pub.id)];
    }
    this.usersCache = [updated, ...this.usersCache.filter(u => u.id !== updated.id)];

    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'users', updated.id), stripUndefinedDeep(updated), { merge: true });
      if (pub) {
        await setDoc(doc(db, 'publicProfessionals', updated.id), pub, { merge: true });
      }
    } else {
      writeLocalJson(STORAGE_KEYS.USERS, this.usersCache);
      writeLocalJson(STORAGE_KEYS.PUBLIC_PROFS, this.publicProfessionalsCache);
    }

    this.notifyListeners();
    return updated;
  }

  async rejectProfessionalVerification(targetUser: User, adminUid: string, reason: string): Promise<User> {
    const updated: User = sanitizeUserForSession({
      ...targetUser,
      role: 'patient',
      verificationStatus: 'rejected',
      verifiedAt: new Date().toISOString(),
      verifiedBy: adminUid,
      verificationRejectionReason: reason.trim() || 'Registro profissional não validado.',
    });
    this.usersCache = [updated, ...this.usersCache.filter(u => u.id !== updated.id)];

    if (isFirebaseConfigured && db) {
      await setDoc(doc(db, 'users', updated.id), stripUndefinedDeep(updated), { merge: true });
    } else {
      writeLocalJson(STORAGE_KEYS.USERS, this.usersCache);
    }

    this.notifyListeners();
    return updated;
  }

  getCurrentUser(): User | null {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
      if (!stored) return null;
      const parsed = sanitizeUserForSession(JSON.parse(stored) as User);
      if (!parsed?.id) {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  setCurrentUser(user: User | null): void {
    if (user) {
      try {
        localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(sanitizeUserForSession(user)));
      } catch {
        // ignore
      }
    } else {
      try {
        localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      } catch {
        // ignore
      }
    }
  }

  getProfessionals(careCategory?: CareCategory, professionalType?: string): User[] {
    let list = this.publicProfessionalsCache.map(mapPublicProfessionalToUser);
    if (careCategory) {
      list = list.filter(u => u.careCategory === careCategory);
    }
    if (professionalType && professionalType !== 'all') {
      list = list.filter(u => u.professionalType === professionalType || u.role === professionalType);
    }
    return list;
  }

  getPsychologists(): User[] {
    return this.getProfessionals();
  }

  getAllPatients(): User[] {
    const byId = new Map<string, User>();

    this.appointmentsCache.forEach(apt => {
      if (!byId.has(apt.patientId)) {
        byId.set(apt.patientId, {
          id: apt.patientId,
          name: apt.patientName,
          email: apt.patientEmail,
          phone: apt.patientPhone,
          role: 'patient',
          joinedAt: apt.createdAt,
        });
      }
    });

    this.matchingProfilesCache.forEach(mp => {
      const existing = byId.get(mp.patientId);
      if (existing) {
        existing.patientProfile = mp.patientProfile;
      } else {
        byId.set(mp.patientId, {
          id: mp.patientId,
          name: mp.displayInitials,
          email: '',
          role: 'patient',
          patientProfile: mp.patientProfile,
          joinedAt: mp.updatedAt,
        });
      }
    });

    return Array.from(byId.values());
  }

  savePatientMatchingProfile(patientId: string, profile: PatientMatchingProfile): User | null {
    const user = this.usersCache.find(u => u.id === patientId) || this.getCurrentUser();
    if (!user || user.id !== patientId) return null;
    const updatedUser: User = {
      ...user,
      patientProfile: profile,
    };
    this.updateUser(updatedUser);
    return updatedUser;
  }

  saveProfessionalMatchingProfile(profId: string, profile: ProfessionalMatchingProfile): User | null {
    const user = this.usersCache.find(u => u.id === profId) || this.getCurrentUser();
    if (!user || user.id !== profId) return null;
    const updatedUser: User = {
      ...user,
      professionalProfile: profile,
      isAcceptingNewPatients:
        typeof profile.acceptsNewMatchedPatients === 'boolean'
          ? profile.acceptsNewMatchedPatients
          : user.isAcceptingNewPatients ?? true,
    };
    this.updateUser(updatedUser);
    return updatedUser;
  }

  updateProfessionalAvailabilityStatus(profId: string, isAccepting: boolean): User | null {
    const user = this.usersCache.find(u => u.id === profId) || this.getCurrentUser();
    if (!user || user.id !== profId) return null;
    const updatedProfile: ProfessionalMatchingProfile = {
      ageGroup: user.professionalProfile?.ageGroup || '36-50',
      affinityTags: user.professionalProfile?.affinityTags || user.clinicalTags || [],
      ...user.professionalProfile,
      acceptsNewMatchedPatients: isAccepting,
      updatedAt: new Date().toISOString(),
    };
    const updatedUser: User = {
      ...user,
      isAcceptingNewPatients: isAccepting,
      professionalProfile: updatedProfile,
    };
    this.updateUser(updatedUser);
    return updatedUser;
  }

  // --- Disponibilidade e Horários ---
  getAvailabilitySlots(psychologistId?: string): AvailabilitySlot[] {
    const all = this.slotsCache;
    if (!psychologistId) return all;
    return all.filter(s => s.psychologistId === psychologistId);
  }

  addAvailabilitySlot(slot: Omit<AvailabilitySlot, 'id'>): AvailabilitySlot {
    const newSlot: AvailabilitySlot = {
      ...slot,
      id: 'slot_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 5),
    };
    this.slotsCache = [...this.slotsCache, newSlot];
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      const path = `slots/${newSlot.id}`;
      setDoc(doc(db, 'slots', newSlot.id), stripUndefinedDeep(newSlot)).catch(err => {
        handleFirestoreError(err, OperationType.CREATE, path);
      });
    } else {
      writeLocalJson(STORAGE_KEYS.SLOTS, this.slotsCache);
    }

    return newSlot;
  }

  addAvailabilitySlotsBatch(newSlotsData: Omit<AvailabilitySlot, 'id'>[]): AvailabilitySlot[] {
    if (newSlotsData.length === 0) return [];
    const createdList: AvailabilitySlot[] = [];

    newSlotsData.forEach((slot, index) => {
      const newSlot: AvailabilitySlot = {
        ...slot,
        id: 'slot_' + Date.now().toString(36) + '_' + index + '_' + Math.random().toString(36).substring(2, 5),
      };
      createdList.push(newSlot);
      this.slotsCache.push(newSlot);

      if (isFirebaseConfigured && db) {
        const path = `slots/${newSlot.id}`;
        setDoc(doc(db, 'slots', newSlot.id), stripUndefinedDeep(newSlot)).catch(err => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      }
    });

    if (!isFirebaseConfigured || !db) {
      writeLocalJson(STORAGE_KEYS.SLOTS, this.slotsCache);
    }

    this.notifyListeners();
    return createdList;
  }

  removeAvailabilitySlot(slotId: string): void {
    this.slotsCache = this.slotsCache.filter(s => s.id !== slotId);
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      const path = `slots/${slotId}`;
      deleteDoc(doc(db, 'slots', slotId)).catch(err => {
        handleFirestoreError(err, OperationType.DELETE, path);
      });
    } else {
      writeLocalJson(STORAGE_KEYS.SLOTS, this.slotsCache);
    }
  }

  removeAvailabilitySlotsBatch(slotIds: string[]): void {
    const set = new Set(slotIds);
    this.slotsCache = this.slotsCache.filter(s => !set.has(s.id));
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      slotIds.forEach(slotId => {
        const path = `slots/${slotId}`;
        deleteDoc(doc(db, 'slots', slotId)).catch(err => {
          handleFirestoreError(err, OperationType.DELETE, path);
        });
      });
    } else {
      writeLocalJson(STORAGE_KEYS.SLOTS, this.slotsCache);
    }
  }

  toggleAvailabilitySlot(slotId: string): void {
    const target = this.slotsCache.find(s => s.id === slotId);
    if (!target) return;
    const newActive = !target.isActive;
    this.slotsCache = this.slotsCache.map(s => (s.id === slotId ? { ...s, isActive: newActive } : s));
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      const path = `slots/${slotId}`;
      updateDoc(doc(db, 'slots', slotId), { isActive: newActive }).catch(err => {
        handleFirestoreError(err, OperationType.UPDATE, path);
      });
    } else {
      writeLocalJson(STORAGE_KEYS.SLOTS, this.slotsCache);
    }
  }

  // --- Agendamentos ---
  getAppointments(userId?: string, role?: 'psychologist' | 'patient'): Appointment[] {
    const all = this.appointmentsCache;
    if (!userId) return all;
    if (role === 'psychologist') {
      return all.filter(a => a.psychologistId === userId);
    } else if (role === 'patient') {
      return all.filter(a => a.patientId === userId);
    }
    return all.filter(a => a.psychologistId === userId || a.patientId === userId);
  }

  getAppointmentById(id: string): Appointment | undefined {
    return this.getAppointments().find(a => a.id === id);
  }

  async createAppointment(apt: Omit<Appointment, 'id' | 'createdAt' | 'status'>): Promise<Appointment> {
    const now = new Date().toISOString();
    const newApt: Appointment = stripUndefinedDeep({
      ...apt,
      id: 'apt_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
      status: 'scheduled',
      createdAt: now,
    });

    if (!isFirebaseConfigured || !db) {
      const collision = this.appointmentsCache.some(
        a =>
          a.psychologistId === apt.psychologistId &&
          a.date === apt.date &&
          a.time === apt.time &&
          a.status !== 'cancelled'
      );
      if (collision) {
        throw new Error('Este horário acabou de ser reservado por outro paciente. Escolha outro horário.');
      }
      this.appointmentsCache = [newApt, ...this.appointmentsCache];
      writeLocalJson(STORAGE_KEYS.APPOINTMENTS, this.appointmentsCache);
      this.notifyListeners();
      return newApt;
    }

    const lockId = `${apt.psychologistId}_${apt.date}_${apt.time.replace(/:/g, '-')}`;
    const lockRef = doc(db, 'appointmentLocks', lockId);
    const aptRef = doc(db, 'appointments', newApt.id);

    try {
      await runTransaction(db, async tx => {
        const lockSnap = await tx.get(lockRef);
        if (lockSnap.exists()) {
          const lockData = lockSnap.data() as { status?: string };
          if (lockData.status && lockData.status !== 'cancelled') {
            throw new Error('Este horário acabou de ser reservado por outro paciente. Escolha outro horário.');
          }
        }
        tx.set(lockRef, {
          id: lockId,
          appointmentId: newApt.id,
          psychologistId: newApt.psychologistId,
          patientId: newApt.patientId,
          date: newApt.date,
          time: newApt.time,
          status: 'scheduled',
          updatedAt: now,
        });
        tx.set(aptRef, newApt);
      });
    } catch (err) {
      if (err instanceof Error && err.message.includes('acabou de ser reservado')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.CREATE, `appointments/${newApt.id}`);
    }

    this.appointmentsCache = [newApt, ...this.appointmentsCache.filter(a => a.id !== newApt.id)];
    this.notifyListeners();
    return newApt;
  }

  updateAppointmentStatus(id: string, status: Appointment['status']): void {
    const existingApt = this.appointmentsCache.find(a => a.id === id);
    this.appointmentsCache = this.appointmentsCache.map(a =>
      a.id === id ? { ...a, status } : a
    );
    this.notifyListeners();

    if (!isFirebaseConfigured || !db) {
      writeLocalJson(STORAGE_KEYS.APPOINTMENTS, this.appointmentsCache);
      return;
    }

    const path = `appointments/${id}`;
    updateDoc(doc(db, 'appointments', id), { status }).catch(err => {
      handleFirestoreError(err, OperationType.UPDATE, path);
    });

    if (existingApt) {
      const lockId = `${existingApt.psychologistId}_${existingApt.date}_${existingApt.time.replace(/:/g, '-')}`;
      updateDoc(doc(db, 'appointmentLocks', lockId), {
        status,
        updatedAt: new Date().toISOString(),
      }).catch(() => {});
    }
  }

  // --- Prontuário Eletrônico do Paciente (PEP) ---
  getMedicalRecords(psychologistId?: string, patientId?: string): MedicalRecord[] {
    let records = this.recordsCache;
    if (psychologistId) {
      records = records.filter(r => r.psychologistId === psychologistId);
    }
    if (patientId) {
      records = records.filter(r => r.patientId === patientId);
    }
    return records;
  }

  getRecordByAppointment(appointmentId: string): MedicalRecord | undefined {
    return this.getMedicalRecords().find(r => r.appointmentId === appointmentId);
  }

  saveMedicalRecord(recordData: Omit<MedicalRecord, 'id' | 'updatedAt'> & { id?: string }): MedicalRecord {
    const existingIndex = this.recordsCache.findIndex(
      r => r.id === recordData.id || r.appointmentId === recordData.appointmentId
    );

    if (existingIndex >= 0) {
      const updated: MedicalRecord = {
        ...this.recordsCache[existingIndex],
        ...recordData,
        updatedAt: new Date().toISOString(),
      };
      this.recordsCache[existingIndex] = updated;
      this.notifyListeners();

      if (isFirebaseConfigured && db) {
        const path = `medicalRecords/${updated.id}`;
        setDoc(doc(db, 'medicalRecords', updated.id), stripUndefinedDeep(updated)).catch(err => {
          handleFirestoreError(err, OperationType.UPDATE, path);
        });
      } else {
        writeLocalJson(STORAGE_KEYS.RECORDS, this.recordsCache);
      }
      return updated;
    } else {
      const created: MedicalRecord = {
        ...recordData,
        id: recordData.id || ('rec_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6)),
        updatedAt: new Date().toISOString(),
      };
      this.recordsCache = [created, ...this.recordsCache];
      this.notifyListeners();

      if (isFirebaseConfigured && db) {
        const path = `medicalRecords/${created.id}`;
        setDoc(doc(db, 'medicalRecords', created.id), stripUndefinedDeep(created)).catch(err => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      } else {
        writeLocalJson(STORAGE_KEYS.RECORDS, this.recordsCache);
      }
      return created;
    }
  }

  // --- Chat de Consulta ---
  getChatMessages(appointmentId: string): ChatMessage[] {
    return this.messagesCache
      .filter(m => m.appointmentId === appointmentId)
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp));
  }

  sendChatMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
    const newMsg: ChatMessage = {
      ...message,
      id: 'msg_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toISOString(),
    };
    this.messagesCache.push(newMsg);
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      const path = `messages/${newMsg.id}`;
      setDoc(doc(db, 'messages', newMsg.id), stripUndefinedDeep(newMsg)).catch(err => {
        handleFirestoreError(err, OperationType.CREATE, path);
      });
    } else {
      writeLocalJson(STORAGE_KEYS.CHAT, this.messagesCache);
    }

    return newMsg;
  }

  subscribeChat(appointmentId: string, onUpdate: (messages: ChatMessage[]) => void): Unsubscribe {
    if (!isFirebaseConfigured || !db) {
      onUpdate(this.getChatMessages(appointmentId));
      return this.subscribe(() => {
        onUpdate(this.getChatMessages(appointmentId));
      });
    }

    const path = 'messages';
    try {
      const q = query(collection(db, path), where('appointmentId', '==', appointmentId));
      return onSnapshot(
        q,
        snapshot => {
          const list: ChatMessage[] = [];
          snapshot.forEach(d => list.push(d.data() as ChatMessage));
          list.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
          onUpdate(list);
        },
        error => {
          handleFirestoreError(error, OperationType.LIST, path);
        }
      );
    } catch {
      onUpdate(this.getChatMessages(appointmentId));
      return () => {};
    }
  }

  // --- Convites de Acolhimento ---
  getPatientInvitesForPatient(patientId: string): PatientInvite[] {
    return this.invitesCache
      .filter(i => i.patientId === patientId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  getPatientInvitesByProfessional(professionalId: string): PatientInvite[] {
    return this.invitesCache
      .filter(i => i.professionalId === professionalId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createPatientInvite(input: Omit<PatientInvite, 'id' | 'createdAt' | 'status'>): Promise<PatientInvite> {
    const invite: PatientInvite = stripUndefinedDeep({
      ...input,
      id: 'inv_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      status: 'pending',
      createdAt: new Date().toISOString(),
    });
    this.invitesCache = [invite, ...this.invitesCache];
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'patientInvites', invite.id), invite);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `patientInvites/${invite.id}`);
      }
    } else {
      writeLocalJson(STORAGE_KEYS.INVITES, this.invitesCache);
    }
    return invite;
  }

  async updatePatientInviteStatus(inviteId: string, status: PatientInvite['status']): Promise<void> {
    this.invitesCache = this.invitesCache.map(i => (i.id === inviteId ? { ...i, status } : i));
    this.notifyListeners();
    if (isFirebaseConfigured && db) {
      try {
        await updateDoc(doc(db, 'patientInvites', inviteId), { status });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `patientInvites/${inviteId}`);
      }
    } else {
      writeLocalJson(STORAGE_KEYS.INVITES, this.invitesCache);
    }
  }

  // --- Check-ins de Recepção Digital ---
  getClinicCheckins(unitId?: string): ClinicCheckin[] {
    const list = unitId ? this.checkinsCache.filter(c => c.unitId === unitId) : this.checkinsCache;
    return [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async createClinicCheckin(input: Omit<ClinicCheckin, 'id' | 'createdAt'>): Promise<ClinicCheckin> {
    const checkin: ClinicCheckin = stripUndefinedDeep({
      ...input,
      id: 'chk_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      patientId: auth?.currentUser?.uid || input.patientId,
      createdAt: new Date().toISOString(),
    });
    this.checkinsCache = [checkin, ...this.checkinsCache];
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      try {
        await setDoc(doc(db, 'clinicCheckins', checkin.id), checkin);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `clinicCheckins/${checkin.id}`);
      }
    } else {
      writeLocalJson(STORAGE_KEYS.CHECKINS, this.checkinsCache);
    }
    return checkin;
  }

  // --- Depoimentos de Pacientes ---
  getTestimonials(professionalId?: string): PatientTestimonial[] {
    const list = professionalId
      ? this.testimonialsCache.filter(t => t.professionalId === professionalId)
      : this.testimonialsCache;
    return [...list].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async fetchTestimonialsByProfessional(professionalId: string): Promise<PatientTestimonial[]> {
    if (!isFirebaseConfigured || !db) {
      return this.getTestimonials(professionalId);
    }
    try {
      const q = query(collection(db, 'testimonials'), where('professionalId', '==', professionalId));
      const snapshot = await getDocs(q);
      const fetched: PatientTestimonial[] = [];
      snapshot.forEach(d => fetched.push(d.data() as PatientTestimonial));
      const others = this.testimonialsCache.filter(t => t.professionalId !== professionalId);
      this.testimonialsCache = [...fetched, ...others];
      this.notifyListeners();
      return this.getTestimonials(professionalId);
    } catch {
      return this.getTestimonials(professionalId);
    }
  }

  async addTestimonial(data: Omit<PatientTestimonial, 'id' | 'createdAt'>): Promise<PatientTestimonial> {
    const created: PatientTestimonial = {
      ...data,
      id: 'tst_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6),
      createdAt: new Date().toISOString(),
    };
    this.testimonialsCache = [created, ...this.testimonialsCache];
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      const path = `testimonials/${created.id}`;
      try {
        await setDoc(doc(db, 'testimonials', created.id), stripUndefinedDeep(created));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    } else {
      writeLocalJson(STORAGE_KEYS.TESTIMONIALS, this.testimonialsCache);
    }
    return created;
  }

  async deleteTestimonial(id: string): Promise<void> {
    this.testimonialsCache = this.testimonialsCache.filter(t => t.id !== id);
    this.notifyListeners();
    if (isFirebaseConfigured && db) {
      const path = `testimonials/${id}`;
      try {
        await deleteDoc(doc(db, 'testimonials', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    } else {
      writeLocalJson(STORAGE_KEYS.TESTIMONIALS, this.testimonialsCache);
    }
  }
}

export const storage = new StorageService();
