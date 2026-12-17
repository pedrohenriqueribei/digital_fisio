import { apiRequest } from './apiClient';
import {
  AdminAuthStatus,
  AdminOverviewResponse,
  PlatformSettings,
  PublicPlatformConfig,
  SaasPlan,
  SaasPlanInput,
} from '../types/admin';
import { ClinicUnit } from '../types/clinicUnit';
import { ContactInquiry } from '../types/contact';
import { User } from '../types';

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: 'default',
  platformName: 'Digital Fisio',
  platformTagline: 'Fisioterapia, Reabilitação Física & Saúde Integrada',
  institutionalCnpj: '',
  dpoEmail: 'privacidade@digitalfisio.com.br',
  contactEmail: 'suporte@digitalfisio.com.br',
  contactWhatsapp: '(11) 98765-4321',
  contactPhone: '(11) 4002-8922',
  supportHoursWeekday: 'Segunda a Sexta: 08h às 20h',
  supportHoursSaturday: 'Sábados: 08h às 14h',
  headquartersCity: 'São Paulo - SP',
  headquartersAddress: '',
  responseSlaText: 'Resposta média em até 24h úteis',
  emergencyNotice:
    'Em caso de trauma grave, perda súbita de força ou emergência clínica, procure atendimento imediato (SAMU 192 / CVV 188).',
  allowPatientRegistration: true,
  allowProfessionalRegistration: true,
  requireProfessionalApproval: false,
  requireEmailVerification: false,
  maintenanceMode: false,
  maintenanceMessage: '',
  defaultSessionDuration: 50,
  platformFeePercent: 0,
  termsVersion: '2026.1',
  privacyVersion: '2026.1',
  updatedAt: new Date().toISOString(),
};

class AdminService {
  private publicConfigCache: PublicPlatformConfig = {
    settings: DEFAULT_PLATFORM_SETTINGS,
    plans: [],
  };
  private listeners = new Set<() => void>();
  private initialLoaded = false;

  public getPublicConfigSnapshot(): PublicPlatformConfig {
    return this.publicConfigCache;
  }

  public subscribePublicConfig(cb: () => void): () => void {
    this.listeners.add(cb);
    if (!this.initialLoaded) {
      this.refreshPublicConfig().catch(() => {});
    }
    return () => {
      this.listeners.delete(cb);
    };
  }

  private notify(): void {
    this.listeners.forEach(cb => cb());
  }

  public async refreshPublicConfig(): Promise<PublicPlatformConfig> {
    try {
      const res = await apiRequest<PublicPlatformConfig>('/api/platform/public-config');
      if (res && res.settings) {
        this.publicConfigCache = {
          settings: { ...DEFAULT_PLATFORM_SETTINGS, ...res.settings },
          plans: Array.isArray(res.plans) ? res.plans : [],
        };
        this.initialLoaded = true;
        this.notify();
      }
    } catch {
      // keep fallback settings silently if offline
    }
    return this.publicConfigCache;
  }

  public async getAuthStatus(): Promise<AdminAuthStatus> {
    return apiRequest<AdminAuthStatus>('/api/admin/auth/status');
  }

  public async bootstrapAdmin(email: string, password: string): Promise<{ user: User; token: string }> {
    return apiRequest<{ user: User; token: string }>('/api/admin/auth/bootstrap', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  }

  public async fetchOverview(): Promise<AdminOverviewResponse> {
    return apiRequest<AdminOverviewResponse>('/api/admin/overview');
  }

  public async fetchUsers(): Promise<User[]> {
    const res = await apiRequest<{ users: User[] }>('/api/admin/users');
    return Array.isArray(res.users) ? res.users : [];
  }

  public async updateUser(
    id: string,
    payload: Partial<
      Pick<
        User,
        | 'name'
        | 'role'
        | 'professionalType'
        | 'registrationNumber'
        | 'crp'
        | 'city'
        | 'state'
        | 'phone'
        | 'verificationStatus'
        | 'verificationRejectionReason'
        | 'isAcceptingNewPatients'
        | 'accountStatus'
        | 'subscriptionPlanId'
        | 'subscriptionStatus'
        | 'subscriptionBillingCycle'
      >
    >
  ): Promise<User> {
    const res = await apiRequest<{ user: User }>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.user;
  }

  public async approveProfessional(id: string): Promise<User> {
    const res = await apiRequest<{ user: User }>(
      `/api/admin/verifications/${encodeURIComponent(id)}/approve`,
      { method: 'POST', body: JSON.stringify({}) }
    );
    return res.user;
  }

  public async rejectProfessional(id: string, reason: string): Promise<User> {
    const res = await apiRequest<{ user: User }>(
      `/api/admin/verifications/${encodeURIComponent(id)}/reject`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    );
    return res.user;
  }

  public async deleteUser(id: string): Promise<void> {
    await apiRequest(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async fetchPlans(): Promise<SaasPlan[]> {
    const res = await apiRequest<{ plans: SaasPlan[] }>('/api/admin/plans');
    return Array.isArray(res.plans) ? res.plans : [];
  }

  public async createPlan(input: SaasPlanInput): Promise<SaasPlan> {
    const res = await apiRequest<{ plan: SaasPlan }>('/api/admin/plans', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    await this.refreshPublicConfig();
    return res.plan;
  }

  public async updatePlan(id: string, input: Partial<SaasPlanInput>): Promise<SaasPlan> {
    const res = await apiRequest<{ plan: SaasPlan }>(`/api/admin/plans/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    });
    await this.refreshPublicConfig();
    return res.plan;
  }

  public async deletePlan(id: string): Promise<void> {
    await apiRequest(`/api/admin/plans/${encodeURIComponent(id)}`, { method: 'DELETE' });
    await this.refreshPublicConfig();
  }

  public async fetchUnits(): Promise<ClinicUnit[]> {
    const res = await apiRequest<{ units: ClinicUnit[] }>('/api/admin/units');
    return Array.isArray(res.units) ? res.units : [];
  }

  public async updateUnit(
    id: string,
    payload: Partial<
      Pick<
        ClinicUnit,
        | 'tradeName'
        | 'legalName'
        | 'cnpj'
        | 'cnesNumber'
        | 'technicalLeadName'
        | 'technicalLeadCrp'
        | 'receptionWhatsapp'
        | 'institutionalEmail'
        | 'operatingHours'
        | 'city'
        | 'state'
        | 'isActive'
      >
    >
  ): Promise<ClinicUnit> {
    const res = await apiRequest<{ unit: ClinicUnit }>(`/api/admin/units/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.unit;
  }

  public async deleteUnit(id: string): Promise<void> {
    await apiRequest(`/api/admin/units/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async fetchInquiries(): Promise<ContactInquiry[]> {
    const res = await apiRequest<{ inquiries: ContactInquiry[] }>('/api/admin/contact');
    return Array.isArray(res.inquiries) ? res.inquiries : [];
  }

  public async updateInquiry(
    id: string,
    payload: { status?: 'pending' | 'in_progress' | 'resolved'; adminNotes?: string }
  ): Promise<ContactInquiry> {
    const res = await apiRequest<{ inquiry: ContactInquiry }>(`/api/admin/contact/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return res.inquiry;
  }

  public async deleteInquiry(id: string): Promise<void> {
    await apiRequest(`/api/admin/contact/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }

  public async fetchSettings(): Promise<PlatformSettings> {
    const res = await apiRequest<{ settings: PlatformSettings }>('/api/admin/settings');
    return { ...DEFAULT_PLATFORM_SETTINGS, ...res.settings };
  }

  public async saveSettings(payload: Partial<PlatformSettings>): Promise<PlatformSettings> {
    const res = await apiRequest<{ settings: PlatformSettings }>('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    const merged = { ...DEFAULT_PLATFORM_SETTINGS, ...res.settings };
    this.publicConfigCache = {
      ...this.publicConfigCache,
      settings: merged,
    };
    this.initialLoaded = true;
    this.notify();
    return merged;
  }
}

export const adminService = new AdminService();
