import {
  ClinicalForm,
  FormDispatch,
  FormSubmission,
  QuestionAnswer,
} from '../types/clinicalForm';
import { UserRole, isProfessionalRole } from '../types';
import { recordSecurity } from './recordSecurity';
import { apiRequest } from './apiClient';
import {
  db,
  auth,
  isFirebaseConfigured,
  OperationType,
  handleFirestoreError,
  stripUndefinedDeep,
} from './firebase';
import {
  doc,
  getDoc,
  getDocs,
  setDoc,
  deleteDoc,
  collection,
  onSnapshot,
  query,
  where,
  Unsubscribe,
} from 'firebase/firestore';

class ClinicalFormStorageService {
  private formsCache: ClinicalForm[] = [];
  private dispatchesCache: FormDispatch[] = [];
  private submissionsCache: FormSubmission[] = [];
  private listeners: Set<() => void> = new Set();
  private unsubs: Unsubscribe[] = [];
  private activeUid: string | null = null;

  private async hydrateSubmissionAnswers(sub: FormSubmission): Promise<FormSubmission> {
    if (sub.answers && sub.answers.length > 0) return sub;
    if (!sub.encryptedPayload) return { ...sub, answers: [] };

    try {
      const scopeId = `${sub.formId}:${sub.professionalId}`;
      const jsonStr = await recordSecurity.decryptClinicalText(sub.encryptedPayload, { scopeId });
      const parsed = jsonStr ? (JSON.parse(jsonStr) as QuestionAnswer[]) : [];
      return { ...sub, answers: Array.isArray(parsed) ? parsed : [] };
    } catch {
      return { ...sub, answers: [] };
    }
  }

  public startAuthSync(uid: string, role: UserRole, isAdmin = false): void {
    if (!isFirebaseConfigured || !db) {
      this.activeUid = uid;
      Promise.all([
        apiRequest<{ forms: ClinicalForm[] }>('/api/clinical-forms'),
        apiRequest<{ dispatches: FormDispatch[] }>('/api/form-dispatches'),
        apiRequest<{ submissions: FormSubmission[] }>('/api/form-submissions'),
      ])
        .then(async ([formsRes, dispRes, subsRes]) => {
          this.formsCache = Array.isArray(formsRes.forms) ? formsRes.forms : [];
          this.dispatchesCache = Array.isArray(dispRes.dispatches) ? dispRes.dispatches : [];
          const rawSubs = Array.isArray(subsRes.submissions) ? subsRes.submissions : [];
          this.submissionsCache = await Promise.all(rawSubs.map(s => this.hydrateSubmissionAnswers(s)));
          this.notify();
        })
        .catch(err => {
          console.error('Erro ao carregar formulários clínicos do MySQL:', err);
        });
      return;
    }

    if (this.activeUid === uid && this.unsubs.length > 0) return;
    this.stopAuthSync();
    this.activeUid = uid;

    const isProf = isProfessionalRole(role);

    if (isProf || isAdmin) {
      const formsQ = isAdmin
        ? collection(db, 'clinicalForms')
        : query(collection(db, 'clinicalForms'), where('professionalId', '==', uid));
      this.unsubs.push(
        onSnapshot(
          formsQ,
          snapshot => {
            const docs: ClinicalForm[] = [];
            snapshot.forEach(d => docs.push(d.data() as ClinicalForm));
            this.formsCache = docs;
            this.notify();
          },
          err => handleFirestoreError(err, OperationType.LIST, 'clinicalForms')
        )
      );

      const dispQ = isAdmin
        ? collection(db, 'formDispatches')
        : query(collection(db, 'formDispatches'), where('professionalId', '==', uid));
      this.unsubs.push(
        onSnapshot(
          dispQ,
          snapshot => {
            const docs: FormDispatch[] = [];
            snapshot.forEach(d => docs.push(d.data() as FormDispatch));
            this.dispatchesCache = docs;
            this.notify();
          },
          err => handleFirestoreError(err, OperationType.LIST, 'formDispatches')
        )
      );

      const subQ = isAdmin
        ? collection(db, 'formSubmissions')
        : query(collection(db, 'formSubmissions'), where('professionalId', '==', uid));
      this.unsubs.push(
        onSnapshot(
          subQ,
          async snapshot => {
            const rawDocs: FormSubmission[] = [];
            snapshot.forEach(d => rawDocs.push(d.data() as FormSubmission));
            this.submissionsCache = await Promise.all(rawDocs.map(s => this.hydrateSubmissionAnswers(s)));
            this.notify();
          },
          err => handleFirestoreError(err, OperationType.LIST, 'formSubmissions')
        )
      );
    } else {
      const dispQ = query(collection(db, 'formDispatches'), where('patientId', '==', uid));
      this.unsubs.push(
        onSnapshot(
          dispQ,
          async snapshot => {
            const docs: FormDispatch[] = [];
            snapshot.forEach(d => docs.push(d.data() as FormDispatch));
            this.dispatchesCache = docs;
            const formIds = Array.from(new Set(docs.map(d => d.formId)));
            await Promise.all(formIds.map(fid => this.fetchPublishedFormById(fid)));
            this.notify();
          },
          err => handleFirestoreError(err, OperationType.LIST, 'formDispatches')
        )
      );

      const subQ = query(collection(db, 'formSubmissions'), where('submittedByUid', '==', uid));
      this.unsubs.push(
        onSnapshot(
          subQ,
          async snapshot => {
            const rawDocs: FormSubmission[] = [];
            snapshot.forEach(d => rawDocs.push(d.data() as FormSubmission));
            this.submissionsCache = await Promise.all(rawDocs.map(s => this.hydrateSubmissionAnswers(s)));
            this.notify();
          },
          err => handleFirestoreError(err, OperationType.LIST, 'formSubmissions')
        )
      );
    }
  }

  public stopAuthSync(): void {
    this.unsubs.forEach(u => {
      try {
        u();
      } catch {
        // ignore
      }
    });
    this.unsubs = [];
    this.activeUid = null;
    this.formsCache = [];
    this.dispatchesCache = [];
    this.submissionsCache = [];
    this.notify();
  }

  private notify(): void {
    this.listeners.forEach(l => {
      try {
        l();
      } catch {
        // ignore
      }
    });
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getFormsByProfessional(professionalId: string): ClinicalForm[] {
    return this.formsCache.filter(f => f.professionalId === professionalId);
  }

  getFormById(formId: string, professionalId?: string): ClinicalForm | undefined {
    const form = this.formsCache.find(f => f.id === formId);
    if (!form) return undefined;
    if (professionalId && form.professionalId !== professionalId) {
      return undefined;
    }
    return form;
  }

  getPublishedFormForPatient(formId: string): ClinicalForm | undefined {
    const form = this.formsCache.find(f => f.id === formId);
    if (!form || form.status !== 'published') return undefined;
    return form;
  }

  async fetchPublishedFormById(formId: string): Promise<ClinicalForm | undefined> {
    const cached = this.getPublishedFormForPatient(formId);
    if (cached) return cached;
    if (!isFirebaseConfigured || !db) {
      try {
        const res = await apiRequest<{ form: ClinicalForm }>(
          `/api/clinical-forms/public/${encodeURIComponent(formId)}`
        );
        if (res?.form && res.form.status === 'published') {
          this.formsCache = [res.form, ...this.formsCache.filter(f => f.id !== res.form.id)];
          this.notify();
          return res.form;
        }
      } catch {
        return undefined;
      }
      return undefined;
    }
    try {
      const snap = await getDoc(doc(db, 'clinicalForms', formId));
      if (snap.exists()) {
        const form = snap.data() as ClinicalForm;
        if (form.status === 'published') {
          this.formsCache = [form, ...this.formsCache.filter(f => f.id !== form.id)];
          this.notify();
          return form;
        }
      }
    } catch {
      // handled gracefully when not permitted
    }
    return undefined;
  }

  async fetchDispatchByTokenAsync(shareToken: string): Promise<{ form?: ClinicalForm; dispatch?: FormDispatch } | null> {
    const cachedDisp = this.getDispatchByToken(shareToken);
    if (cachedDisp) {
      const form = await this.fetchPublishedFormById(cachedDisp.formId);
      return form ? { form, dispatch: cachedDisp } : null;
    }
    if (!isFirebaseConfigured || !db) {
      try {
        const res = await apiRequest<{ dispatch: FormDispatch; form: ClinicalForm }>(
          `/api/form-dispatches/token/${encodeURIComponent(shareToken)}`
        );
        if (res?.dispatch && res?.form) {
          this.dispatchesCache = [res.dispatch, ...this.dispatchesCache.filter(d => d.id !== res.dispatch.id)];
          this.formsCache = [res.form, ...this.formsCache.filter(f => f.id !== res.form.id)];
          this.notify();
          return { form: res.form, dispatch: res.dispatch };
        }
      } catch {
        return null;
      }
      return null;
    }
    const uid = auth?.currentUser?.uid;
    if (!uid) return null;
    try {
      const q = query(collection(db, 'formDispatches'), where('patientId', '==', uid));
      const snap = await getDocs(q);
      const dispDoc = snap.docs
        .map(d => d.data() as FormDispatch)
        .find(d => d.shareToken === shareToken);
      if (!dispDoc) return null;
      this.dispatchesCache = [dispDoc, ...this.dispatchesCache.filter(d => d.id !== dispDoc.id)];
      const form = await this.fetchPublishedFormById(dispDoc.formId);
      return form ? { form, dispatch: dispDoc } : null;
    } catch {
      return null;
    }
  }

  async saveForm(form: ClinicalForm): Promise<ClinicalForm> {
    const now = new Date().toISOString();
    const updatedForm: ClinicalForm = stripUndefinedDeep({
      ...form,
      updatedAt: now,
      createdAt: form.createdAt || now,
    });

    if (isFirebaseConfigured && db) {
      const index = this.formsCache.findIndex(f => f.id === updatedForm.id);
      if (index >= 0) {
        this.formsCache[index] = updatedForm;
      } else {
        this.formsCache.unshift(updatedForm);
      }
      this.notify();
      try {
        await setDoc(doc(db, 'clinicalForms', updatedForm.id), updatedForm);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `clinicalForms/${updatedForm.id}`);
      }
      return updatedForm;
    }

    const res = await apiRequest<{ form: ClinicalForm }>('/api/clinical-forms', {
      method: 'POST',
      body: JSON.stringify(updatedForm),
    });
    const persisted = res.form || updatedForm;
    const index = this.formsCache.findIndex(f => f.id === persisted.id);
    if (index >= 0) {
      this.formsCache[index] = persisted;
    } else {
      this.formsCache.unshift(persisted);
    }
    this.notify();
    return persisted;
  }

  async duplicateForm(formId: string, professionalId: string, professionalName: string): Promise<ClinicalForm> {
    const original = this.getFormById(formId, professionalId);
    if (!original) {
      throw new Error('Formulário não encontrado ou você não tem permissão para duplicá-lo.');
    }

    const now = new Date().toISOString();
    const duplicated: ClinicalForm = {
      ...original,
      id: 'form_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      professionalId,
      professionalName,
      title: `${original.title} (Cópia)`,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
      questions: original.questions.map(q => ({
        ...q,
        id: 'q_' + Math.random().toString(36).substring(2, 8),
      })),
    };

    return this.saveForm(duplicated);
  }

  async deleteForm(formId: string, professionalId: string): Promise<void> {
    const form = this.getFormById(formId, professionalId);
    if (!form) {
      throw new Error('Acesso negado: você só pode excluir formulários de sua autoria.');
    }

    if (isFirebaseConfigured && db) {
      this.formsCache = this.formsCache.filter(f => f.id !== formId);
      this.notify();
      try {
        await deleteDoc(doc(db, 'clinicalForms', formId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `clinicalForms/${formId}`);
      }
      return;
    }

    await apiRequest<{ deleted: boolean }>(`/api/clinical-forms/${encodeURIComponent(formId)}`, {
      method: 'DELETE',
    });
    this.formsCache = this.formsCache.filter(f => f.id !== formId);
    this.notify();
  }

  async dispatchForm(params: {
    formId: string;
    professionalId: string;
    patientId: string;
    patientName: string;
    patientEmail: string;
    deadline?: string;
  }): Promise<FormDispatch> {
    const form = this.getFormById(params.formId, params.professionalId);
    if (!form) {
      throw new Error('Formulário não encontrado ou sem permissão de envio.');
    }
    if (form.status !== 'published') {
      throw new Error('Não é possível enviar um formulário com status de Rascunho. Publique-o primeiro.');
    }

    const sentAt = new Date().toISOString();
    const shareToken = 'tok_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 8);

    const dispatch: FormDispatch = stripUndefinedDeep({
      id: 'disp_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      formId: form.id,
      formTitle: form.title,
      professionalId: params.professionalId,
      patientId: params.patientId,
      patientName: params.patientName,
      patientEmail: params.patientEmail,
      sentAt,
      deadline: params.deadline,
      status: 'pending',
      submissionCount: 0,
      shareToken,
    });

    if (isFirebaseConfigured && db) {
      this.dispatchesCache.unshift(dispatch);
      this.notify();
      try {
        await setDoc(doc(db, 'formDispatches', dispatch.id), dispatch);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `formDispatches/${dispatch.id}`);
      }
      return dispatch;
    }

    const res = await apiRequest<{ dispatch: FormDispatch }>('/api/form-dispatches', {
      method: 'POST',
      body: JSON.stringify(dispatch),
    });
    const persisted = res.dispatch || dispatch;
    this.dispatchesCache.unshift(persisted);
    this.notify();
    return persisted;
  }

  getDispatchesByProfessional(professionalId: string): FormDispatch[] {
    return this.dispatchesCache.filter(d => d.professionalId === professionalId);
  }

  getDispatchesByPatient(patientId: string): FormDispatch[] {
    return this.dispatchesCache.filter(d => d.patientId === patientId);
  }

  getDispatchByToken(shareToken: string): FormDispatch | undefined {
    return this.dispatchesCache.find(d => d.shareToken === shareToken);
  }

  getDispatchById(dispatchId: string): FormDispatch | undefined {
    return this.dispatchesCache.find(d => d.id === dispatchId);
  }

  async submitFormResponse(params: {
    formId: string;
    dispatchId?: string;
    patientId: string;
    patientName: string;
    patientEmail?: string;
    answers: QuestionAnswer[];
  }): Promise<FormSubmission> {
    const form = this.getPublishedFormForPatient(params.formId) || (await this.fetchPublishedFormById(params.formId));
    if (!form) {
      throw new Error('Formulário não encontrado ou não está disponível para preenchimento.');
    }

    const submitterUid = auth?.currentUser?.uid || this.activeUid || params.patientId;
    const submittedAt = new Date().toISOString();

    const plainJson = JSON.stringify(params.answers);
    const encryptedPayload = await recordSecurity.encryptClinicalText(plainJson, {
      scopeId: `${form.id}:${form.professionalId}`,
    });

    const isAnon = Boolean(form.isAnonymous);
    const submissionId = 'sub_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6);

    const docPayload: FormSubmission = stripUndefinedDeep({
      id: submissionId,
      formId: form.id,
      formTitle: form.title,
      dispatchId: params.dispatchId,
      professionalId: form.professionalId,
      patientId: isAnon ? `anon_${submitterUid}` : params.patientId,
      submittedByUid: submitterUid,
      patientName: isAnon ? 'Paciente Anônimo' : params.patientName,
      patientEmail: isAnon ? undefined : params.patientEmail,
      submittedAt,
      encryptedPayload,
      isReadByProfessional: false,
    });

    const hydratedSubmission: FormSubmission = {
      ...docPayload,
      answers: params.answers,
    };

    if (isFirebaseConfigured && db) {
      if (params.dispatchId) {
        const dispatch = this.dispatchesCache.find(d => d.id === params.dispatchId);
        if (dispatch) {
          const updatedDispatch: FormDispatch = {
            ...dispatch,
            status: 'completed',
            submissionCount: (dispatch.submissionCount || 0) + 1,
            lastSubmittedAt: submittedAt,
          };
          this.dispatchesCache = this.dispatchesCache.map(d => (d.id === dispatch.id ? updatedDispatch : d));
          try {
            await setDoc(doc(db, 'formDispatches', dispatch.id), stripUndefinedDeep(updatedDispatch), { merge: true });
          } catch (err) {
            handleFirestoreError(err, OperationType.UPDATE, `formDispatches/${dispatch.id}`);
          }
        }
      }

      this.submissionsCache.unshift(hydratedSubmission);
      this.notify();
      try {
        await setDoc(doc(db, 'formSubmissions', docPayload.id), docPayload);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `formSubmissions/${docPayload.id}`);
      }
      return hydratedSubmission;
    }

    const res = await apiRequest<{ submission: FormSubmission }>('/api/form-submissions', {
      method: 'POST',
      body: JSON.stringify(docPayload),
    });

    if (params.dispatchId) {
      this.dispatchesCache = this.dispatchesCache.map(d =>
        d.id === params.dispatchId
          ? {
              ...d,
              status: 'completed',
              submissionCount: (d.submissionCount || 0) + 1,
              lastSubmittedAt: submittedAt,
            }
          : d
      );
    }

    const finalSub: FormSubmission = {
      ...(res.submission || docPayload),
      answers: params.answers,
    };
    this.submissionsCache.unshift(finalSub);
    this.notify();
    return finalSub;
  }

  getSubmissionsByProfessional(professionalId: string): FormSubmission[] {
    return this.submissionsCache.filter(s => s.professionalId === professionalId);
  }

  getSubmissionsByPatientAndForm(
    patientId: string,
    formId: string,
    professionalId: string
  ): FormSubmission[] {
    return this.submissionsCache
      .filter(
        s =>
          s.patientId === patientId &&
          s.formId === formId &&
          s.professionalId === professionalId
      )
      .sort((a, b) => new Date(a.submittedAt).getTime() - new Date(b.submittedAt).getTime());
  }

  getSubmissionsByPatient(patientId: string): FormSubmission[] {
    return this.submissionsCache
      .filter(s => s.patientId === patientId || s.submittedByUid === patientId)
      .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime());
  }

  async markSubmissionAsRead(submissionId: string, professionalId: string): Promise<void> {
    const sub = this.submissionsCache.find(
      s => s.id === submissionId && s.professionalId === professionalId
    );
    if (sub && !sub.isReadByProfessional) {
      const readAt = new Date().toISOString();
      sub.isReadByProfessional = true;
      sub.readAt = readAt;
      this.notify();
      if (isFirebaseConfigured && db) {
        try {
          await setDoc(
            doc(db, 'formSubmissions', sub.id),
            { isReadByProfessional: true, readAt },
            { merge: true }
          );
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `formSubmissions/${sub.id}`);
        }
      } else {
        await apiRequest<{ updated: boolean }>(
          `/api/form-submissions/${encodeURIComponent(sub.id)}/read`,
          { method: 'PATCH' }
        );
      }
    }
  }

  getUnreadSubmissionsCount(professionalId: string): number {
    return this.submissionsCache.filter(
      s => s.professionalId === professionalId && !s.isReadByProfessional
    ).length;
  }
}

export const clinicalFormStorage = new ClinicalFormStorageService();
