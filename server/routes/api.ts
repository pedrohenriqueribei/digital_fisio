import crypto from 'node:crypto';
import type { Express, NextFunction, Request, Response } from 'express';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { executeMysql, queryMysql, withMysqlTransaction } from '../../src/db/mysql.ts';

const ADMIN_BOOTSTRAP_EMAIL = 'digitalfisio.plataforma@gmail.com';
const PROFESSIONAL_TYPES = new Set([
  'physiotherapist',
  'chiropractor',
  'occupational_therapist',
  'massage_therapist',
  'acupuncturist',
  'personal_trainer',
  'physiologist',
  'nutritionist',
  'podiatrist',
  'speech_therapist',
  'physical_evaluator',
  'yoga_instructor',
  'osteopath',
]);

const CARE_CATEGORY_BY_TYPE: Record<string, 'rehabilitation' | 'wellness'> = {
  physiotherapist: 'rehabilitation',
  chiropractor: 'rehabilitation',
  osteopath: 'rehabilitation',
  occupational_therapist: 'rehabilitation',
  massage_therapist: 'rehabilitation',
  acupuncturist: 'rehabilitation',
  podiatrist: 'rehabilitation',
  speech_therapist: 'rehabilitation',
  personal_trainer: 'wellness',
  physiologist: 'wellness',
  nutritionist: 'wellness',
  physical_evaluator: 'wellness',
  yoga_instructor: 'wellness',
};

const EPHEMERAL_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.AUTH_SECRET ||
    process.env.JWT_SECRET ||
    EPHEMERAL_SESSION_SECRET
  );
}

interface AuthTokenPayload {
  uid: string;
  email: string;
  role: string;
  isAdmin: boolean;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: AuthTokenPayload;
}

function isProfessionalRole(role?: string | null): boolean {
  if (!role) return false;
  return role === 'professional' || PROFESSIONAL_TYPES.has(role);
}

function resolveProfessionalType(roleOrType?: string | null): string {
  if (roleOrType && PROFESSIONAL_TYPES.has(roleOrType)) {
    return roleOrType;
  }
  return 'physiotherapist';
}

function resolveCareCategory(profType: string): 'rehabilitation' | 'wellness' {
  return CARE_CATEGORY_BY_TYPE[profType] || 'rehabilitation';
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt$')) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hashHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function signAuthToken(payload: Omit<AuthTokenPayload, 'exp'>, ttlSeconds = 60 * 60 * 24 * 7): string {
  const fullPayload: AuthTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyAuthToken(token: string): AuthTokenPayload | null {
  try {
    const [encoded, sig] = token.split('.');
    if (!encoded || !sig) return null;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const decoded = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthTokenPayload;
    if (!decoded?.uid || !decoded?.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    return token || null;
  }
  return null;
}

function parseJsonCol<T>(val: unknown, fallback: T): T {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string') {
    try {
      return JSON.parse(val) as T;
    } catch {
      return fallback;
    }
  }
  return val as T;
}

function toIsoString(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (val instanceof Date) return val.toISOString();
  const s = String(val);
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime()) ? s : parsed.toISOString();
}

function toMysqlDateTime(val?: string | null): string {
  const d = val ? new Date(val) : new Date();
  const safe = Number.isNaN(d.getTime()) ? new Date() : d;
  return safe.toISOString().slice(0, 19).replace('T', ' ');
}

function jsonOrNull(val: unknown): string | null {
  if (val === undefined || val === null) return null;
  return JSON.stringify(val);
}

function getInitialsLabel(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Paciente';
  if (parts.length === 1) return `${parts[0].charAt(0).toUpperCase()}.`;
  return `${parts[0]} ${parts[parts.length - 1].charAt(0).toUpperCase()}.`;
}

function mapUserRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role),
    isAdmin: Boolean(row.is_admin),
    emailVerified: Boolean(row.email_verified),
    verificationStatus: String(row.verification_status || 'none'),
    requestedRole: row.requested_role || undefined,
    verifiedAt: row.verified_at || undefined,
    verifiedBy: row.verified_by || undefined,
    verificationRejectionReason: row.verification_rejection_reason || undefined,
    professionalType: row.professional_type || undefined,
    careCategory: row.care_category || undefined,
    phone: row.phone || undefined,
    crp: row.crp || undefined,
    registrationNumber: row.registration_number || undefined,
    ministryOrChurch: row.ministry_or_church || undefined,
    bio: row.bio || undefined,
    hourlyRate: row.hourly_rate !== null && row.hourly_rate !== undefined ? Number(row.hourly_rate) : undefined,
    sessionDuration:
      row.session_duration !== null && row.session_duration !== undefined
        ? Number(row.session_duration)
        : undefined,
    approaches: parseJsonCol(row.approaches_json, undefined),
    formations: parseJsonCol(row.formations_json, undefined),
    specializations: parseJsonCol(row.specializations_json, undefined),
    clinicalTags: parseJsonCol(row.clinical_tags_json, undefined),
    avatar: row.avatar || undefined,
    city: row.city || undefined,
    state: row.state || undefined,
    defaultMeetingType: row.default_meeting_type || undefined,
    externalMeetingUrl: row.external_meeting_url || undefined,
    patientProfile: parseJsonCol(row.patient_profile_json, undefined),
    professionalProfile: parseJsonCol(row.professional_profile_json, undefined),
    isAcceptingNewPatients:
      row.is_accepting_new_patients !== null && row.is_accepting_new_patients !== undefined
        ? Boolean(row.is_accepting_new_patients)
        : true,
    clinicUnitId: row.clinic_unit_id || undefined,
    galleryPhotos: parseJsonCol(row.gallery_photos_json, undefined),
    professionalReferences: parseJsonCol(row.professional_references_json, undefined),
    onlineTools: parseJsonCol(row.online_tools_json, undefined),
    customOnlineTools: parseJsonCol(row.custom_online_tools_json, undefined),
    inPersonLocation: parseJsonCol(row.in_person_location_json, undefined),
    joinedAt: toIsoString(row.joined_at),
  };
}

function mapPublicProfessionalRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    name: String(row.name),
    role: String(row.role),
    professionalType: String(row.professional_type),
    careCategory: String(row.care_category),
    crp: row.crp || undefined,
    registrationNumber: row.registration_number || undefined,
    ministryOrChurch: row.ministry_or_church || undefined,
    bio: row.bio || undefined,
    hourlyRate: row.hourly_rate !== null && row.hourly_rate !== undefined ? Number(row.hourly_rate) : undefined,
    sessionDuration:
      row.session_duration !== null && row.session_duration !== undefined
        ? Number(row.session_duration)
        : undefined,
    approaches: parseJsonCol(row.approaches_json, undefined),
    formations: parseJsonCol(row.formations_json, undefined),
    specializations: parseJsonCol(row.specializations_json, undefined),
    clinicalTags: parseJsonCol(row.clinical_tags_json, undefined),
    avatar: row.avatar || undefined,
    city: row.city || undefined,
    state: row.state || undefined,
    defaultMeetingType: row.default_meeting_type || undefined,
    externalMeetingUrl: row.external_meeting_url || undefined,
    professionalProfile: parseJsonCol(row.professional_profile_json, undefined),
    isAcceptingNewPatients:
      row.is_accepting_new_patients !== null && row.is_accepting_new_patients !== undefined
        ? Boolean(row.is_accepting_new_patients)
        : true,
    clinicUnitId: row.clinic_unit_id || undefined,
    galleryPhotos: parseJsonCol(row.gallery_photos_json, undefined),
    professionalReferences: parseJsonCol(row.professional_references_json, undefined),
    onlineTools: parseJsonCol(row.online_tools_json, undefined),
    customOnlineTools: parseJsonCol(row.custom_online_tools_json, undefined),
    inPersonLocation: parseJsonCol(row.in_person_location_json, undefined),
    verifiedAt: row.verified_at || undefined,
    joinedAt: toIsoString(row.joined_at),
  };
}

function mapSlotRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    psychologistId: String(row.professional_id),
    dayOfWeek: Number(row.day_of_week),
    startTime: String(row.start_time),
    endTime: String(row.end_time),
    isActive: Boolean(row.is_active),
    startDate: row.start_date || undefined,
    endDate: row.end_date || undefined,
    isSocial: Boolean(row.is_social),
    socialRate: row.social_rate !== null && row.social_rate !== undefined ? Number(row.social_rate) : undefined,
  };
}

function mapAppointmentRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    psychologistId: String(row.professional_id),
    psychologistName: String(row.professional_name),
    psychologistAvatar: row.psychologist_avatar || undefined,
    psychologistCrp: row.psychologist_crp || undefined,
    professionalType: row.professional_type || undefined,
    careCategory: row.care_category || undefined,
    patientId: String(row.patient_id),
    patientName: String(row.patient_name),
    patientEmail: String(row.patient_email || ''),
    patientPhone: row.patient_phone || undefined,
    date: String(row.date_str),
    time: String(row.start_time),
    endTime: String(row.end_time),
    status: String(row.status),
    meetingType: row.meeting_type === 'external' ? 'external' : 'native',
    meetingUrl: row.meeting_url || undefined,
    notesFromPatient: row.notes_from_patient || undefined,
    isSocial: Boolean(row.is_social),
    socialRate: row.social_rate !== null && row.social_rate !== undefined ? Number(row.social_rate) : undefined,
    createdAt: toIsoString(row.created_at),
  };
}

function mapMedicalRecordRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    appointmentId: String(row.appointment_id || ''),
    patientId: String(row.patient_id),
    patientName: String(row.patient_name || ''),
    psychologistId: String(row.professional_id),
    professionalType: row.professional_type || undefined,
    careCategory: row.care_category || undefined,
    sessionDate: String(row.session_date || ''),
    chiefComplaint: String(row.chief_complaint || ''),
    clinicalEvolution: String(row.clinical_evolution || ''),
    privateNotes: String(row.private_notes || ''),
    recommendations: row.recommendations || undefined,
    updatedAt: toIsoString(row.updated_at),
  };
}

function mapClinicUnitRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    cnpj: String(row.cnpj || ''),
    tradeName: String(row.trade_name || row.name || ''),
    legalName: String(row.legal_name || row.name || ''),
    cnesNumber: row.cnes_number || undefined,
    technicalLeadName: String(row.technical_lead_name || ''),
    technicalLeadCrp: String(row.technical_lead_crp || ''),
    landlinePhone: row.landline_phone || undefined,
    receptionWhatsapp: row.reception_whatsapp || row.phone || undefined,
    institutionalEmail: row.institutional_email || undefined,
    photos: parseJsonCol(row.photos_json, []),
    zipCode: String(row.zip_code || ''),
    street: String(row.street || row.address || ''),
    number: String(row.number || ''),
    complement: row.complement || undefined,
    neighborhood: String(row.neighborhood || ''),
    city: String(row.city || ''),
    state: String(row.state || ''),
    coordinates:
      row.latitude !== null && row.longitude !== null
        ? { lat: Number(row.latitude), lng: Number(row.longitude) }
        : undefined,
    operatingHours: String(row.operating_hours || ''),
    accessibilityItems: parseJsonCol(row.accessibility_items_json, []),
    serviceTypes: parseJsonCol(row.service_types_json, []),
    guestWifiName: row.guest_wifi_name || undefined,
    guestWifiNote: row.guest_wifi_note || undefined,
    createdByUserId: String(row.owner_id),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at || row.created_at),
  };
}

function mapClinicalFormRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    professionalId: String(row.professional_id),
    professionalName: String(row.professional_name || ''),
    title: String(row.title),
    description: String(row.description || ''),
    category: String(row.category || 'general'),
    status: row.status === 'published' ? 'published' : 'draft',
    isAnonymous: Boolean(row.is_anonymous),
    allowMultipleSubmissions: Boolean(row.allow_multiple_submissions),
    periodicity: row.periodicity || 'on_demand',
    questions: parseJsonCol(row.questions_json, []),
    createdAt: toIsoString(row.created_at),
    updatedAt: toIsoString(row.updated_at || row.created_at),
  };
}

function mapDispatchRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    formId: String(row.form_id),
    formTitle: String(row.form_title),
    professionalId: String(row.professional_id),
    patientId: String(row.patient_id),
    patientName: String(row.patient_name),
    patientEmail: String(row.patient_email),
    sentAt: toIsoString(row.sent_at),
    deadline: row.deadline || undefined,
    status: String(row.status || 'pending'),
    submissionCount: Number(row.submission_count || 0),
    lastSubmittedAt: row.last_submitted_at ? toIsoString(row.last_submitted_at) : undefined,
    shareToken: String(row.share_token),
  };
}

function mapSubmissionRow(row: RowDataPacket) {
  return {
    id: String(row.id),
    formId: String(row.form_id),
    formTitle: String(row.form_title),
    dispatchId: row.dispatch_id || undefined,
    professionalId: String(row.professional_id),
    patientId: String(row.patient_id),
    submittedByUid: String(row.submitted_by_uid || ''),
    patientName: String(row.patient_name),
    patientEmail: row.patient_email || undefined,
    submittedAt: toIsoString(row.submitted_at),
    encryptedPayload: String(row.encrypted_payload),
    isReadByProfessional: Boolean(row.is_read_by_professional),
    readAt: row.read_at ? toIsoString(row.read_at) : undefined,
    notesFromProfessional: row.notes_from_professional || undefined,
  };
}

function mapMoodRow(row: RowDataPacket) {
  const numToEnergy = (n: unknown): 'low' | 'moderate' | 'high' | undefined => {
    if (n === 1) return 'low';
    if (n === 2) return 'moderate';
    if (n === 3) return 'high';
    return undefined;
  };
  return {
    id: String(row.id),
    patientId: String(row.patient_id),
    date: String(row.entry_date),
    timestamp: String(row.entry_timestamp || toIsoString(row.created_at)),
    mood: Number(row.mobility_score),
    energy: row.energy_level_text || numToEnergy(row.energy_level),
    feelings: parseJsonCol(row.feelings_json, []),
    factors: parseJsonCol(row.factors_json, []),
    note: row.notes || undefined,
    createdAt: toIsoString(row.created_at),
    updatedAt: row.updated_at ? toIsoString(row.updated_at) : undefined,
  };
}

async function syncPublicProfessionalAndMatchingTx(
  conn: PoolConnection,
  user: ReturnType<typeof mapUserRow>
): Promise<void> {
  if (isProfessionalRole(user.role) && user.verificationStatus === 'approved') {
    const profType = resolveProfessionalType(user.professionalType || user.role);
    const careCat = user.careCategory || resolveCareCategory(profType);
    const publicRole = user.role === 'patient' ? profType : user.role;

    await conn.execute(
      `INSERT INTO public_professionals (
        id, name, role, professional_type, care_category, crp, registration_number,
        ministry_or_church, bio, hourly_rate, session_duration,
        approaches_json, formations_json, specializations_json, clinical_tags_json,
        avatar, city, state, default_meeting_type, external_meeting_url,
        professional_profile_json, gallery_photos_json, professional_references_json,
        online_tools_json, custom_online_tools_json, in_person_location_json,
        is_accepting_new_patients, clinic_unit_id, verification_status, verified_at, joined_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON DUPLICATE KEY UPDATE
        name = VALUES(name),
        role = VALUES(role),
        professional_type = VALUES(professional_type),
        care_category = VALUES(care_category),
        crp = VALUES(crp),
        registration_number = VALUES(registration_number),
        ministry_or_church = VALUES(ministry_or_church),
        bio = VALUES(bio),
        hourly_rate = VALUES(hourly_rate),
        session_duration = VALUES(session_duration),
        approaches_json = VALUES(approaches_json),
        formations_json = VALUES(formations_json),
        specializations_json = VALUES(specializations_json),
        clinical_tags_json = VALUES(clinical_tags_json),
        avatar = VALUES(avatar),
        city = VALUES(city),
        state = VALUES(state),
        default_meeting_type = VALUES(default_meeting_type),
        external_meeting_url = VALUES(external_meeting_url),
        professional_profile_json = VALUES(professional_profile_json),
        gallery_photos_json = VALUES(gallery_photos_json),
        professional_references_json = VALUES(professional_references_json),
        online_tools_json = VALUES(online_tools_json),
        custom_online_tools_json = VALUES(custom_online_tools_json),
        in_person_location_json = VALUES(in_person_location_json),
        is_accepting_new_patients = VALUES(is_accepting_new_patients),
        clinic_unit_id = VALUES(clinic_unit_id),
        verification_status = VALUES(verification_status),
        verified_at = VALUES(verified_at)`,
      [
        user.id,
        user.name,
        publicRole,
        profType,
        careCat,
        user.crp ?? null,
        user.registrationNumber ?? null,
        user.ministryOrChurch ?? null,
        user.bio ?? null,
        user.hourlyRate ?? null,
        user.sessionDuration ?? null,
        jsonOrNull(user.approaches),
        jsonOrNull(user.formations),
        jsonOrNull(user.specializations),
        jsonOrNull(user.clinicalTags),
        user.avatar ?? null,
        user.city ?? null,
        user.state ?? null,
        user.defaultMeetingType === 'external' ? 'external' : user.defaultMeetingType === 'native' ? 'native' : null,
        user.externalMeetingUrl ?? null,
        jsonOrNull(user.professionalProfile),
        jsonOrNull(user.galleryPhotos),
        jsonOrNull(user.professionalReferences),
        jsonOrNull(user.onlineTools),
        jsonOrNull(user.customOnlineTools),
        jsonOrNull(user.inPersonLocation),
        user.isAcceptingNewPatients === false ? 0 : 1,
        user.clinicUnitId ?? null,
        user.verificationStatus || 'approved',
        user.verifiedAt ?? null,
        toMysqlDateTime(user.joinedAt),
      ]
    );
  }

  if (user.role === 'patient' && user.patientProfile) {
    await conn.execute(
      `INSERT INTO matching_profiles (id, patient_id, display_initials, patient_profile_json)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         display_initials = VALUES(display_initials),
         patient_profile_json = VALUES(patient_profile_json)`,
      [user.id, user.id, getInitialsLabel(user.name), JSON.stringify(user.patientProfile)]
    );
  }
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'UNAUTHORIZED', message: 'Autenticação necessária.' });
    return;
  }
  const payload = verifyAuthToken(token);
  if (!payload) {
    res.status(401).json({ error: 'INVALID_TOKEN', message: 'Sessão expirada ou inválida. Faça login novamente.' });
    return;
  }
  try {
    const rows = await queryMysql<RowDataPacket[]>(
      'SELECT id, email, role, is_admin FROM users WHERE id = ? LIMIT 1',
      [payload.uid]
    );
    if (rows.length === 0) {
      res.status(401).json({ error: 'USER_NOT_FOUND', message: 'Usuário não encontrado.' });
      return;
    }
    req.authUser = {
      uid: String(rows[0].id),
      email: String(rows[0].email),
      role: String(rows[0].role),
      isAdmin: Boolean(rows[0].is_admin),
      exp: payload.exp,
    };
    next();
  } catch (err) {
    console.error('Auth verification DB error:', err);
    res.status(500).json({ error: 'AUTH_DB_ERROR', message: 'Erro ao validar sessão.' });
  }
}

export function registerApiRoutes(app: Express): void {
  // --- Public Catalog (PII-free) ---
  app.get('/api/catalog', async (_req: Request, res: Response) => {
    try {
      const [profRows, slotRows, testRows, unitRows] = await Promise.all([
        queryMysql<RowDataPacket[]>(
          "SELECT * FROM public_professionals WHERE verification_status = 'approved' ORDER BY joined_at DESC"
        ),
        queryMysql<RowDataPacket[]>('SELECT * FROM availability_slots ORDER BY day_of_week ASC, start_time ASC'),
        queryMysql<RowDataPacket[]>('SELECT * FROM testimonials ORDER BY created_at DESC'),
        queryMysql<RowDataPacket[]>('SELECT * FROM clinic_units WHERE is_active = 1 ORDER BY created_at DESC'),
      ]);

      return res.json({
        publicProfessionals: profRows.map(mapPublicProfessionalRow),
        slots: slotRows.map(mapSlotRow),
        testimonials: testRows.map((r) => ({
          id: String(r.id),
          professionalId: String(r.professional_id),
          patientId: String(r.patient_id),
          patientName: String(r.patient_name),
          isAnonymousInitials: Boolean(r.is_anonymous_initials),
          rating: Number(r.rating),
          comment: String(r.comment),
          careType: r.care_type || undefined,
          createdAt: toIsoString(r.created_at),
        })),
        clinicUnits: unitRows.map(mapClinicUnitRow),
      });
    } catch (error) {
      console.error('GET /api/catalog error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED', message: 'Erro ao carregar catálogo do MySQL.' });
    }
  });

  // --- Auth ---
  app.post('/api/auth/register', async (req: Request, res: Response) => {
    try {
      const b = req.body ?? {};
      const name = String(b.name ?? '').trim();
      const email = String(b.email ?? '').trim().toLowerCase();
      const password = String(b.password ?? '');
      const desiredRole = String(b.role ?? 'patient').trim();

      if (!name || !isValidEmail(email) || password.length < 6) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Informe nome completo, e-mail válido e senha com no mínimo 6 caracteres.',
        });
      }

      const requestedProf = isProfessionalRole(desiredRole);
      const mappedProfType = requestedProf
        ? resolveProfessionalType(b.professionalType || desiredRole)
        : null;
      const careCategory = mappedProfType ? resolveCareCategory(mappedProfType) : null;
      const uid = `df_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
      const passwordHash = hashPassword(password);
      const nowIso = new Date().toISOString();

      const createdUser = await withMysqlTransaction(async (conn) => {
        const [existing] = await conn.execute<RowDataPacket[]>(
          'SELECT id FROM users WHERE email = ? LIMIT 1 FOR UPDATE',
          [email]
        );
        if (existing.length > 0) {
          return { conflict: true as const };
        }

        let isAdmin = false;
        if (email === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()) {
          const [admins] = await conn.execute<RowDataPacket[]>(
            'SELECT id FROM users WHERE is_admin = 1 LIMIT 1 FOR UPDATE'
          );
          isAdmin = admins.length === 0;
        }

        const finalRole = requestedProf && mappedProfType ? mappedProfType : 'patient';
        const verificationStatus = requestedProf ? 'approved' : 'none';
        const defaultMeetingType =
          b.defaultMeetingType === 'external'
            ? 'external'
            : b.defaultMeetingType === 'native'
            ? 'native'
            : requestedProf
            ? 'native'
            : null;

        await conn.execute(
          `INSERT INTO users (
            id, name, email, password_hash, role, requested_role, is_admin, email_verified,
            professional_type, care_category, crp, registration_number, ministry_or_church,
            bio, hourly_rate, session_duration,
            approaches_json, formations_json, specializations_json, clinical_tags_json,
            avatar, city, state, phone, default_meeting_type, external_meeting_url,
            patient_profile_json, professional_profile_json, gallery_photos_json,
            professional_references_json, online_tools_json, custom_online_tools_json,
            in_person_location_json, verification_status, verified_at,
            is_accepting_new_patients, clinic_unit_id, joined_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            uid,
            name,
            email,
            passwordHash,
            finalRole,
            mappedProfType,
            isAdmin ? 1 : 0,
            mappedProfType,
            careCategory,
            b.crp ? String(b.crp).trim() : null,
            b.registrationNumber ? String(b.registrationNumber).trim() : null,
            b.ministryOrChurch ? String(b.ministryOrChurch).trim() : null,
            b.bio ? String(b.bio) : null,
            b.hourlyRate !== undefined && b.hourlyRate !== null ? Number(b.hourlyRate) : null,
            b.sessionDuration !== undefined && b.sessionDuration !== null ? Number(b.sessionDuration) : null,
            jsonOrNull(b.approaches),
            jsonOrNull(b.formations),
            jsonOrNull(b.specializations),
            jsonOrNull(b.clinicalTags),
            b.avatar ?? null,
            b.city ?? null,
            b.state ?? null,
            b.phone ? String(b.phone).trim() : null,
            defaultMeetingType,
            b.externalMeetingUrl ?? null,
            jsonOrNull(b.patientProfile),
            jsonOrNull(b.professionalProfile),
            jsonOrNull(b.galleryPhotos),
            jsonOrNull(b.professionalReferences),
            jsonOrNull(b.onlineTools),
            jsonOrNull(b.customOnlineTools),
            jsonOrNull(b.inPersonLocation),
            verificationStatus,
            requestedProf ? nowIso : null,
            b.isAcceptingNewPatients === false ? 0 : 1,
            b.clinicUnitId ?? null,
            toMysqlDateTime(nowIso),
          ]
        );

        const [rows] = await conn.execute<RowDataPacket[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [uid]);
        const mapped = mapUserRow(rows[0]);
        await syncPublicProfessionalAndMatchingTx(conn, mapped);
        return { conflict: false as const, user: mapped };
      });

      if (createdUser.conflict) {
        return res.status(409).json({
          error: 'EMAIL_EXISTS',
          message: 'Este e-mail já está cadastrado. Faça login para continuar.',
        });
      }

      const token = signAuthToken({
        uid: createdUser.user.id,
        email: createdUser.user.email,
        role: createdUser.user.role,
        isAdmin: createdUser.user.isAdmin,
      });

      return res.status(201).json({ user: createdUser.user, token });
    } catch (error) {
      console.error('POST /api/auth/register error:', error);
      return res.status(500).json({ error: 'REGISTER_FAILED', message: 'Erro ao cadastrar usuário no MySQL.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    try {
      const email = String(req.body?.email ?? '').trim().toLowerCase();
      const password = String(req.body?.password ?? '');
      if (!isValidEmail(email) || !password) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Informe e-mail e senha.' });
      }

      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
      if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
        return res.status(401).json({
          error: 'INVALID_CREDENTIALS',
          message: 'E-mail ou senha incorretos.',
        });
      }

      const user = mapUserRow(rows[0]);
      const token = signAuthToken({
        uid: user.id,
        email: user.email,
        role: user.role,
        isAdmin: user.isAdmin,
      });

      return res.json({ user, token });
    } catch (error) {
      console.error('POST /api/auth/login error:', error);
      return res.status(500).json({ error: 'LOGIN_FAILED', message: 'Erro ao autenticar no MySQL.' });
    }
  });

  app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [
        req.authUser!.uid,
      ]);
      if (rows.length === 0) {
        return res.status(404).json({ error: 'NOT_FOUND' });
      }
      return res.json({ user: mapUserRow(rows[0]) });
    } catch (error) {
      console.error('GET /api/auth/me error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  // --- Users & Admin ---
  app.get('/api/users', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.authUser!.isAdmin) {
        const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM users ORDER BY joined_at DESC');
        return res.json({ users: rows.map(mapUserRow) });
      }
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [
        req.authUser!.uid,
      ]);
      return res.json({ users: rows.map(mapUserRow) });
    } catch (error) {
      console.error('GET /api/users error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.put('/api/users/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const targetId = String(req.params.id);
      if (req.authUser!.uid !== targetId && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN', message: 'Sem permissão para editar este perfil.' });
      }

      const b = req.body ?? {};
      const updatedUser = await withMysqlTransaction(async (conn) => {
        const [existingRows] = await conn.execute<RowDataPacket[]>(
          'SELECT * FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
          [targetId]
        );
        if (existingRows.length === 0) return null;

        const current = mapUserRow(existingRows[0]);
        const merged = {
          ...current,
          ...b,
          id: current.id,
          email: current.email,
          role: current.role,
          isAdmin: current.isAdmin,
          verificationStatus: current.verificationStatus,
          verifiedAt: current.verifiedAt,
          verifiedBy: current.verifiedBy,
        };

        await conn.execute(
          `UPDATE users SET
            name = ?, professional_type = ?, care_category = ?, crp = ?, registration_number = ?,
            ministry_or_church = ?, bio = ?, hourly_rate = ?, session_duration = ?,
            approaches_json = ?, formations_json = ?, specializations_json = ?, clinical_tags_json = ?,
            avatar = ?, city = ?, state = ?, phone = ?, default_meeting_type = ?, external_meeting_url = ?,
            patient_profile_json = ?, professional_profile_json = ?, gallery_photos_json = ?,
            professional_references_json = ?, online_tools_json = ?, custom_online_tools_json = ?,
            in_person_location_json = ?, is_accepting_new_patients = ?, clinic_unit_id = ?
           WHERE id = ?`,
          [
            String(merged.name || current.name).trim(),
            merged.professionalType ?? null,
            merged.careCategory ?? null,
            merged.crp ?? null,
            merged.registrationNumber ?? null,
            merged.ministryOrChurch ?? null,
            merged.bio ?? null,
            merged.hourlyRate !== undefined && merged.hourlyRate !== null ? Number(merged.hourlyRate) : null,
            merged.sessionDuration !== undefined && merged.sessionDuration !== null
              ? Number(merged.sessionDuration)
              : null,
            jsonOrNull(merged.approaches),
            jsonOrNull(merged.formations),
            jsonOrNull(merged.specializations),
            jsonOrNull(merged.clinicalTags),
            merged.avatar ?? null,
            merged.city ?? null,
            merged.state ?? null,
            merged.phone ?? null,
            merged.defaultMeetingType === 'external'
              ? 'external'
              : merged.defaultMeetingType === 'native'
              ? 'native'
              : null,
            merged.externalMeetingUrl ?? null,
            jsonOrNull(merged.patientProfile),
            jsonOrNull(merged.professionalProfile),
            jsonOrNull(merged.galleryPhotos),
            jsonOrNull(merged.professionalReferences),
            jsonOrNull(merged.onlineTools),
            jsonOrNull(merged.customOnlineTools),
            jsonOrNull(merged.inPersonLocation),
            merged.isAcceptingNewPatients === false ? 0 : 1,
            merged.clinicUnitId ?? null,
            targetId,
          ]
        );

        const [afterRows] = await conn.execute<RowDataPacket[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [targetId]);
        const mapped = mapUserRow(afterRows[0]);
        await syncPublicProfessionalAndMatchingTx(conn, mapped);
        return mapped;
      });

      if (!updatedUser) {
        return res.status(404).json({ error: 'NOT_FOUND' });
      }
      return res.json({ user: updatedUser });
    } catch (error) {
      console.error('PUT /api/users/:id error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED', message: 'Erro ao atualizar perfil no MySQL.' });
    }
  });

  app.get('/api/admin/pending-professionals', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser!.isAdmin) {
      return res.status(403).json({ error: 'FORBIDDEN' });
    }
    try {
      const rows = await queryMysql<RowDataPacket[]>(
        "SELECT * FROM users WHERE verification_status = 'pending' ORDER BY joined_at DESC"
      );
      return res.json({ users: rows.map(mapUserRow) });
    } catch (error) {
      console.error('GET /api/admin/pending-professionals error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/admin/verifications/:id/approve', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser!.isAdmin) {
      return res.status(403).json({ error: 'FORBIDDEN' });
    }
    try {
      const targetId = String(req.params.id);
      const nowIso = new Date().toISOString();

      const updated = await withMysqlTransaction(async (conn) => {
        const [rows] = await conn.execute<RowDataPacket[]>(
          'SELECT * FROM users WHERE id = ? LIMIT 1 FOR UPDATE',
          [targetId]
        );
        if (rows.length === 0) return null;
        const current = mapUserRow(rows[0]);
        const promotedType = resolveProfessionalType(current.requestedRole || current.professionalType);
        const careCategory = resolveCareCategory(promotedType);

        await conn.execute(
          `UPDATE users SET
            role = ?, professional_type = ?, care_category = ?,
            verification_status = 'approved', verified_at = ?, verified_by = ?, verification_rejection_reason = NULL
           WHERE id = ?`,
          [promotedType, promotedType, careCategory, nowIso, req.authUser!.uid, targetId]
        );

        const [afterRows] = await conn.execute<RowDataPacket[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [targetId]);
        const mapped = mapUserRow(afterRows[0]);
        await syncPublicProfessionalAndMatchingTx(conn, mapped);
        return mapped;
      });

      if (!updated) return res.status(404).json({ error: 'NOT_FOUND' });
      return res.json({ user: updated });
    } catch (error) {
      console.error('POST /api/admin/verifications/:id/approve error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.post('/api/admin/verifications/:id/reject', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser!.isAdmin) {
      return res.status(403).json({ error: 'FORBIDDEN' });
    }
    try {
      const targetId = String(req.params.id);
      const reason = String(req.body?.reason ?? '').trim() || 'Registro profissional não validado.';
      const nowIso = new Date().toISOString();

      await executeMysql(
        `UPDATE users SET
          role = 'patient', verification_status = 'rejected', verified_at = ?, verified_by = ?,
          verification_rejection_reason = ?
         WHERE id = ?`,
        [nowIso, req.authUser!.uid, reason, targetId]
      );
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM users WHERE id = ? LIMIT 1', [targetId]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      return res.json({ user: mapUserRow(rows[0]) });
    } catch (error) {
      console.error('POST /api/admin/verifications/:id/reject error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Matching Profiles ---
  app.get('/api/matching-profiles', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const isProf = isProfessionalRole(req.authUser!.role);
      const rows =
        isProf || req.authUser!.isAdmin
          ? await queryMysql<RowDataPacket[]>('SELECT * FROM matching_profiles ORDER BY updated_at DESC')
          : await queryMysql<RowDataPacket[]>('SELECT * FROM matching_profiles WHERE patient_id = ?', [
              req.authUser!.uid,
            ]);
      return res.json({
        matchingProfiles: rows.map((r) => ({
          id: String(r.id),
          patientId: String(r.patient_id),
          displayInitials: String(r.display_initials),
          patientProfile: parseJsonCol(r.patient_profile_json, {}),
          updatedAt: toIsoString(r.updated_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/matching-profiles error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  // --- Availability Slots ---
  app.get('/api/slots', async (_req: Request, res: Response) => {
    try {
      const rows = await queryMysql<RowDataPacket[]>(
        'SELECT * FROM availability_slots ORDER BY day_of_week ASC, start_time ASC'
      );
      return res.json({ slots: rows.map(mapSlotRow) });
    } catch (error) {
      console.error('GET /api/slots error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/slots', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const psychologistId = String(b.psychologistId ?? req.authUser!.uid).trim();
      if (psychologistId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const dayOfWeek = Number(b.dayOfWeek);
      const startTime = String(b.startTime ?? '').trim();
      const endTime = String(b.endTime ?? '').trim();
      if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6 || !startTime || !endTime || startTime >= endTime) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Horário de disponibilidade inválido.' });
      }

      const id = String(b.id || `slot_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`);
      await executeMysql(
        `INSERT INTO availability_slots (
          id, professional_id, day_of_week, start_time, end_time, is_active,
          start_date, end_date, is_social, social_rate
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          psychologistId,
          dayOfWeek,
          startTime,
          endTime,
          b.isActive === false ? 0 : 1,
          b.startDate ?? null,
          b.endDate ?? null,
          b.isSocial ? 1 : 0,
          b.socialRate !== undefined && b.socialRate !== null ? Number(b.socialRate) : null,
        ]
      );

      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM availability_slots WHERE id = ? LIMIT 1', [id]);
      return res.status(201).json({ slot: mapSlotRow(rows[0]) });
    } catch (error) {
      console.error('POST /api/slots error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.post('/api/slots/batch', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const list = Array.isArray(req.body?.slots) ? req.body.slots : [];
      if (list.length === 0) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Lista de horários vazia.' });
      }

      const createdIds: string[] = [];
      await withMysqlTransaction(async (conn) => {
        for (let i = 0; i < list.length; i++) {
          const b = list[i] ?? {};
          const psychologistId = String(b.psychologistId ?? req.authUser!.uid).trim();
          if (psychologistId !== req.authUser!.uid && !req.authUser!.isAdmin) {
            throw new Error('FORBIDDEN_SLOT_OWNER');
          }
          const dayOfWeek = Number(b.dayOfWeek);
          const startTime = String(b.startTime ?? '').trim();
          const endTime = String(b.endTime ?? '').trim();
          if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6 || !startTime || !endTime || startTime >= endTime) {
            throw new Error('INVALID_SLOT_ITEM');
          }
          const id = String(b.id || `slot_${Date.now().toString(36)}_${i}_${crypto.randomBytes(2).toString('hex')}`);
          await conn.execute(
            `INSERT INTO availability_slots (
              id, professional_id, day_of_week, start_time, end_time, is_active,
              start_date, end_date, is_social, social_rate
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              psychologistId,
              dayOfWeek,
              startTime,
              endTime,
              b.isActive === false ? 0 : 1,
              b.startDate ?? null,
              b.endDate ?? null,
              b.isSocial ? 1 : 0,
              b.socialRate !== undefined && b.socialRate !== null ? Number(b.socialRate) : null,
            ]
          );
          createdIds.push(id);
        }
      });

      const placeholders = createdIds.map(() => '?').join(',');
      const rows = await queryMysql<RowDataPacket[]>(
        `SELECT * FROM availability_slots WHERE id IN (${placeholders})`,
        createdIds
      );
      return res.status(201).json({ slots: rows.map(mapSlotRow) });
    } catch (error) {
      if (error instanceof Error && error.message === 'FORBIDDEN_SLOT_OWNER') {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      if (error instanceof Error && error.message === 'INVALID_SLOT_ITEM') {
        return res.status(400).json({ error: 'VALIDATION_ERROR' });
      }
      console.error('POST /api/slots/batch error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.patch('/api/slots/:id/toggle', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const slotId = String(req.params.id);
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM availability_slots WHERE id = ? LIMIT 1', [slotId]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      if (String(rows[0].professional_id) !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const nextActive = rows[0].is_active ? 0 : 1;
      await executeMysql('UPDATE availability_slots SET is_active = ? WHERE id = ?', [nextActive, slotId]);
      const updated = await queryMysql<RowDataPacket[]>('SELECT * FROM availability_slots WHERE id = ? LIMIT 1', [
        slotId,
      ]);
      return res.json({ slot: mapSlotRow(updated[0]) });
    } catch (error) {
      console.error('PATCH /api/slots/:id/toggle error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.delete('/api/slots/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const slotId = String(req.params.id);
      const rows = await queryMysql<RowDataPacket[]>(
        'SELECT professional_id FROM availability_slots WHERE id = ? LIMIT 1',
        [slotId]
      );
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      if (String(rows[0].professional_id) !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      await executeMysql('DELETE FROM availability_slots WHERE id = ?', [slotId]);
      return res.json({ deleted: true, id: slotId });
    } catch (error) {
      console.error('DELETE /api/slots/:id error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.post('/api/slots/batch-delete', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const slotIds: string[] = Array.isArray(req.body?.slotIds) ? req.body.slotIds.map(String) : [];
      if (slotIds.length === 0) return res.json({ deleted: 0 });
      await withMysqlTransaction(async (conn) => {
        for (const id of slotIds) {
          if (req.authUser!.isAdmin) {
            await conn.execute('DELETE FROM availability_slots WHERE id = ?', [id]);
          } else {
            await conn.execute('DELETE FROM availability_slots WHERE id = ? AND professional_id = ?', [
              id,
              req.authUser!.uid,
            ]);
          }
        }
      });
      return res.json({ deleted: slotIds.length });
    } catch (error) {
      console.error('POST /api/slots/batch-delete error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Appointments ---
  app.get('/api/appointments/busy', async (req: Request, res: Response) => {
    try {
      const profId = typeof req.query.professionalId === 'string' ? req.query.professionalId.trim() : '';
      const rows = profId
        ? await queryMysql<RowDataPacket[]>(
            "SELECT id, professional_id, date_str, start_time, end_time, status FROM appointments WHERE professional_id = ? AND status <> 'cancelled'",
            [profId]
          )
        : await queryMysql<RowDataPacket[]>(
            "SELECT id, professional_id, date_str, start_time, end_time, status FROM appointments WHERE status <> 'cancelled'"
          );
      return res.json({
        busySlots: rows.map((r) => ({
          id: String(r.id),
          psychologistId: String(r.professional_id),
          date: String(r.date_str),
          time: String(r.start_time),
          endTime: String(r.end_time),
          status: String(r.status),
        })),
      });
    } catch (error) {
      console.error('GET /api/appointments/busy error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.get('/api/appointments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM appointments ORDER BY date_str DESC, start_time DESC')
        : await queryMysql<RowDataPacket[]>(
            'SELECT * FROM appointments WHERE professional_id = ? OR patient_id = ? ORDER BY date_str DESC, start_time DESC',
            [req.authUser!.uid, req.authUser!.uid]
          );
      return res.json({ appointments: rows.map(mapAppointmentRow) });
    } catch (error) {
      console.error('GET /api/appointments error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/appointments', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const psychologistId = String(b.psychologistId ?? '').trim();
      const patientId = String(b.patientId ?? req.authUser!.uid).trim();
      if (patientId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const dateStr = String(b.date ?? '').trim();
      const startTime = String(b.time ?? '').trim();
      const endTime = String(b.endTime ?? '').trim();
      const patientName = String(b.patientName ?? '').trim();
      const patientEmail = String(b.patientEmail ?? '').trim().toLowerCase();
      const psychologistName = String(b.psychologistName ?? '').trim();

      if (
        !psychologistId ||
        !patientId ||
        !patientName ||
        !isValidEmail(patientEmail) ||
        !psychologistName ||
        !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) ||
        !startTime ||
        !endTime
      ) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Dados de agendamento inválidos.' });
      }

      const id = String(b.id || `apt_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`);
      const meetingType = b.meetingType === 'external' ? 'external' : 'native';

      const result = await withMysqlTransaction(async (conn) => {
        const [conflicts] = await conn.execute<RowDataPacket[]>(
          `SELECT id FROM appointments
           WHERE professional_id = ? AND date_str = ? AND start_time = ? AND status <> 'cancelled'
           FOR UPDATE`,
          [psychologistId, dateStr, startTime]
        );
        if (conflicts.length > 0) {
          return { conflict: true as const };
        }

        await conn.execute(
          `INSERT INTO appointments (
            id, professional_id, patient_id, patient_name, patient_email, patient_phone,
            professional_name, psychologist_avatar, psychologist_crp, professional_type, care_category,
            date_str, start_time, end_time, status, meeting_type, meeting_url,
            notes_from_patient, is_social, social_rate, price
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?, ?, ?, ?)`,
          [
            id,
            psychologistId,
            patientId,
            patientName,
            patientEmail,
            b.patientPhone ? String(b.patientPhone).trim() : null,
            psychologistName,
            b.psychologistAvatar ?? null,
            b.psychologistCrp ?? null,
            b.professionalType ?? null,
            b.careCategory ?? null,
            dateStr,
            startTime,
            endTime,
            meetingType,
            b.meetingUrl ?? null,
            b.notesFromPatient ?? null,
            b.isSocial ? 1 : 0,
            b.socialRate !== undefined && b.socialRate !== null ? Number(b.socialRate) : null,
            b.socialRate !== undefined && b.socialRate !== null ? Number(b.socialRate) : 0,
          ]
        );

        const [rows] = await conn.execute<RowDataPacket[]>('SELECT * FROM appointments WHERE id = ? LIMIT 1', [id]);
        return { conflict: false as const, appointment: mapAppointmentRow(rows[0]) };
      });

      if (result.conflict) {
        return res.status(409).json({
          error: 'SLOT_CONFLICT',
          message: 'Este horário acabou de ser reservado por outro paciente. Escolha outro horário.',
        });
      }
      return res.status(201).json({ appointment: result.appointment });
    } catch (error) {
      const errObj = error as { code?: string };
      if (errObj?.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
          error: 'SLOT_CONFLICT',
          message: 'Este horário acabou de ser reservado por outro paciente. Escolha outro horário.',
        });
      }
      if (errObj?.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({
          error: 'INVALID_REFERENCE',
          message: 'Paciente ou profissional não encontrado no banco de dados.',
        });
      }
      console.error('POST /api/appointments error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED', message: 'Erro ao gravar agendamento no MySQL.' });
    }
  });

  app.patch('/api/appointments/:id/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const aptId = String(req.params.id);
      const status = String(req.body?.status ?? '');
      if (!['scheduled', 'in_progress', 'completed', 'cancelled', 'no_show'].includes(status)) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Status de agendamento inválido.' });
      }
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM appointments WHERE id = ? LIMIT 1', [aptId]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });

      const apt = rows[0];
      const isParticipant =
        String(apt.professional_id) === req.authUser!.uid || String(apt.patient_id) === req.authUser!.uid;
      if (!isParticipant && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }

      await executeMysql('UPDATE appointments SET status = ? WHERE id = ?', [status, aptId]);
      const updated = await queryMysql<RowDataPacket[]>('SELECT * FROM appointments WHERE id = ? LIMIT 1', [aptId]);
      return res.json({ appointment: mapAppointmentRow(updated[0]) });
    } catch (error) {
      console.error('PATCH /api/appointments/:id/status error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Medical Records (PEP Simples) ---
  app.get('/api/medical-records', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM medical_records ORDER BY updated_at DESC')
        : await queryMysql<RowDataPacket[]>(
            'SELECT * FROM medical_records WHERE professional_id = ? ORDER BY updated_at DESC',
            [req.authUser!.uid]
          );
      return res.json({ records: rows.map(mapMedicalRecordRow) });
    } catch (error) {
      console.error('GET /api/medical-records error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/medical-records', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const professionalId = String(b.psychologistId ?? req.authUser!.uid).trim();
      if (professionalId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const patientId = String(b.patientId ?? '').trim();
      const appointmentId = String(b.appointmentId ?? '').trim();
      if (!patientId || !appointmentId) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'patientId e appointmentId são obrigatórios.' });
      }
      const id = String(b.id || `rec_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`);

      await executeMysql(
        `INSERT INTO medical_records (
          id, professional_id, patient_id, patient_name, appointment_id,
          professional_type, care_category, session_date,
          chief_complaint, clinical_evolution, private_notes, recommendations
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          patient_name = VALUES(patient_name),
          professional_type = VALUES(professional_type),
          care_category = VALUES(care_category),
          session_date = VALUES(session_date),
          chief_complaint = VALUES(chief_complaint),
          clinical_evolution = VALUES(clinical_evolution),
          private_notes = VALUES(private_notes),
          recommendations = VALUES(recommendations)`,
        [
          id,
          professionalId,
          patientId,
          String(b.patientName ?? '').trim(),
          appointmentId,
          b.professionalType ?? null,
          b.careCategory ?? null,
          String(b.sessionDate ?? ''),
          String(b.chiefComplaint ?? ''),
          String(b.clinicalEvolution ?? ''),
          String(b.privateNotes ?? ''),
          b.recommendations ?? null,
        ]
      );

      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM medical_records WHERE id = ? LIMIT 1', [id]);
      return res.status(201).json({ record: mapMedicalRecordRow(rows[0]) });
    } catch (error) {
      console.error('POST /api/medical-records error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Psychological Records (Prontuário Completo COFFITO/LGPD) ---
  app.get('/api/psychological-records', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM psychological_records ORDER BY updated_at DESC')
        : await queryMysql<RowDataPacket[]>(
            'SELECT * FROM psychological_records WHERE professional_id = ? ORDER BY updated_at DESC',
            [req.authUser!.uid]
          );
      return res.json({
        records: rows.map((r) => parseJsonCol(r.payload_json, null)).filter(Boolean),
      });
    } catch (error) {
      console.error('GET /api/psychological-records error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/psychological-records', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const record = req.body;
      if (!record?.id || !record?.patientId || !record?.professionalId) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Prontuário incompleto.' });
      }
      if (String(record.professionalId) !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }

      await executeMysql(
        `INSERT INTO psychological_records (
          id, patient_id, professional_id, status, closure_date, closure_reason,
          is_minor, is_encrypted, encryption_algorithm, retention_until, payload_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          status = VALUES(status),
          closure_date = VALUES(closure_date),
          closure_reason = VALUES(closure_reason),
          is_minor = VALUES(is_minor),
          is_encrypted = VALUES(is_encrypted),
          encryption_algorithm = VALUES(encryption_algorithm),
          retention_until = VALUES(retention_until),
          payload_json = VALUES(payload_json)`,
        [
          String(record.id),
          String(record.patientId),
          String(record.professionalId),
          String(record.status || 'active'),
          record.closureDate ?? null,
          record.closureReason ?? null,
          record.isMinor ? 1 : 0,
          record.isEncrypted === false ? 0 : 1,
          String(record.encryptionAlgorithm || 'AES-256-GCM'),
          String(record.retentionUntil || ''),
          JSON.stringify(record),
        ]
      );

      return res.status(201).json({ record });
    } catch (error) {
      console.error('POST /api/psychological-records error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Clinical Forms, Dispatches & Submissions ---
  app.get('/api/clinical-forms', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const isProf = isProfessionalRole(req.authUser!.role);
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM clinical_forms ORDER BY updated_at DESC')
        : isProf
        ? await queryMysql<RowDataPacket[]>(
            'SELECT * FROM clinical_forms WHERE professional_id = ? ORDER BY updated_at DESC',
            [req.authUser!.uid]
          )
        : await queryMysql<RowDataPacket[]>(
            `SELECT DISTINCT cf.* FROM clinical_forms cf
             INNER JOIN form_dispatches fd ON fd.form_id = cf.id
             WHERE fd.patient_id = ? AND cf.status = 'published'`,
            [req.authUser!.uid]
          );
      return res.json({ forms: rows.map(mapClinicalFormRow) });
    } catch (error) {
      console.error('GET /api/clinical-forms error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.get('/api/clinical-forms/public/:id', async (req: Request, res: Response) => {
    try {
      const rows = await queryMysql<RowDataPacket[]>(
        "SELECT * FROM clinical_forms WHERE id = ? AND status = 'published' LIMIT 1",
        [String(req.params.id)]
      );
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      return res.json({ form: mapClinicalFormRow(rows[0]) });
    } catch (error) {
      console.error('GET /api/clinical-forms/public/:id error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/clinical-forms', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const professionalId = String(b.professionalId ?? req.authUser!.uid).trim();
      if (professionalId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const title = String(b.title ?? '').trim();
      if (!b.id || !title || !Array.isArray(b.questions)) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Dados do formulário inválidos.' });
      }

      await executeMysql(
        `INSERT INTO clinical_forms (
          id, professional_id, professional_name, title, description, category,
          status, is_anonymous, allow_multiple_submissions, periodicity, questions_json, is_template
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          professional_name = VALUES(professional_name),
          title = VALUES(title),
          description = VALUES(description),
          category = VALUES(category),
          status = VALUES(status),
          is_anonymous = VALUES(is_anonymous),
          allow_multiple_submissions = VALUES(allow_multiple_submissions),
          periodicity = VALUES(periodicity),
          questions_json = VALUES(questions_json)`,
        [
          String(b.id),
          professionalId,
          String(b.professionalName ?? ''),
          title,
          b.description ?? null,
          String(b.category || 'general'),
          b.status === 'published' ? 'published' : 'draft',
          b.isAnonymous ? 1 : 0,
          b.allowMultipleSubmissions === false ? 0 : 1,
          String(b.periodicity || 'on_demand'),
          JSON.stringify(b.questions),
          0,
        ]
      );

      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM clinical_forms WHERE id = ? LIMIT 1', [String(b.id)]);
      return res.status(201).json({ form: mapClinicalFormRow(rows[0]) });
    } catch (error) {
      console.error('POST /api/clinical-forms error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.delete('/api/clinical-forms/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const formId = String(req.params.id);
      const rows = await queryMysql<RowDataPacket[]>('SELECT professional_id FROM clinical_forms WHERE id = ? LIMIT 1', [
        formId,
      ]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      if (String(rows[0].professional_id) !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      await executeMysql('DELETE FROM clinical_forms WHERE id = ?', [formId]);
      return res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /api/clinical-forms/:id error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.get('/api/form-dispatches', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const isProf = isProfessionalRole(req.authUser!.role);
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM form_dispatches ORDER BY sent_at DESC')
        : isProf
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM form_dispatches WHERE professional_id = ? ORDER BY sent_at DESC', [
            req.authUser!.uid,
          ])
        : await queryMysql<RowDataPacket[]>('SELECT * FROM form_dispatches WHERE patient_id = ? ORDER BY sent_at DESC', [
            req.authUser!.uid,
          ]);
      return res.json({ dispatches: rows.map(mapDispatchRow) });
    } catch (error) {
      console.error('GET /api/form-dispatches error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.get('/api/form-dispatches/token/:token', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const token = String(req.params.token);
      const dispRows = await queryMysql<RowDataPacket[]>('SELECT * FROM form_dispatches WHERE share_token = ? LIMIT 1', [
        token,
      ]);
      if (dispRows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      const dispatch = mapDispatchRow(dispRows[0]);
      if (
        dispatch.patientId !== req.authUser!.uid &&
        dispatch.professionalId !== req.authUser!.uid &&
        !req.authUser!.isAdmin
      ) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const formRows = await queryMysql<RowDataPacket[]>(
        "SELECT * FROM clinical_forms WHERE id = ? AND status = 'published' LIMIT 1",
        [dispatch.formId]
      );
      if (formRows.length === 0) return res.status(404).json({ error: 'FORM_NOT_PUBLISHED' });
      return res.json({ dispatch, form: mapClinicalFormRow(formRows[0]) });
    } catch (error) {
      console.error('GET /api/form-dispatches/token/:token error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/form-dispatches', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const professionalId = String(b.professionalId ?? req.authUser!.uid).trim();
      if (professionalId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      if (!b.id || !b.formId || !b.patientId || !b.shareToken) {
        return res.status(400).json({ error: 'VALIDATION_ERROR' });
      }
      await executeMysql(
        `INSERT INTO form_dispatches (
          id, form_id, form_title, professional_id, patient_id, patient_name,
          patient_email, sent_at, deadline, status, submission_count, share_token
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?)`,
        [
          String(b.id),
          String(b.formId),
          String(b.formTitle ?? ''),
          professionalId,
          String(b.patientId),
          String(b.patientName ?? ''),
          String(b.patientEmail ?? ''),
          toMysqlDateTime(b.sentAt),
          b.deadline ?? null,
          String(b.shareToken),
        ]
      );
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM form_dispatches WHERE id = ? LIMIT 1', [String(b.id)]);
      return res.status(201).json({ dispatch: mapDispatchRow(rows[0]) });
    } catch (error) {
      console.error('POST /api/form-dispatches error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.get('/api/form-submissions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const isProf = isProfessionalRole(req.authUser!.role);
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM form_submissions ORDER BY submitted_at DESC')
        : isProf
        ? await queryMysql<RowDataPacket[]>(
            'SELECT * FROM form_submissions WHERE professional_id = ? ORDER BY submitted_at DESC',
            [req.authUser!.uid]
          )
        : await queryMysql<RowDataPacket[]>(
            'SELECT * FROM form_submissions WHERE submitted_by_uid = ? ORDER BY submitted_at DESC',
            [req.authUser!.uid]
          );
      return res.json({ submissions: rows.map(mapSubmissionRow) });
    } catch (error) {
      console.error('GET /api/form-submissions error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/form-submissions', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      if (!b.id || !b.formId || !b.professionalId || !b.encryptedPayload) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Resposta clínica inválida.' });
      }
      const submittedByUid = req.authUser!.uid;
      const submittedAtMysql = toMysqlDateTime(b.submittedAt);

      await withMysqlTransaction(async (conn) => {
        await conn.execute(
          `INSERT INTO form_submissions (
            id, form_id, form_title, dispatch_id, professional_id, patient_id,
            submitted_by_uid, patient_name, patient_email, encrypted_payload,
            is_read_by_professional, submitted_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
          [
            String(b.id),
            String(b.formId),
            String(b.formTitle ?? ''),
            b.dispatchId ?? null,
            String(b.professionalId),
            String(b.patientId || submittedByUid),
            submittedByUid,
            String(b.patientName ?? ''),
            b.patientEmail ?? null,
            String(b.encryptedPayload),
            submittedAtMysql,
          ]
        );

        if (b.dispatchId) {
          await conn.execute(
            `UPDATE form_dispatches
             SET status = 'completed', submission_count = submission_count + 1, last_submitted_at = ?
             WHERE id = ?`,
            [submittedAtMysql, String(b.dispatchId)]
          );
        }
      });

      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM form_submissions WHERE id = ? LIMIT 1', [
        String(b.id),
      ]);
      return res.status(201).json({ submission: mapSubmissionRow(rows[0]) });
    } catch (error) {
      console.error('POST /api/form-submissions error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.patch('/api/form-submissions/:id/read', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const subId = String(req.params.id);
      const rows = await queryMysql<RowDataPacket[]>('SELECT professional_id FROM form_submissions WHERE id = ? LIMIT 1', [
        subId,
      ]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      if (String(rows[0].professional_id) !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const readAt = toMysqlDateTime();
      await executeMysql('UPDATE form_submissions SET is_read_by_professional = 1, read_at = ? WHERE id = ?', [
        readAt,
        subId,
      ]);
      return res.json({ updated: true, readAt: new Date().toISOString() });
    } catch (error) {
      console.error('PATCH /api/form-submissions/:id/read error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Clinic Units & Check-ins ---
  app.get('/api/clinic-units', async (_req: Request, res: Response) => {
    try {
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM clinic_units WHERE is_active = 1 ORDER BY created_at DESC');
      return res.json({ units: rows.map(mapClinicUnitRow) });
    } catch (error) {
      console.error('GET /api/clinic-units error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.get('/api/clinic-units/:id', async (req: Request, res: Response) => {
    try {
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM clinic_units WHERE id = ? LIMIT 1', [
        String(req.params.id),
      ]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      return res.json({ unit: mapClinicUnitRow(rows[0]) });
    } catch (error) {
      console.error('GET /api/clinic-units/:id error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/clinic-units', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const ownerId = String(b.createdByUserId || req.authUser!.uid).trim();
      if (ownerId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const tradeName = String(b.tradeName ?? '').trim();
      const legalName = String(b.legalName ?? tradeName).trim();
      const street = String(b.street ?? '').trim();
      const city = String(b.city ?? '').trim();
      const state = String(b.state ?? '').trim();
      if (!b.id || !tradeName || !street || !city || !state) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Dados da clínica incompletos.' });
      }

      const address = [street, b.number, b.neighborhood].filter(Boolean).join(', ');
      await executeMysql(
        `INSERT INTO clinic_units (
          id, owner_id, name, trade_name, legal_name, cnpj, cnes_number,
          technical_lead_name, technical_lead_crp, landline_phone, reception_whatsapp, institutional_email,
          photos_json, address, street, number, complement, neighborhood, city, state, zip_code,
          phone, latitude, longitude, operating_hours, accessibility_items_json, service_types_json,
          guest_wifi_name, guest_wifi_note, is_active
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        ON DUPLICATE KEY UPDATE
          name = VALUES(name),
          trade_name = VALUES(trade_name),
          legal_name = VALUES(legal_name),
          cnpj = VALUES(cnpj),
          cnes_number = VALUES(cnes_number),
          technical_lead_name = VALUES(technical_lead_name),
          technical_lead_crp = VALUES(technical_lead_crp),
          landline_phone = VALUES(landline_phone),
          reception_whatsapp = VALUES(reception_whatsapp),
          institutional_email = VALUES(institutional_email),
          photos_json = VALUES(photos_json),
          address = VALUES(address),
          street = VALUES(street),
          number = VALUES(number),
          complement = VALUES(complement),
          neighborhood = VALUES(neighborhood),
          city = VALUES(city),
          state = VALUES(state),
          zip_code = VALUES(zip_code),
          phone = VALUES(phone),
          latitude = VALUES(latitude),
          longitude = VALUES(longitude),
          operating_hours = VALUES(operating_hours),
          accessibility_items_json = VALUES(accessibility_items_json),
          service_types_json = VALUES(service_types_json),
          guest_wifi_name = VALUES(guest_wifi_name),
          guest_wifi_note = VALUES(guest_wifi_note)`,
        [
          String(b.id),
          ownerId,
          tradeName,
          tradeName,
          legalName,
          b.cnpj ?? null,
          b.cnesNumber ?? null,
          b.technicalLeadName ?? null,
          b.technicalLeadCrp ?? null,
          b.landlinePhone ?? null,
          b.receptionWhatsapp ?? null,
          b.institutionalEmail ?? null,
          jsonOrNull(b.photos || []),
          address,
          street,
          b.number ?? null,
          b.complement ?? null,
          b.neighborhood ?? null,
          city,
          state,
          b.zipCode ?? null,
          b.receptionWhatsapp || b.landlinePhone || null,
          b.coordinates?.lat ?? null,
          b.coordinates?.lng ?? null,
          b.operatingHours ?? null,
          jsonOrNull(b.accessibilityItems || []),
          jsonOrNull(b.serviceTypes || []),
          b.guestWifiName ?? null,
          b.guestWifiNote ?? null,
        ]
      );

      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM clinic_units WHERE id = ? LIMIT 1', [String(b.id)]);
      return res.status(201).json({ unit: mapClinicUnitRow(rows[0]) });
    } catch (error) {
      console.error('POST /api/clinic-units error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.delete('/api/clinic-units/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const unitId = String(req.params.id);
      const rows = await queryMysql<RowDataPacket[]>('SELECT owner_id FROM clinic_units WHERE id = ? LIMIT 1', [unitId]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      if (String(rows[0].owner_id) !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      await executeMysql('DELETE FROM clinic_units WHERE id = ?', [unitId]);
      return res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /api/clinic-units/:id error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.get('/api/clinic-checkins', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM clinic_checkins ORDER BY created_at DESC')
        : await queryMysql<RowDataPacket[]>(
            'SELECT * FROM clinic_checkins WHERE unit_owner_id = ? ORDER BY created_at DESC',
            [req.authUser!.uid]
          );
      return res.json({
        checkins: rows.map((r) => ({
          id: String(r.id),
          unitId: String(r.unit_id),
          unitOwnerId: r.unit_owner_id || undefined,
          unitTradeName: String(r.unit_trade_name),
          patientId: r.patient_id || undefined,
          patientName: String(r.patient_name),
          patientPhone: r.patient_phone || undefined,
          targetProfessionalName: String(r.target_professional_name),
          createdAt: toIsoString(r.created_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/clinic-checkins error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/clinic-checkins', async (req: Request, res: Response) => {
    try {
      const b = req.body ?? {};
      const unitId = String(b.unitId ?? '').trim();
      const unitTradeName = String(b.unitTradeName ?? '').trim();
      const patientName = String(b.patientName ?? '').trim();
      const targetProfessionalName = String(b.targetProfessionalName ?? '').trim();

      if (!unitId || !unitTradeName || !patientName || !targetProfessionalName) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Preencha todos os campos do check-in.' });
      }

      const id = String(b.id || `chk_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`);
      await executeMysql(
        `INSERT INTO clinic_checkins (
          id, unit_id, unit_owner_id, unit_trade_name, patient_id, patient_name, patient_phone, target_professional_name
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          unitId,
          b.unitOwnerId ?? null,
          unitTradeName,
          b.patientId ?? null,
          patientName,
          b.patientPhone ?? null,
          targetProfessionalName,
        ]
      );

      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM clinic_checkins WHERE id = ? LIMIT 1', [id]);
      const r = rows[0];
      return res.status(201).json({
        checkin: {
          id: String(r.id),
          unitId: String(r.unit_id),
          unitOwnerId: r.unit_owner_id || undefined,
          unitTradeName: String(r.unit_trade_name),
          patientId: r.patient_id || undefined,
          patientName: String(r.patient_name),
          patientPhone: r.patient_phone || undefined,
          targetProfessionalName: String(r.target_professional_name),
          createdAt: toIsoString(r.created_at),
        },
      });
    } catch (error) {
      console.error('POST /api/clinic-checkins error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Mood Tracker ---
  app.get('/api/mood-entries', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM mood_entries ORDER BY entry_date ASC')
        : await queryMysql<RowDataPacket[]>('SELECT * FROM mood_entries WHERE patient_id = ? ORDER BY entry_date ASC', [
            req.authUser!.uid,
          ]);
      return res.json({ entries: rows.map(mapMoodRow) });
    } catch (error) {
      console.error('GET /api/mood-entries error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/mood-entries', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const patientId = String(b.patientId || req.authUser!.uid).trim();
      if (patientId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const dateStr = String(b.date ?? '').trim();
      const mood = Number(b.mood);
      const energyText = b.energy;
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) ||
        !Number.isInteger(mood) ||
        mood < 1 ||
        mood > 5 ||
        (energyText !== undefined && !['low', 'moderate', 'high'].includes(String(energyText)))
      ) {
        return res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Registro do diário inválido.' });
      }

      const id = String(b.id || `mood_${patientId}_${dateStr}`);
      const energyNum = energyText === 'low' ? 1 : energyText === 'moderate' ? 2 : energyText === 'high' ? 3 : null;

      await executeMysql(
        `INSERT INTO mood_entries (
          id, patient_id, entry_date, entry_timestamp, mobility_score, energy_level,
          energy_level_text, feelings_json, factors_json, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
          entry_timestamp = VALUES(entry_timestamp),
          mobility_score = VALUES(mobility_score),
          energy_level = VALUES(energy_level),
          energy_level_text = VALUES(energy_level_text),
          feelings_json = VALUES(feelings_json),
          factors_json = VALUES(factors_json),
          notes = VALUES(notes)`,
        [
          id,
          patientId,
          dateStr,
          String(b.timestamp || new Date().toISOString()),
          mood,
          energyNum,
          energyText ?? null,
          jsonOrNull(b.feelings || []),
          jsonOrNull(b.factors || []),
          b.note ?? null,
        ]
      );

      const rows = await queryMysql<RowDataPacket[]>(
        'SELECT * FROM mood_entries WHERE patient_id = ? AND entry_date = ? LIMIT 1',
        [patientId, dateStr]
      );
      return res.status(201).json({ entry: mapMoodRow(rows[0]) });
    } catch (error) {
      console.error('POST /api/mood-entries error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.delete('/api/mood-entries/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const entryId = String(req.params.id);
      const rows = await queryMysql<RowDataPacket[]>('SELECT patient_id FROM mood_entries WHERE id = ? LIMIT 1', [
        entryId,
      ]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      if (String(rows[0].patient_id) !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      await executeMysql('DELETE FROM mood_entries WHERE id = ?', [entryId]);
      return res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /api/mood-entries/:id error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Chat Messages ---
  app.get('/api/chat-messages', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const appointmentId = String(req.query.appointmentId ?? '').trim();
      if (!appointmentId) return res.status(400).json({ error: 'VALIDATION_ERROR' });

      const aptRows = await queryMysql<RowDataPacket[]>(
        'SELECT professional_id, patient_id FROM appointments WHERE id = ? LIMIT 1',
        [appointmentId]
      );
      if (aptRows.length === 0) return res.json({ messages: [] });
      const isParticipant =
        String(aptRows[0].professional_id) === req.authUser!.uid ||
        String(aptRows[0].patient_id) === req.authUser!.uid;
      if (!isParticipant && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }

      const rows = await queryMysql<RowDataPacket[]>(
        'SELECT * FROM chat_messages WHERE appointment_id = ? ORDER BY sent_at ASC',
        [appointmentId]
      );
      return res.json({
        messages: rows.map((r) => ({
          id: String(r.id),
          appointmentId: String(r.appointment_id),
          senderId: String(r.sender_id),
          senderName: String(r.sender_name),
          senderRole: String(r.sender_role),
          text: String(r.message_text),
          timestamp: toIsoString(r.sent_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/chat-messages error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/chat-messages', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const appointmentId = String(b.appointmentId ?? '').trim();
      const text = String(b.text ?? '').trim();
      if (!appointmentId || !text) {
        return res.status(400).json({ error: 'VALIDATION_ERROR' });
      }
      const aptRows = await queryMysql<RowDataPacket[]>(
        'SELECT professional_id, patient_id FROM appointments WHERE id = ? LIMIT 1',
        [appointmentId]
      );
      if (aptRows.length === 0) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });
      const isParticipant =
        String(aptRows[0].professional_id) === req.authUser!.uid ||
        String(aptRows[0].patient_id) === req.authUser!.uid;
      if (!isParticipant && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }

      const id = String(b.id || `msg_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`);
      await executeMysql(
        `INSERT INTO chat_messages (id, appointment_id, sender_id, sender_name, sender_role, message_text)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, appointmentId, req.authUser!.uid, String(b.senderName ?? ''), req.authUser!.role, text]
      );
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM chat_messages WHERE id = ? LIMIT 1', [id]);
      const r = rows[0];
      return res.status(201).json({
        message: {
          id: String(r.id),
          appointmentId: String(r.appointment_id),
          senderId: String(r.sender_id),
          senderName: String(r.sender_name),
          senderRole: String(r.sender_role),
          text: String(r.message_text),
          timestamp: toIsoString(r.sent_at),
        },
      });
    } catch (error) {
      console.error('POST /api/chat-messages error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Patient Invites ---
  app.get('/api/patient-invites', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const rows = req.authUser!.isAdmin
        ? await queryMysql<RowDataPacket[]>('SELECT * FROM patient_invites ORDER BY created_at DESC')
        : await queryMysql<RowDataPacket[]>(
            'SELECT * FROM patient_invites WHERE professional_id = ? OR patient_id = ? ORDER BY created_at DESC',
            [req.authUser!.uid, req.authUser!.uid]
          );
      return res.json({
        invites: rows.map((r) => ({
          id: String(r.id),
          professionalId: String(r.professional_id),
          professionalName: String(r.professional_name),
          patientId: String(r.patient_id),
          patientName: String(r.patient_name),
          message: String(r.message),
          proposedDate: r.proposed_date || undefined,
          proposedTime: r.proposed_time || undefined,
          profileLink: String(r.profile_link),
          status: String(r.status),
          createdAt: toIsoString(r.created_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/patient-invites error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/patient-invites', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const professionalId = String(b.professionalId || req.authUser!.uid).trim();
      if (professionalId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      if (!b.patientId || !b.message || !b.profileLink) {
        return res.status(400).json({ error: 'VALIDATION_ERROR' });
      }
      const id = String(b.id || `inv_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`);
      await executeMysql(
        `INSERT INTO patient_invites (
          id, professional_id, professional_name, patient_id, patient_name,
          message, proposed_date, proposed_time, profile_link, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [
          id,
          professionalId,
          String(b.professionalName ?? ''),
          String(b.patientId),
          String(b.patientName ?? ''),
          String(b.message),
          b.proposedDate ?? null,
          b.proposedTime ?? null,
          String(b.profileLink),
        ]
      );
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM patient_invites WHERE id = ? LIMIT 1', [id]);
      const r = rows[0];
      return res.status(201).json({
        invite: {
          id: String(r.id),
          professionalId: String(r.professional_id),
          professionalName: String(r.professional_name),
          patientId: String(r.patient_id),
          patientName: String(r.patient_name),
          message: String(r.message),
          proposedDate: r.proposed_date || undefined,
          proposedTime: r.proposed_time || undefined,
          profileLink: String(r.profile_link),
          status: String(r.status),
          createdAt: toIsoString(r.created_at),
        },
      });
    } catch (error) {
      console.error('POST /api/patient-invites error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.patch('/api/patient-invites/:id/status', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const inviteId = String(req.params.id);
      const status = String(req.body?.status ?? '');
      if (!['pending', 'accepted', 'declined'].includes(status)) {
        return res.status(400).json({ error: 'VALIDATION_ERROR' });
      }
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM patient_invites WHERE id = ? LIMIT 1', [inviteId]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      const inv = rows[0];
      if (
        String(inv.patient_id) !== req.authUser!.uid &&
        String(inv.professional_id) !== req.authUser!.uid &&
        !req.authUser!.isAdmin
      ) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      await executeMysql('UPDATE patient_invites SET status = ? WHERE id = ?', [status, inviteId]);
      return res.json({ updated: true, status });
    } catch (error) {
      console.error('PATCH /api/patient-invites/:id/status error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Testimonials ---
  app.get('/api/testimonials', async (req: Request, res: Response) => {
    try {
      const profId = typeof req.query.professionalId === 'string' ? req.query.professionalId.trim() : '';
      const rows = profId
        ? await queryMysql<RowDataPacket[]>(
            'SELECT * FROM testimonials WHERE professional_id = ? ORDER BY created_at DESC',
            [profId]
          )
        : await queryMysql<RowDataPacket[]>('SELECT * FROM testimonials ORDER BY created_at DESC');
      return res.json({
        testimonials: rows.map((r) => ({
          id: String(r.id),
          professionalId: String(r.professional_id),
          patientId: String(r.patient_id),
          patientName: String(r.patient_name),
          isAnonymousInitials: Boolean(r.is_anonymous_initials),
          rating: Number(r.rating),
          comment: String(r.comment),
          careType: r.care_type || undefined,
          createdAt: toIsoString(r.created_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/testimonials error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.post('/api/testimonials', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const b = req.body ?? {};
      const patientId = String(b.patientId || req.authUser!.uid).trim();
      if (patientId !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      const rating = Number(b.rating);
      const comment = String(b.comment ?? '').trim();
      if (!b.professionalId || !comment || !Number.isFinite(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: 'VALIDATION_ERROR' });
      }
      const id = String(b.id || `tst_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`);
      await executeMysql(
        `INSERT INTO testimonials (
          id, professional_id, patient_id, patient_name, is_anonymous_initials, rating, comment, care_type
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          String(b.professionalId),
          patientId,
          String(b.patientName ?? ''),
          b.isAnonymousInitials ? 1 : 0,
          rating,
          comment,
          b.careType ?? null,
        ]
      );
      const rows = await queryMysql<RowDataPacket[]>('SELECT * FROM testimonials WHERE id = ? LIMIT 1', [id]);
      const r = rows[0];
      return res.status(201).json({
        testimonial: {
          id: String(r.id),
          professionalId: String(r.professional_id),
          patientId: String(r.patient_id),
          patientName: String(r.patient_name),
          isAnonymousInitials: Boolean(r.is_anonymous_initials),
          rating: Number(r.rating),
          comment: String(r.comment),
          careType: r.care_type || undefined,
          createdAt: toIsoString(r.created_at),
        },
      });
    } catch (error) {
      console.error('POST /api/testimonials error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.delete('/api/testimonials/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const id = String(req.params.id);
      const rows = await queryMysql<RowDataPacket[]>('SELECT patient_id FROM testimonials WHERE id = ? LIMIT 1', [id]);
      if (rows.length === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      if (String(rows[0].patient_id) !== req.authUser!.uid && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }
      await executeMysql('DELETE FROM testimonials WHERE id = ?', [id]);
      return res.json({ deleted: true });
    } catch (error) {
      console.error('DELETE /api/testimonials/:id error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  async function deleteUserCascadeTx(conn: PoolConnection, uid: string): Promise<void> {
    await conn.execute(
      `DELETE FROM call_sessions
       WHERE psychologist_id = ? OR patient_id = ?
          OR appointment_id IN (SELECT id FROM appointments WHERE professional_id = ? OR patient_id = ?)`,
      [uid, uid, uid, uid]
    );
    await conn.execute(
      `DELETE FROM chat_messages
       WHERE sender_id = ?
          OR appointment_id IN (SELECT id FROM appointments WHERE professional_id = ? OR patient_id = ?)`,
      [uid, uid, uid]
    );
    await conn.execute('DELETE FROM medical_records WHERE professional_id = ? OR patient_id = ?', [uid, uid]);
    await conn.execute('DELETE FROM psychological_records WHERE professional_id = ? OR patient_id = ?', [uid, uid]);
    await conn.execute('DELETE FROM appointments WHERE professional_id = ? OR patient_id = ?', [uid, uid]);
    await conn.execute('DELETE FROM mood_entries WHERE patient_id = ?', [uid]);
    await conn.execute('DELETE FROM availability_slots WHERE professional_id = ?', [uid]);
    await conn.execute(
      `DELETE FROM clinic_checkins
       WHERE unit_owner_id = ? OR patient_id = ?
          OR unit_id IN (SELECT id FROM clinic_units WHERE owner_id = ?)`,
      [uid, uid, uid]
    );
    await conn.execute('DELETE FROM clinic_units WHERE owner_id = ?', [uid]);
    await conn.execute(
      `DELETE FROM form_submissions
       WHERE professional_id = ? OR patient_id = ? OR submitted_by_uid = ?
          OR form_id IN (SELECT id FROM clinical_forms WHERE professional_id = ?)`,
      [uid, uid, uid, uid]
    );
    await conn.execute(
      `DELETE FROM form_dispatches
       WHERE professional_id = ? OR patient_id = ?
          OR form_id IN (SELECT id FROM clinical_forms WHERE professional_id = ?)`,
      [uid, uid, uid]
    );
    await conn.execute('DELETE FROM clinical_forms WHERE professional_id = ?', [uid]);
    await conn.execute('DELETE FROM patient_invites WHERE professional_id = ? OR patient_id = ?', [uid, uid]);
    await conn.execute('DELETE FROM testimonials WHERE professional_id = ? OR patient_id = ?', [uid, uid]);
    await conn.execute('DELETE FROM matching_profiles WHERE patient_id = ?', [uid]);
    await conn.execute('DELETE FROM public_professionals WHERE id = ?', [uid]);
    await conn.execute('DELETE FROM users WHERE id = ?', [uid]);
  }

  app.delete('/api/users/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const uid = req.authUser!.uid;
      await withMysqlTransaction((conn) => deleteUserCascadeTx(conn, uid));
      return res.json({ deleted: true, id: uid });
    } catch (error) {
      const errObj = error as { code?: string; message?: string };
      console.error('DELETE /api/users/me error:', errObj?.code, errObj?.message);
      return res.status(500).json({
        error: 'DB_WRITE_FAILED',
        errorCode: errObj?.code || 'UNKNOWN',
        message: 'Erro ao excluir conta no MySQL.',
      });
    }
  });

  app.delete('/api/admin/users/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser!.isAdmin) {
      return res.status(403).json({ error: 'FORBIDDEN' });
    }
    try {
      const targetId = String(req.params.id);
      await withMysqlTransaction((conn) => deleteUserCascadeTx(conn, targetId));
      return res.json({ deleted: true, id: targetId });
    } catch (error) {
      console.error('DELETE /api/admin/users/:id error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED', message: 'Erro ao excluir usuário no MySQL.' });
    }
  });

  // --- Call Sessions (WebRTC Signaling via MySQL) ---
  app.get('/api/call-sessions/:appointmentId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const appointmentId = String(req.params.appointmentId);
      const aptRows = await queryMysql<RowDataPacket[]>(
        'SELECT professional_id, patient_id FROM appointments WHERE id = ? LIMIT 1',
        [appointmentId]
      );
      if (aptRows.length === 0) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });

      const isParticipant =
        String(aptRows[0].professional_id) === req.authUser!.uid ||
        String(aptRows[0].patient_id) === req.authUser!.uid;
      if (!isParticipant && !req.authUser!.isAdmin) {
        return res.status(403).json({ error: 'FORBIDDEN' });
      }

      const rows = await queryMysql<RowDataPacket[]>(
        'SELECT * FROM call_sessions WHERE appointment_id = ? LIMIT 1',
        [appointmentId]
      );
      if (rows.length === 0) return res.json({ session: null });
      const r = rows[0];
      return res.json({
        session: {
          appointmentId: String(r.appointment_id),
          psychologistId: String(r.psychologist_id),
          patientId: String(r.patient_id),
          offer: parseJsonCol(r.offer_json, undefined),
          answer: parseJsonCol(r.answer_json, undefined),
          offerCandidates: parseJsonCol(r.offer_candidates_json, []),
          answerCandidates: parseJsonCol(r.answer_candidates_json, []),
          updatedAt: toIsoString(r.updated_at),
        },
      });
    } catch (error) {
      console.error('GET /api/call-sessions/:appointmentId error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.put('/api/call-sessions/:appointmentId', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const appointmentId = String(req.params.appointmentId);
      const b = req.body ?? {};
      const result = await withMysqlTransaction(async (conn) => {
        const [aptRows] = await conn.execute<RowDataPacket[]>(
          'SELECT professional_id, patient_id FROM appointments WHERE id = ? LIMIT 1',
          [appointmentId]
        );
        if (aptRows.length === 0) return { notFound: true as const };

        const profId = String(aptRows[0].professional_id);
        const patId = String(aptRows[0].patient_id);
        const isParticipant = profId === req.authUser!.uid || patId === req.authUser!.uid;
        if (!isParticipant && !req.authUser!.isAdmin) {
          return { forbidden: true as const };
        }

        const [existingRows] = await conn.execute<RowDataPacket[]>(
          'SELECT * FROM call_sessions WHERE appointment_id = ? LIMIT 1 FOR UPDATE',
          [appointmentId]
        );

        const existing = existingRows[0];
        const nextOffer = b.offer !== undefined ? b.offer : parseJsonCol(existing?.offer_json, null);
        const nextAnswer = b.answer !== undefined ? b.answer : parseJsonCol(existing?.answer_json, null);
        const offerCandidates = parseJsonCol<unknown[]>(existing?.offer_candidates_json, []);
        const answerCandidates = parseJsonCol<unknown[]>(existing?.answer_candidates_json, []);

        if (b.offerCandidate) {
          offerCandidates.push(b.offerCandidate);
        }
        if (b.answerCandidate) {
          answerCandidates.push(b.answerCandidate);
        }

        await conn.execute(
          `INSERT INTO call_sessions (
            appointment_id, psychologist_id, patient_id, offer_json, answer_json,
            offer_candidates_json, answer_candidates_json
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            offer_json = VALUES(offer_json),
            answer_json = VALUES(answer_json),
            offer_candidates_json = VALUES(offer_candidates_json),
            answer_candidates_json = VALUES(answer_candidates_json)`,
          [
            appointmentId,
            profId,
            patId,
            jsonOrNull(nextOffer),
            jsonOrNull(nextAnswer),
            JSON.stringify(offerCandidates),
            JSON.stringify(answerCandidates),
          ]
        );

        return { ok: true as const };
      });

      if ('notFound' in result) return res.status(404).json({ error: 'APPOINTMENT_NOT_FOUND' });
      if ('forbidden' in result) return res.status(403).json({ error: 'FORBIDDEN' });
      return res.json({ updated: true });
    } catch (error) {
      console.error('PUT /api/call-sessions/:appointmentId error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  // --- Contact Us ---
  app.get('/api/admin/contact', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser!.isAdmin) {
      return res.status(403).json({ error: 'FORBIDDEN' });
    }
    try {
      const rows = await queryMysql<RowDataPacket[]>(
        'SELECT * FROM contact_inquiries ORDER BY created_at DESC'
      );
      return res.json({
        inquiries: rows.map((r) => ({
          id: String(r.id),
          name: String(r.name),
          email: String(r.email),
          phone: r.phone || undefined,
          subject: String(r.subject),
          message: String(r.message),
          protocol: String(r.protocol),
          status: String(r.status || 'pending'),
          createdAt: toIsoString(r.created_at),
        })),
      });
    } catch (error) {
      console.error('GET /api/admin/contact error:', error);
      return res.status(500).json({ error: 'DB_READ_FAILED' });
    }
  });

  app.delete('/api/admin/contact/:id', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser!.isAdmin) {
      return res.status(403).json({ error: 'FORBIDDEN' });
    }
    try {
      const id = String(req.params.id);
      const result = await executeMysql('DELETE FROM contact_inquiries WHERE id = ?', [id]);
      if (result.affectedRows === 0) return res.status(404).json({ error: 'NOT_FOUND' });
      return res.json({ deleted: true, id });
    } catch (error) {
      console.error('DELETE /api/admin/contact/:id error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED' });
    }
  });

  app.post('/api/contact', async (req: Request, res: Response) => {
    try {
      const b = req.body ?? {};
      const name = String(b.name ?? '').trim();
      const email = String(b.email ?? '').trim().toLowerCase();
      const phone = String(b.phone ?? '').trim() || null;
      const subject = String(b.subject ?? '').trim();
      const message = String(b.message ?? '').trim();

      if (!name || !isValidEmail(email) || !subject || message.length < 10) {
        return res.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Preencha nome, e-mail válido, assunto e mensagem com pelo menos 10 caracteres.',
        });
      }

      const id = `inq_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
      const protocol = `#DF-${crypto.randomInt(100000, 999999)}`;

      await executeMysql(
        `INSERT INTO contact_inquiries (id, name, email, phone, subject, message, protocol, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')`,
        [id, name, email, phone, subject, message, protocol]
      );

      return res.status(201).json({
        success: true,
        id,
        protocol,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('POST /api/contact error:', error);
      return res.status(500).json({ error: 'DB_WRITE_FAILED', message: 'Erro ao gravar contato no MySQL.' });
    }
  });

  // Catch unmatched /api/* routes as JSON 404 before SPA fallback
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Endpoint de API não encontrado.' });
  });
}
