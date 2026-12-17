export type AdminModuleId =
  | 'overview'
  | 'users'
  | 'plans'
  | 'units'
  | 'support'
  | 'settings';

export interface SaasPlan {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  targetAudience: string;
  monthlyPrice: number;
  annualPrice: number;
  currency: string;
  billingCycleDefault: 'monthly' | 'annual';
  maxPatients: number;
  maxClinicUnits: number;
  maxForms: number;
  features: string[];
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
  subscribersCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaasPlanInput {
  name: string;
  slug?: string;
  tagline: string;
  targetAudience: string;
  monthlyPrice: number;
  annualPrice: number;
  billingCycleDefault: 'monthly' | 'annual';
  maxPatients: number;
  maxClinicUnits: number;
  maxForms: number;
  features: string[];
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface PlatformSettings {
  id: string;
  platformName: string;
  platformTagline: string;
  institutionalCnpj: string;
  dpoEmail: string;
  contactEmail: string;
  contactWhatsapp: string;
  contactPhone: string;
  supportHoursWeekday: string;
  supportHoursSaturday: string;
  headquartersCity: string;
  headquartersAddress: string;
  responseSlaText: string;
  emergencyNotice: string;
  allowPatientRegistration: boolean;
  allowProfessionalRegistration: boolean;
  requireProfessionalApproval: boolean;
  requireEmailVerification: boolean;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  defaultSessionDuration: number;
  platformFeePercent: number;
  termsVersion: string;
  privacyVersion: string;
  updatedBy?: string;
  updatedAt: string;
}

export interface PublicPlatformConfig {
  settings: PlatformSettings;
  plans: SaasPlan[];
}

export interface AdminOverviewMetrics {
  totalUsers: number;
  patientsCount: number;
  professionalsApproved: number;
  professionalsPending: number;
  suspendedCount: number;
  totalUnits: number;
  activeUnits: number;
  totalInquiries: number;
  pendingInquiries: number;
  activePlansCount: number;
  activeSubscribers: number;
  estimatedMrr: number;
  totalAppointments: number;
}

export interface AdminOverviewResponse {
  metrics: AdminOverviewMetrics;
  specialtyDistribution: { type: string; count: number }[];
  planDistribution: {
    id: string;
    name: string;
    monthlyPrice: number;
    subscribers: number;
  }[];
  dbHealth: {
    connected: boolean;
    host: string;
    port: number;
    database: string;
    version?: string;
    tablesCount?: number;
    sslEnabled?: boolean;
    errorCode?: string;
  };
}

export interface AdminAuthStatus {
  adminEmail: string;
  needsBootstrap: boolean;
  envPasswordConfigured: boolean;
}
