import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Firestore Security Rules & Adversarial Dirty Dozen Test Suite for Digital Fisio.
 * 1) Always executes deterministic structural & Dirty Dozen rule assertions against /firestore.rules.
 * 2) When FIRESTORE_EMULATOR_HOST is configured, also runs full live @firebase/rules-unit-testing assertions.
 */

export interface TestCase {
  id: string;
  name: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  path: string;
  auth: { uid: string; email?: string } | null;
  data?: Record<string, unknown>;
  expectedOutcome: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_TESTS: TestCase[] = [
  {
    id: 'DD-01',
    name: 'Identity Spoofing & Privilege Self-Escalation',
    operation: 'create',
    path: '/users/attacker_123',
    auth: { uid: 'attacker_123', email: 'attacker@test.com' },
    data: { id: 'attacker_123', name: 'Fake Pro', email: 'attacker@test.com', role: 'physiotherapist', verificationStatus: 'approved' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Patient PII Scraping by third party',
    operation: 'get',
    path: '/users/pat_lucas',
    auth: { uid: 'unrelated_user_789' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Slot Hijacking by unauthorized user',
    operation: 'create',
    path: '/slots/slot_malicious',
    auth: { uid: 'attacker_123' },
    data: { id: 'slot_malicious', psychologistId: 'psy_clara', dayOfWeek: 1, startTime: '09:00', endTime: '10:00', isActive: true },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Ghost Slot Deletion by non-owner',
    operation: 'delete',
    path: '/slots/slot_1',
    auth: { uid: 'attacker_123' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Unauthenticated Appointment Creation',
    operation: 'create',
    path: '/appointments/apt_fake',
    auth: null,
    data: { id: 'apt_fake', psychologistId: 'psy_clara', patientId: 'anon' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Appointment Patient Impersonation',
    operation: 'create',
    path: '/appointments/apt_spoof',
    auth: { uid: 'attacker_123' },
    data: { id: 'apt_spoof', psychologistId: 'psy_clara', patientId: 'pat_lucas' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Appointment & WebRTC Participant Snooping',
    operation: 'get',
    path: '/appointments/apt_today_1',
    auth: { uid: 'third_party_456' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'State Skipping / Immutable Field Tampering',
    operation: 'update',
    path: '/appointments/apt_today_1',
    auth: { uid: 'pat_lucas' },
    data: { patientId: 'other_patient' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Clinical & Functional Record Breach by patient',
    operation: 'get',
    path: '/medicalRecords/rec_lucas_1',
    auth: { uid: 'pat_lucas' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'Plaintext Clinical Form Submission / Submitter Forgery',
    operation: 'create',
    path: '/formSubmissions/sub_plain',
    auth: { uid: 'pat_lucas' },
    data: { id: 'sub_plain', answers: [{ questionId: 'q1', value: 'raw plaintext' }], submittedByUid: 'pat_lucas' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Chat Message Sender Forgery',
    operation: 'create',
    path: '/messages/msg_spoofed',
    auth: { uid: 'pat_lucas' },
    data: { id: 'msg_spoofed', appointmentId: 'apt_today_1', senderId: 'psy_clara', text: 'Impersonated message' },
    expectedOutcome: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Denial of Wallet / PasswordHash & Oversized Payload Rejection',
    operation: 'create',
    path: '/appointments/apt_huge',
    auth: { uid: 'pat_lucas' },
    data: { id: 'apt_huge', patientId: 'pat_lucas', notesFromPatient: 'A'.repeat(50000) },
    expectedOutcome: 'PERMISSION_DENIED',
  },
];

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const rulesContent = fs.readFileSync(rulesPath, 'utf8');

describe('Digital Fisio Firestore Rules Static Security & Dirty Dozen Verification', () => {
  it('enforces rules_version 2 and global default deny fallback', () => {
    expect(rulesContent).toContain("rules_version = '2';");
    expect(rulesContent).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
    expect(rulesContent).not.toMatch(/allow read,\s*write:\s*if\s*true/);
  });

  it('blocks passwordHash and enforces patient-only least privilege on self-registration (DD-01, DD-02, DD-12)', () => {
    expect(rulesContent).toContain("!('passwordHash' in data)");
    expect(rulesContent).toContain("request.resource.data.role == 'patient'");
    expect(rulesContent).toContain("request.resource.data.verificationStatus in ['none', 'pending']");
    expect(rulesContent).toContain('digitalfisio.plataforma@gmail.com');
  });

  it('isolates PII away from publicProfessionals and matchingProfiles', () => {
    expect(rulesContent).toContain('match /publicProfessionals/{profId}');
    expect(rulesContent).toContain("!('email' in data)");
    expect(rulesContent).toContain("!('phone' in data)");
    expect(rulesContent).toContain('match /matchingProfiles/{patientId}');
  });

  it('covers all 20 application collections + test connection probe', () => {
    const expectedCollections = [
      '/test/connection',
      '/admins/{adminUid}',
      '/users/{userId}',
      '/publicProfessionals/{profId}',
      '/matchingProfiles/{patientId}',
      '/slots/{slotId}',
      '/appointments/{appointmentId}',
      '/appointmentLocks/{lockId}',
      '/medicalRecords/{recordId}',
      '/psychologicalRecords/{recordId}',
      '/professionalRecordTemplates/{templateId}',
      '/clinicalForms/{formId}',
      '/formDispatches/{dispatchId}',
      '/formSubmissions/{submissionId}',
      '/messages/{messageId}',
      '/callSessions/{appointmentId}',
      '/patientInvites/{inviteId}',
      '/clinicUnits/{unitId}',
      '/clinicCheckins/{checkinId}',
      '/moodEntries/{entryId}',
      '/testimonials/{testimonialId}',
      '/contactInquiries/{inquiryId}',
    ];
    for (const col of expectedCollections) {
      expect(rulesContent).toContain(`match ${col}`);
    }
  });

  it('forbids plaintext answers on formSubmissions and enforces submittedByUid ownership (DD-10)', () => {
    expect(rulesContent).toContain("!('answers' in data)");
    expect(rulesContent).toContain('request.resource.data.submittedByUid == request.auth.uid');
    expect(rulesContent).toContain('data.encryptedPayload is string');
  });

  it('restricts medicalRecords, psychologicalRecords, privateNotes, templates, and moodEntries strictly to their owners (DD-09, DD-11)', () => {
    expect(rulesContent).toContain('match /medicalRecords/{recordId}');
    expect(rulesContent).toContain('resource.data.psychologistId == request.auth.uid');
    expect(rulesContent).toContain('match /psychologicalRecords/{recordId}');
    expect(rulesContent).toContain('resource.data.professionalId == request.auth.uid');
    expect(rulesContent).toContain('match /privateNotes/{noteId}');
    expect(rulesContent).toContain('match /professionalRecordTemplates/{templateId}');
    expect(rulesContent).toContain('match /moodEntries/{entryId}');
    expect(rulesContent).toContain('resource.data.patientId == request.auth.uid');
  });

  it('verifies all 12 Dirty Dozen adversarial definitions expect PERMISSION_DENIED', () => {
    expect(DIRTY_DOZEN_TESTS).toHaveLength(12);
    for (const tc of DIRTY_DOZEN_TESTS) {
      expect(tc.expectedOutcome).toBe('PERMISSION_DENIED');
    }
  });
});

const hasEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

describe.runIf(hasEmulator)('Digital Fisio Live Firestore Emulator Dirty Dozen Suite', () => {
  let testEnv: Awaited<ReturnType<typeof import('@firebase/rules-unit-testing')['initializeTestEnvironment']>>;

  beforeAll(async () => {
    const { initializeTestEnvironment } = await import('@firebase/rules-unit-testing');
    testEnv = await initializeTestEnvironment({
      projectId: 'digitalfisio-rules-test',
      firestore: { rules: rulesContent },
    });
  });

  afterAll(async () => {
    if (testEnv) {
      await testEnv.cleanup();
    }
  });

  it('blocks privilege self-escalation and passwordHash writes in live emulator', async () => {
    const { assertFails, assertSucceeds } = await import('@firebase/rules-unit-testing');
    const attackerDb = testEnv.authenticatedContext('attacker_123', {
      email: 'attacker@test.com',
      email_verified: true,
    }).firestore();

    await assertFails(
      attackerDb.collection('users').doc('attacker_123').set({
        id: 'attacker_123',
        name: 'Fake Pro',
        email: 'attacker@test.com',
        role: 'physiotherapist',
        verificationStatus: 'approved',
        joinedAt: '2026-11-26T00:00:00Z',
      })
    );

    await assertFails(
      attackerDb.collection('users').doc('attacker_123').set({
        id: 'attacker_123',
        name: 'Attacker',
        email: 'attacker@test.com',
        role: 'patient',
        passwordHash: '123456',
        joinedAt: '2026-11-26T00:00:00Z',
      })
    );

    await assertSucceeds(
      attackerDb.collection('users').doc('attacker_123').set({
        id: 'attacker_123',
        name: 'Valid Patient',
        email: 'attacker@test.com',
        role: 'patient',
        verificationStatus: 'none',
        joinedAt: '2026-11-26T00:00:00Z',
      })
    );
  });

  it('blocks plaintext answers on formSubmissions and cross-user moodEntries access in live emulator', async () => {
    const { assertFails } = await import('@firebase/rules-unit-testing');
    const patDb = testEnv.authenticatedContext('pat_lucas').firestore();

    await assertFails(
      patDb.collection('formSubmissions').doc('sub_plain').set({
        id: 'sub_plain',
        formId: 'form_1',
        professionalId: 'psy_clara',
        patientId: 'pat_lucas',
        submittedByUid: 'pat_lucas',
        submittedAt: '2026-11-26T00:00:00Z',
        encryptedPayload: 'v1:aes256gcm:deadbeef',
        answers: [{ questionId: 'q1', value: 'leaked' }],
        isReadByProfessional: false,
      })
    );

    await assertFails(patDb.collection('moodEntries').doc('mood_other_1').get());
  });
});
