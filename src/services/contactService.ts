import { ContactFormData, ContactSubmissionResult } from '../types/contact';
import { apiRequest } from './apiClient';
import {
  db,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
  stripUndefinedDeep,
} from './firebase';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';

/**
 * Service to handle Contact Us ("Fale Conosco") submissions persisted in MySQL `digital_fisio`.
 */
export const contactService = {
  async submitInquiry(data: ContactFormData): Promise<ContactSubmissionResult> {
    if (isFirebaseConfigured && db) {
      const randomSuffix = Math.floor(100000 + Math.random() * 900000);
      const protocol = `#DF-${randomSuffix}`;
      const nowIso = new Date().toISOString();
      try {
        await addDoc(collection(db, 'contactInquiries'), {
          ...stripUndefinedDeep({
            id: `inq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: data.name.trim(),
            email: data.email.trim().toLowerCase(),
            phone: data.phone.trim(),
            subject: data.subject,
            message: data.message.trim(),
            protocol,
            status: 'pending',
            createdAt: nowIso,
          }),
          firestoreTimestamp: serverTimestamp(),
        });
      } catch (fbErr) {
        handleFirestoreError(fbErr, OperationType.CREATE, 'contactInquiries');
      }
      return {
        success: true,
        protocol,
        createdAt: nowIso,
      };
    }

    return apiRequest<ContactSubmissionResult>('/api/contact', {
      method: 'POST',
      body: JSON.stringify({
        name: data.name.trim(),
        email: data.email.trim().toLowerCase(),
        phone: data.phone.trim(),
        subject: data.subject,
        message: data.message.trim(),
      }),
    });
  },
};
