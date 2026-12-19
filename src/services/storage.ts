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
import { apiRequest } from './apiClient';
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
    offersHomeCare: user.offersHomeCare,
    minAdvanceHours: user.minAdvanceHours,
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
    offersHomeCare: pub.offersHomeCare,
    minAdvanceHours: pub.minAdvanceHours,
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
  private currentUserCache: User | null = null;
  private usersCache: User[] = [];
  private publicProfessionalsCache: PublicProfessional[] = [];
  private matchingProfilesCache: MatchingProfile[] = [];
  private slotsCache: AvailabilitySlot[] = [];
  private appointmentsCache: Appointment[] = [];
  private busyAppointmentsCache: Pick<Appointment, 'id' | 'psychologistId' | 'date' | 'time' | 'endTime' | 'status'>[] = [];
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
    if (isFirebaseConfigured) {
      this.initPublicCatalogSync();
    } else {
      this.refreshMysqlCatalog().catch(() => {});
    }
  }

  public async refreshMysqlCatalog(): Promise<void> {
    if (isFirebaseConfigured) return;
    try {
      const [catalogRes, busyRes] = await Promise.all([
        apiRequest<{
          publicProfessionals: PublicProfessional[];
          slots: AvailabilitySlot[];
          testimonials: PatientTestimonial[];
        }>('/api/catalog'),
        apiRequest<{
          busySlots: Pick<Appointment, 'id' | 'psychologistId' | 'date' | 'time' | 'endTime' | 'status'>[];
        }>('/api/appointments/busy'),
      ]);

      this.publicProfessionalsCache = Array.isArray(catalogRes.publicProfessionals)
        ? catalogRes.publicProfessionals
        : [];
      this.slotsCache = Array.isArray(catalogRes.slots) ? catalogRes.slots : [];
      this.testimonialsCache = Array.isArray(catalogRes.testimonials) ? catalogRes.testimonials : [];
      this.busyAppointmentsCache = Array.isArray(busyRes.busySlots) ? busyRes.busySlots : [];
      this.notifyListeners();
    } catch (err) {
      console.error('Erro ao carregar catálogo público do MySQL:', err);
    }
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
      const isProf = isProfessionalRole(role);

      const tasks: Promise<void>[] = [
        this.refreshMysqlCatalog(),
        apiRequest<{ users: User[] }>('/api/users').then(res => {
          this.usersCache = Array.isArray(res.users) ? res.users.map(sanitizeUserForSession) : [];
          this.usersLoaded = true;
        }),
        apiRequest<{ appointments: Appointment[] }>('/api/appointments').then(res => {
          this.appointmentsCache = Array.isArray(res.appointments) ? res.appointments : [];
        }),
        apiRequest<{ matchingProfiles: MatchingProfile[] }>('/api/matching-profiles').then(res => {
          this.matchingProfilesCache = Array.isArray(res.matchingProfiles) ? res.matchingProfiles : [];
        }),
        apiRequest<{ invites: PatientInvite[] }>('/api/patient-invites').then(res => {
          this.invitesCache = Array.isArray(res.invites) ? res.invites : [];
        }),
      ];

      if (isProf || isAdmin) {
        tasks.push(
          apiRequest<{ records: MedicalRecord[] }>('/api/medical-records').then(res => {
            this.recordsCache = Array.isArray(res.records) ? res.records : [];
          }),
          apiRequest<{ checkins: ClinicCheckin[] }>('/api/clinic-checkins').then(res => {
            this.checkinsCache = Array.isArray(res.checkins) ? res.checkins : [];
          })
        );
      }

      Promise.all(tasks)
        .then(() => this.notifyListeners())
        .catch(err => console.error('Erro ao sincronizar dados do MySQL:', err));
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
    this.usersCache = [];
    this.matchingProfilesCache = [];
    this.appointmentsCache = [];
    this.recordsCache = [];
    this.messagesCache = [];
    this.invitesCache = [];
    this.checkinsCache = [];
    this.usersLoaded = false;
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
    if (!isFirebaseConfigured || !db) {
      await this.refreshMysqlCatalog();
      const reloaded = this.publicProfessionalsCache.find(p => p.id === uid);
      return reloaded ? mapPublicProfessionalToUser(reloaded) : null;
    }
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
      const res = await apiRequest<{ user: User }>(`/api/users/${encodeURIComponent(sanitized.id)}`, {
        method: 'PUT',
        body: JSON.stringify(stripUndefinedDeep(sanitized)),
      });
      if (res?.user) {
        const persisted = sanitizeUserForSession(res.user);
        this.usersCache = [persisted, ...this.usersCache.filter(u => u.id !== persisted.id)];
        if (this.currentUserCache?.id === persisted.id) {
          this.currentUserCache = persisted;
        }
        await this.refreshMysqlCatalog();
      }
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

  async updateUser(updated: User): Promise<User> {
    const sanitized = sanitizeUserForSession(updated);
    const prevUsersCache = this.usersCache;
    const prevCurrentUser = this.currentUserCache;
    const prevPublicProsCache = this.publicProfessionalsCache;
    const prevMatchingCache = this.matchingProfilesCache;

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

    const rollbackCache = () => {
      this.usersCache = prevUsersCache;
      this.currentUserCache = prevCurrentUser;
      this.publicProfessionalsCache = prevPublicProsCache;
      this.matchingProfilesCache = prevMatchingCache;
      this.notifyListeners();
    };

    if (!isFirebaseConfigured || !db) {
      try {
        const res = await apiRequest<{ user: User }>(`/api/users/${encodeURIComponent(sanitized.id)}`, {
          method: 'PUT',
          body: JSON.stringify(stripUndefinedDeep(sanitized)),
        });
        if (res?.user) {
          const persisted = sanitizeUserForSession(res.user);
          this.usersCache = this.usersCache.map(u => (u.id === persisted.id ? persisted : u));
          if (this.currentUserCache?.id === persisted.id) {
            this.currentUserCache = persisted;
          }
          await this.refreshMysqlCatalog().catch(() => {});
          this.notifyListeners();
          return persisted;
        }
        return sanitized;
      } catch (err) {
        console.error('Erro ao atualizar usuário no MySQL:', err);
        rollbackCache();
        throw err;
      }
    }

    const path = `users/${sanitized.id}`;
    const cleanData = stripUndefinedDeep(sanitized);
    try {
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
      return sanitized;
    } catch (error) {
      rollbackCache();
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  async fetchPendingProfessionalsForAdmin(): Promise<User[]> {
    if (!isFirebaseConfigured || !db) {
      const res = await apiRequest<{ users: User[] }>('/api/admin/pending-professionals');
      return Array.isArray(res.users) ? res.users.map(sanitizeUserForSession) : [];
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
    if (!isFirebaseConfigured || !db) {
      const res = await apiRequest<{ user: User }>(
        `/api/admin/verifications/${encodeURIComponent(targetUser.id)}/approve`,
        { method: 'POST' }
      );
      const updated = sanitizeUserForSession(res.user);
      this.usersCache = [updated, ...this.usersCache.filter(u => u.id !== updated.id)];
      await this.refreshMysqlCatalog();
      this.notifyListeners();
      return updated;
    }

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

    await setDoc(doc(db, 'users', updated.id), stripUndefinedDeep(updated), { merge: true });
    if (pub) {
      await setDoc(doc(db, 'publicProfessionals', updated.id), pub, { merge: true });
    }

    this.notifyListeners();
    return updated;
  }

  async rejectProfessionalVerification(targetUser: User, adminUid: string, reason: string): Promise<User> {
    if (!isFirebaseConfigured || !db) {
      const res = await apiRequest<{ user: User }>(
        `/api/admin/verifications/${encodeURIComponent(targetUser.id)}/reject`,
        {
          method: 'POST',
          body: JSON.stringify({ reason }),
        }
      );
      const updated = sanitizeUserForSession(res.user);
      this.usersCache = [updated, ...this.usersCache.filter(u => u.id !== updated.id)];
      this.notifyListeners();
      return updated;
    }

    const updated: User = sanitizeUserForSession({
      ...targetUser,
      role: 'patient',
      verificationStatus: 'rejected',
      verifiedAt: new Date().toISOString(),
      verifiedBy: adminUid,
      verificationRejectionReason: reason.trim() || 'Registro profissional não validado.',
    });
    this.usersCache = [updated, ...this.usersCache.filter(u => u.id !== updated.id)];

    await setDoc(doc(db, 'users', updated.id), stripUndefinedDeep(updated), { merge: true });

    this.notifyListeners();
    return updated;
  }

  getCurrentUser(): User | null {
    return this.currentUserCache;
  }

  setCurrentUser(user: User | null): void {
    this.currentUserCache = user ? sanitizeUserForSession(user) : null;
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
    this.updateUser(updatedUser).catch(() => {});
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
    this.updateUser(updatedUser).catch(() => {});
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
    this.updateUser(updatedUser).catch(() => {});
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
      apiRequest<{ slot: AvailabilitySlot }>('/api/slots', {
        method: 'POST',
        body: JSON.stringify(stripUndefinedDeep(newSlot)),
      })
        .then(res => {
          if (res?.slot) {
            this.slotsCache = this.slotsCache.map(s => (s.id === res.slot.id ? res.slot : s));
            this.notifyListeners();
          }
        })
        .catch(err => {
          console.error('Erro ao gravar horário no MySQL:', err);
          this.slotsCache = this.slotsCache.filter(s => s.id !== newSlot.id);
          this.notifyListeners();
        });
    }

    return newSlot;
  }

  addAvailabilitySlotsBatch(newSlotsData: Omit<AvailabilitySlot, 'id'>[]): AvailabilitySlot[] {
    if (newSlotsData.length === 0) return [];
    const createdList: AvailabilitySlot[] = newSlotsData.map((slot, index) => ({
      ...slot,
      id: 'slot_' + Date.now().toString(36) + '_' + index + '_' + Math.random().toString(36).substring(2, 5),
    }));

    this.slotsCache = [...this.slotsCache, ...createdList];
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      createdList.forEach(newSlot => {
        const path = `slots/${newSlot.id}`;
        setDoc(doc(db, 'slots', newSlot.id), stripUndefinedDeep(newSlot)).catch(err => {
          handleFirestoreError(err, OperationType.CREATE, path);
        });
      });
    } else {
      apiRequest<{ slots: AvailabilitySlot[] }>('/api/slots/batch', {
        method: 'POST',
        body: JSON.stringify({ slots: createdList.map(s => stripUndefinedDeep(s)) }),
      })
        .then(res => {
          if (Array.isArray(res?.slots)) {
            const createdIds = new Set(createdList.map(s => s.id));
            this.slotsCache = [...this.slotsCache.filter(s => !createdIds.has(s.id)), ...res.slots];
            this.notifyListeners();
          }
        })
        .catch(err => {
          console.error('Erro ao gravar lote de horários no MySQL:', err);
          const failedIds = new Set(createdList.map(s => s.id));
          this.slotsCache = this.slotsCache.filter(s => !failedIds.has(s.id));
          this.notifyListeners();
        });
    }

    return createdList;
  }

  removeAvailabilitySlot(slotId: string): void {
    const previous = this.slotsCache;
    this.slotsCache = this.slotsCache.filter(s => s.id !== slotId);
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      const path = `slots/${slotId}`;
      deleteDoc(doc(db, 'slots', slotId)).catch(err => {
        handleFirestoreError(err, OperationType.DELETE, path);
      });
    } else {
      apiRequest<{ deleted: boolean }>(`/api/slots/${encodeURIComponent(slotId)}`, {
        method: 'DELETE',
      }).catch(err => {
        console.error('Erro ao remover horário no MySQL:', err);
        this.slotsCache = previous;
        this.notifyListeners();
      });
    }
  }

  removeAvailabilitySlotsBatch(slotIds: string[]): void {
    const set = new Set(slotIds);
    const previous = this.slotsCache;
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
      apiRequest<{ deleted: number }>('/api/slots/batch-delete', {
        method: 'POST',
        body: JSON.stringify({ slotIds }),
      }).catch(err => {
        console.error('Erro ao remover lote de horários no MySQL:', err);
        this.slotsCache = previous;
        this.notifyListeners();
      });
    }
  }

  toggleAvailabilitySlot(slotId: string): void {
    const target = this.slotsCache.find(s => s.id === slotId);
    if (!target) return;
    const newActive = !target.isActive;
    const previous = this.slotsCache;
    this.slotsCache = this.slotsCache.map(s => (s.id === slotId ? { ...s, isActive: newActive } : s));
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      const path = `slots/${slotId}`;
      updateDoc(doc(db, 'slots', slotId), { isActive: newActive }).catch(err => {
        handleFirestoreError(err, OperationType.UPDATE, path);
      });
    } else {
      apiRequest<{ slot: AvailabilitySlot }>(`/api/slots/${encodeURIComponent(slotId)}/toggle`, {
        method: 'PATCH',
      }).catch(err => {
        console.error('Erro ao alternar horário no MySQL:', err);
        this.slotsCache = previous;
        this.notifyListeners();
      });
    }
  }

  // --- Agendamentos ---
  getAppointments(userId?: string, role?: 'psychologist' | 'patient'): Appointment[] {
    if (!isFirebaseConfigured && role === 'psychologist' && userId && this.appointmentsCache.length === 0) {
      const busy = this.busyAppointmentsCache.filter(b => b.psychologistId === userId);
      if (busy.length > 0) {
        return busy.map(b => ({
          id: b.id,
          psychologistId: b.psychologistId,
          psychologistName: '',
          patientId: '',
          patientName: '',
          patientEmail: '',
          date: b.date,
          time: b.time,
          endTime: b.endTime,
          status: b.status,
          meetingType: 'native',
          createdAt: '',
        }));
      }
    }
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
    return this.appointmentsCache.find(a => a.id === id);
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
      const res = await apiRequest<{ appointment: Appointment }>('/api/appointments', {
        method: 'POST',
        body: JSON.stringify(newApt),
      });
      const persisted = res.appointment || newApt;
      this.appointmentsCache = [persisted, ...this.appointmentsCache.filter(a => a.id !== persisted.id)];
      this.busyAppointmentsCache = [
        {
          id: persisted.id,
          psychologistId: persisted.psychologistId,
          date: persisted.date,
          time: persisted.time,
          endTime: persisted.endTime,
          status: persisted.status,
        },
        ...this.busyAppointmentsCache.filter(b => b.id !== persisted.id),
      ];
      this.notifyListeners();
      return persisted;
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
    const previous = this.appointmentsCache;
    this.appointmentsCache = this.appointmentsCache.map(a =>
      a.id === id ? { ...a, status } : a
    );
    this.notifyListeners();

    if (!isFirebaseConfigured || !db) {
      apiRequest<{ appointment: Appointment }>(`/api/appointments/${encodeURIComponent(id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      })
        .then(() => this.refreshMysqlCatalog())
        .catch(err => {
          console.error('Erro ao atualizar status do agendamento no MySQL:', err);
          this.appointmentsCache = previous;
          this.notifyListeners();
        });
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

    const targetRecord: MedicalRecord =
      existingIndex >= 0
        ? {
            ...this.recordsCache[existingIndex],
            ...recordData,
            updatedAt: new Date().toISOString(),
          }
        : {
            ...recordData,
            id: recordData.id || ('rec_' + Date.now().toString(36) + Math.random().toString(36).substring(2, 6)),
            updatedAt: new Date().toISOString(),
          };

    if (existingIndex >= 0) {
      this.recordsCache[existingIndex] = targetRecord;
    } else {
      this.recordsCache = [targetRecord, ...this.recordsCache];
    }
    this.notifyListeners();

    if (isFirebaseConfigured && db) {
      const path = `medicalRecords/${targetRecord.id}`;
      setDoc(doc(db, 'medicalRecords', targetRecord.id), stripUndefinedDeep(targetRecord)).catch(err => {
        handleFirestoreError(err, existingIndex >= 0 ? OperationType.UPDATE : OperationType.CREATE, path);
      });
    } else {
      apiRequest<{ record: MedicalRecord }>('/api/medical-records', {
        method: 'POST',
        body: JSON.stringify(stripUndefinedDeep(targetRecord)),
      })
        .then(res => {
          if (res?.record) {
            this.recordsCache = [
              res.record,
              ...this.recordsCache.filter(r => r.id !== res.record.id),
            ];
            this.notifyListeners();
          }
        })
        .catch(err => {
          console.error('Erro ao salvar PEP no MySQL:', err);
        });
    }

    return targetRecord;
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
      apiRequest<{ message: ChatMessage }>('/api/chat-messages', {
        method: 'POST',
        body: JSON.stringify(newMsg),
      })
        .then(res => {
          if (res?.message) {
            this.messagesCache = [
              ...this.messagesCache.filter(m => m.id !== newMsg.id && m.id !== res.message.id),
              res.message,
            ];
            this.notifyListeners();
          }
        })
        .catch(err => {
          console.error('Erro ao enviar mensagem para o MySQL:', err);
        });
    }

    return newMsg;
  }

  subscribeChat(appointmentId: string, onUpdate: (messages: ChatMessage[]) => void): Unsubscribe {
    if (!isFirebaseConfigured || !db) {
      let stopped = false;
      const loadChat = () => {
        apiRequest<{ messages: ChatMessage[] }>(
          `/api/chat-messages?appointmentId=${encodeURIComponent(appointmentId)}`
        )
          .then(res => {
            if (stopped) return;
            const list = Array.isArray(res.messages) ? res.messages : [];
            const others = this.messagesCache.filter(m => m.appointmentId !== appointmentId);
            this.messagesCache = [...others, ...list];
            onUpdate(this.getChatMessages(appointmentId));
          })
          .catch(err => {
            console.error('Erro ao carregar chat do MySQL:', err);
          });
      };

      loadChat();
      const interval = setInterval(loadChat, 3000);
      const unsub = this.subscribe(() => {
        onUpdate(this.getChatMessages(appointmentId));
      });
      return () => {
        stopped = true;
        clearInterval(interval);
        unsub();
      };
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

    if (isFirebaseConfigured && db) {
      this.invitesCache = [invite, ...this.invitesCache];
      this.notifyListeners();
      try {
        await setDoc(doc(db, 'patientInvites', invite.id), invite);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `patientInvites/${invite.id}`);
      }
      return invite;
    }

    const res = await apiRequest<{ invite: PatientInvite }>('/api/patient-invites', {
      method: 'POST',
      body: JSON.stringify(invite),
    });
    const persisted = res.invite || invite;
    this.invitesCache = [persisted, ...this.invitesCache];
    this.notifyListeners();
    return persisted;
  }

  async updatePatientInviteStatus(inviteId: string, status: PatientInvite['status']): Promise<void> {
    if (isFirebaseConfigured && db) {
      this.invitesCache = this.invitesCache.map(i => (i.id === inviteId ? { ...i, status } : i));
      this.notifyListeners();
      try {
        await updateDoc(doc(db, 'patientInvites', inviteId), { status });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `patientInvites/${inviteId}`);
      }
      return;
    }

    await apiRequest<{ updated: boolean }>(`/api/patient-invites/${encodeURIComponent(inviteId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    this.invitesCache = this.invitesCache.map(i => (i.id === inviteId ? { ...i, status } : i));
    this.notifyListeners();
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
      patientId: auth?.currentUser?.uid || this.currentUserCache?.id || input.patientId,
      createdAt: new Date().toISOString(),
    });

    if (isFirebaseConfigured && db) {
      this.checkinsCache = [checkin, ...this.checkinsCache];
      this.notifyListeners();
      try {
        await setDoc(doc(db, 'clinicCheckins', checkin.id), checkin);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `clinicCheckins/${checkin.id}`);
      }
      return checkin;
    }

    const res = await apiRequest<{ checkin: ClinicCheckin }>('/api/clinic-checkins', {
      method: 'POST',
      body: JSON.stringify(checkin),
    });
    const persisted = res.checkin || checkin;
    this.checkinsCache = [persisted, ...this.checkinsCache];
    this.notifyListeners();
    return persisted;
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
      try {
        const res = await apiRequest<{ testimonials: PatientTestimonial[] }>(
          `/api/testimonials?professionalId=${encodeURIComponent(professionalId)}`
        );
        const fetched = Array.isArray(res.testimonials) ? res.testimonials : [];
        const others = this.testimonialsCache.filter(t => t.professionalId !== professionalId);
        this.testimonialsCache = [...fetched, ...others];
        this.notifyListeners();
      } catch {
        // return current cache
      }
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

    if (isFirebaseConfigured && db) {
      this.testimonialsCache = [created, ...this.testimonialsCache];
      this.notifyListeners();
      const path = `testimonials/${created.id}`;
      try {
        await setDoc(doc(db, 'testimonials', created.id), stripUndefinedDeep(created));
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
      return created;
    }

    const res = await apiRequest<{ testimonial: PatientTestimonial }>('/api/testimonials', {
      method: 'POST',
      body: JSON.stringify(stripUndefinedDeep(created)),
    });
    const persisted = res.testimonial || created;
    this.testimonialsCache = [persisted, ...this.testimonialsCache];
    this.notifyListeners();
    return persisted;
  }

  async deleteTestimonial(id: string): Promise<void> {
    if (isFirebaseConfigured && db) {
      this.testimonialsCache = this.testimonialsCache.filter(t => t.id !== id);
      this.notifyListeners();
      const path = `testimonials/${id}`;
      try {
        await deleteDoc(doc(db, 'testimonials', id));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      return;
    }

    await apiRequest<{ deleted: boolean }>(`/api/testimonials/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    this.testimonialsCache = this.testimonialsCache.filter(t => t.id !== id);
    this.notifyListeners();
  }
}

export const storage = new StorageService();
