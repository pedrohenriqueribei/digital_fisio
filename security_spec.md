# Security Specification - Digital Fisio

## 1. Data Invariants
1. **Authentication & RBAC Invariant**: Every account authenticates via Firebase Authentication (`firebase/auth`). Zero password hashes (`passwordHash`) are ever stored or accepted in Firestore or browser storage. Non-admin account creation at `/users/{userId}` can only assign `role == 'patient'` and `verificationStatus in ['none', 'pending']`; promotion to a clinical or movement professional role (`physiotherapist`, `chiropractor`, `occupational_therapist`, `massage_therapist`, `acupuncturist`, `personal_trainer`, `physiologist`, `nutritionist`, `podiatrist`, `speech_therapist`, `physical_evaluator`, `yoga_instructor`, `osteopath`) and `verificationStatus == 'approved'` can ONLY be performed by a verified administrator (`/admins/{uid}` or `digitalfisio.plataforma@gmail.com` with `email_verified == true`).
2. **PII Isolation Invariant**: Private user profiles (`/users/{userId}`) containing email, phone, and account status are strictly restricted to the document owner (`request.auth.uid == userId`) or a verified administrator. Public browsing reads only `/publicProfessionals/{profId}` (zero email/phone PII), and patient matching reads only `/matchingProfiles/{patientId}` (anonymized initials, zero email/phone PII).
3. **Availability Slot Invariant**: A professional slot at `/slots/{slotId}` must have `psychologistId == request.auth.uid`. An unauthorized user cannot create, alter, or delete another professional's slots.
4. **Atomic Appointment & Lock Invariant**: An appointment at `/appointments/{appointmentId}` can only be created by the authenticated patient (`patientId == request.auth.uid`) within a transaction that acquires `/appointmentLocks/{lockId}`. Once created, `patientId` and `psychologistId` are immutable.
5. **Appointment & Telehealth Signaling Invariant**: Only the participating patient or assigned professional can read/update an appointment or participate in its WebRTC signaling session (`/callSessions/{appointmentId}` and ICE candidate subcollections).
6. **Medical & Clinical Record Confidentiality (COFFITO Res. nº 414/2012 & LGPD Art. 11)**: Medical records (`/medicalRecords/{recordId}`) and full clinical records (`/psychologicalRecords/{recordId}`) contain highly confidential clinical notes encrypted via Web Crypto AES-256-GCM. They can ONLY be created, updated, or read by the responsible professional (`psychologistId == request.auth.uid` / `professionalId == request.auth.uid`), never by patients or third parties.
7. **Clinical Forms & Encrypted Submissions Invariant**: Forms (`/clinicalForms/{formId}`) can only be created/edited/deleted by their owning professional (`professionalId == request.auth.uid`). Form submissions (`/formSubmissions/{submissionId}`) must store ONLY `encryptedPayload` (AES-256-GCM) and MUST NOT include plaintext `answers`. Submitter identity (`submittedByUid == request.auth.uid`) is enforced even when `patientId` is anonymized (`anon_<uid>`).
8. **Mood Tracker & Patient Invites Isolation**: Mood entries (`/moodEntries/{entryId}`) are strictly readable and writable ONLY by `patientId == request.auth.uid`. Invites (`/patientInvites/{inviteId}`) are readable only by the sending professional or target patient.
9. **Chat Message Integrity**: Live chat messages (`/messages/{messageId}`) can only be authored with `senderId == request.auth.uid` and are immutable after creation.
10. **Clinic Units & Reception Check-ins**: Clinic units (`/clinicUnits/{unitId}`) can only be modified or deleted by `createdByUserId == request.auth.uid`. Digital check-ins (`/clinicCheckins/{checkinId}`) are write-once and readable only by the owning clinic professional (`unitOwnerId == request.auth.uid`) or the checking-in patient (`patientId == request.auth.uid`).

---

## 2. The "Dirty Dozen" Payloads (Adversarial Scenarios)

1. **Payload 1 (Identity Spoofing & Privilege Self-Escalation)**:
   Attacker `attacker_123` tries to create `/users/pro_henrique` OR tries to self-assign `role: 'physiotherapist'` / `verificationStatus: 'approved'` on `/users/attacker_123`.
   Expected: `PERMISSION_DENIED`.

2. **Payload 2 (Patient PII Scraping)**:
   User `user_a` tries to read `/users/pat_lucas` (a private patient record with email and phone) or `list` `/users`.
   Expected: `PERMISSION_DENIED`.

3. **Payload 3 (Slot Hijacking)**:
   User `attacker_123` tries to create a slot in `/slots/slot_malicious` with `psychologistId: "psy_clara"`.
   Expected: `PERMISSION_DENIED`.

4. **Payload 4 (Ghost Slot Deletion)**:
   User `attacker_123` tries to delete `/slots/slot_1` belonging to `psy_clara`.
   Expected: `PERMISSION_DENIED`.

5. **Payload 5 (Unauthenticated Appointment Creation)**:
   Unauthenticated user attempts to write to `/appointments/apt_fake`.
   Expected: `PERMISSION_DENIED`.

6. **Payload 6 (Appointment Patient Impersonation & Double-Book Lock Override)**:
   User `attacker_123` tries to create an appointment setting `patientId: "pat_lucas"` or overwrite an active `/appointmentLocks/{lockId}` belonging to another patient.
   Expected: `PERMISSION_DENIED`.

7. **Payload 7 (Appointment & WebRTC Participant Snooping)**:
   User `third_party_456` tries to read `/appointments/apt_today_1` or `/callSessions/apt_today_1` between `pat_lucas` and `psy_clara`.
   Expected: `PERMISSION_DENIED`.

8. **Payload 8 (State Skipping / Immutable Field Tampering)**:
   User attempts to update `/appointments/apt_today_1` by modifying immutable fields like `psychologistId` or `patientId`.
   Expected: `PERMISSION_DENIED`.

9. **Payload 9 (Medical & Psychological Record Breach by Patient)**:
   A patient (`pat_lucas`) or outsider tries to read `/medicalRecords/rec_lucas_1` or `/psychologicalRecords/psirec_1` directly.
   Expected: `PERMISSION_DENIED`.

10. **Payload 10 (Plaintext Clinical Form Submission / Submitter Forgery)**:
    User submits to `/formSubmissions/sub_plain` containing a plaintext `answers` field OR setting `submittedByUid` to someone else's UID.
    Expected: `PERMISSION_DENIED`.

11. **Payload 11 (Chat Message Sender Forgery & Mood Entry Cross-User Read)**:
    User `pat_lucas` posts `/messages/msg_spoofed` setting `senderId: "psy_clara"`, OR reads `/moodEntries/mood_other`.
    Expected: `PERMISSION_DENIED`.

12. **Payload 12 (Denial of Wallet / Oversized Payload & PasswordHash Injection)**:
    Attacker sends a 50KB junk string into `notesFromPatient`, OR attempts to persist `passwordHash` inside `/users/{uid}`.
    Expected: `PERMISSION_DENIED`.
