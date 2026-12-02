import { ContactFormData, ContactInquiry, ContactSubmissionResult } from '../types/contact';
import {
  db,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
  stripUndefinedDeep,
} from './firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

const LOCAL_CONTACT_KEY = 'digitalfisio_contact_inquiries_v1';

/**
 * Service to handle Contact Us ("Fale Conosco") submissions.
 */
export const contactService = {
  async submitInquiry(data: ContactFormData): Promise<ContactSubmissionResult> {
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const protocol = `#DF-${randomSuffix}`;
    const nowIso = new Date().toISOString();

    const newInquiry: ContactInquiry = {
      id: `inq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      name: data.name.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone.trim(),
      subject: data.subject,
      message: data.message.trim(),
      protocol,
      status: 'pending',
      createdAt: nowIso,
    };

    if (isFirebaseConfigured && db) {
      try {
        await addDoc(collection(db, 'contactInquiries'), {
          ...stripUndefinedDeep(newInquiry),
          firestoreTimestamp: serverTimestamp(),
        });
      } catch (fbErr) {
        handleFirestoreError(fbErr, OperationType.CREATE, 'contactInquiries');
      }
    } else {
      try {
        const existingRaw = localStorage.getItem(LOCAL_CONTACT_KEY);
        const existing = existingRaw ? (JSON.parse(existingRaw) as ContactInquiry[]) : [];
        localStorage.setItem(LOCAL_CONTACT_KEY, JSON.stringify([newInquiry, ...existing]));
      } catch {
        // ignore storage errors
      }
    }

    return {
      success: true,
      protocol,
      createdAt: nowIso,
    };
  },
};
