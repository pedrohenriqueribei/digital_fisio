-- Digital Fisio - MySQL 8+ Relational Schema
-- Database: digital_fisio

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(128) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  role VARCHAR(64) NOT NULL,
  requested_role VARCHAR(64) NULL,
  is_admin TINYINT(1) NOT NULL DEFAULT 0,
  email_verified TINYINT(1) NOT NULL DEFAULT 0,
  professional_type VARCHAR(64) NULL,
  care_category ENUM('rehabilitation', 'wellness') NULL,
  crp VARCHAR(64) NULL,
  registration_number VARCHAR(64) NULL,
  ministry_or_church VARCHAR(120) NULL,
  bio TEXT NULL,
  hourly_rate DECIMAL(10, 2) NULL,
  session_duration INT NULL,
  approaches_json JSON NULL,
  formations_json JSON NULL,
  specializations_json JSON NULL,
  clinical_tags_json JSON NULL,
  avatar LONGTEXT NULL,
  city VARCHAR(120) NULL,
  state VARCHAR(32) NULL,
  phone VARCHAR(40) NULL,
  default_meeting_type ENUM('native', 'external') NULL,
  external_meeting_url VARCHAR(500) NULL,
  patient_profile_json JSON NULL,
  professional_profile_json JSON NULL,
  gallery_photos_json JSON NULL,
  professional_references_json JSON NULL,
  online_tools_json JSON NULL,
  custom_online_tools_json JSON NULL,
  in_person_location_json JSON NULL,
  offers_home_care TINYINT(1) NOT NULL DEFAULT 0,
  min_advance_hours INT NOT NULL DEFAULT 24,
  verification_status ENUM('none', 'pending', 'approved', 'rejected') NOT NULL DEFAULT 'none',
  verified_at VARCHAR(40) NULL,
  verified_by VARCHAR(128) NULL,
  verification_rejection_reason VARCHAR(500) NULL,
  is_accepting_new_patients TINYINT(1) NOT NULL DEFAULT 1,
  clinic_unit_id VARCHAR(128) NULL,
  account_status ENUM('active', 'suspended') NOT NULL DEFAULT 'active',
  subscription_plan_id VARCHAR(128) NULL,
  subscription_status ENUM('trial', 'active', 'past_due', 'cancelled') NOT NULL DEFAULT 'active',
  subscription_billing_cycle ENUM('monthly', 'annual') NOT NULL DEFAULT 'monthly',
  subscription_started_at DATETIME NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS public_professionals (
  id VARCHAR(128) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  role VARCHAR(64) NOT NULL,
  professional_type VARCHAR(64) NOT NULL,
  care_category ENUM('rehabilitation', 'wellness') NOT NULL,
  crp VARCHAR(64) NULL,
  registration_number VARCHAR(64) NULL,
  ministry_or_church VARCHAR(120) NULL,
  bio TEXT NULL,
  hourly_rate DECIMAL(10, 2) NULL,
  session_duration INT NULL,
  approaches_json JSON NULL,
  formations_json JSON NULL,
  specializations_json JSON NULL,
  clinical_tags_json JSON NULL,
  avatar LONGTEXT NULL,
  city VARCHAR(120) NULL,
  state VARCHAR(32) NULL,
  default_meeting_type ENUM('native', 'external') NULL,
  external_meeting_url VARCHAR(500) NULL,
  professional_profile_json JSON NULL,
  gallery_photos_json JSON NULL,
  professional_references_json JSON NULL,
  online_tools_json JSON NULL,
  custom_online_tools_json JSON NULL,
  in_person_location_json JSON NULL,
  offers_home_care TINYINT(1) NOT NULL DEFAULT 0,
  min_advance_hours INT NOT NULL DEFAULT 24,
  is_accepting_new_patients TINYINT(1) NOT NULL DEFAULT 1,
  clinic_unit_id VARCHAR(128) NULL,
  verification_status ENUM('none', 'pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  verified_at VARCHAR(40) NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pub_prof_user FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS matching_profiles (
  id VARCHAR(128) PRIMARY KEY,
  patient_id VARCHAR(128) NOT NULL UNIQUE,
  display_initials VARCHAR(60) NOT NULL,
  patient_profile_json JSON NOT NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_matching_patient FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinic_units (
  id VARCHAR(128) PRIMARY KEY,
  owner_id VARCHAR(128) NOT NULL,
  name VARCHAR(180) NOT NULL,
  trade_name VARCHAR(180) NULL,
  legal_name VARCHAR(200) NULL,
  cnpj VARCHAR(32) NULL,
  cnes_number VARCHAR(32) NULL,
  technical_lead_name VARCHAR(160) NULL,
  technical_lead_crp VARCHAR(64) NULL,
  landline_phone VARCHAR(40) NULL,
  reception_whatsapp VARCHAR(40) NULL,
  institutional_email VARCHAR(255) NULL,
  photos_json JSON NULL,
  address VARCHAR(255) NOT NULL,
  street VARCHAR(160) NULL,
  number VARCHAR(32) NULL,
  complement VARCHAR(120) NULL,
  neighborhood VARCHAR(120) NULL,
  city VARCHAR(120) NOT NULL,
  state VARCHAR(32) NOT NULL,
  zip_code VARCHAR(20) NULL,
  phone VARCHAR(40) NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  operating_hours VARCHAR(200) NULL,
  accessibility_items_json JSON NULL,
  service_types_json JSON NULL,
  guest_wifi_name VARCHAR(80) NULL,
  guest_wifi_note VARCHAR(300) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_clinic_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinic_checkins (
  id VARCHAR(128) PRIMARY KEY,
  unit_id VARCHAR(128) NOT NULL,
  unit_owner_id VARCHAR(128) NULL,
  unit_trade_name VARCHAR(160) NOT NULL,
  patient_id VARCHAR(128) NULL,
  patient_name VARCHAR(160) NOT NULL,
  patient_phone VARCHAR(40) NULL,
  target_professional_name VARCHAR(160) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_checkin_unit (unit_id, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS availability_slots (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  day_of_week TINYINT NOT NULL,
  start_time VARCHAR(10) NOT NULL,
  end_time VARCHAR(10) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  start_date VARCHAR(10) NULL,
  end_date VARCHAR(10) NULL,
  is_social TINYINT(1) NOT NULL DEFAULT 0,
  social_rate DECIMAL(10, 2) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_slots_prof_day (professional_id, day_of_week),
  CONSTRAINT fk_slot_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS appointments (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  patient_name VARCHAR(160) NOT NULL,
  patient_email VARCHAR(255) NOT NULL,
  patient_phone VARCHAR(40) NULL,
  professional_name VARCHAR(160) NOT NULL,
  psychologist_avatar LONGTEXT NULL,
  psychologist_crp VARCHAR(64) NULL,
  professional_type VARCHAR(64) NULL,
  care_category ENUM('rehabilitation', 'wellness') NULL,
  date_str VARCHAR(20) NOT NULL,
  start_time VARCHAR(10) NOT NULL,
  end_time VARCHAR(10) NOT NULL,
  status ENUM('scheduled', 'in_progress', 'completed', 'cancelled', 'no_show') NOT NULL DEFAULT 'scheduled',
  active_slot_key VARCHAR(200) GENERATED ALWAYS AS (
    CASE WHEN status <> 'cancelled' THEN CONCAT(professional_id, '_', date_str, '_', start_time) ELSE NULL END
  ) STORED,
  meeting_type ENUM('native', 'external') NOT NULL DEFAULT 'native',
  meeting_url VARCHAR(500) NULL,
  clinic_unit_id VARCHAR(128) NULL,
  notes_from_patient TEXT NULL,
  is_social TINYINT(1) NOT NULL DEFAULT 0,
  social_rate DECIMAL(10, 2) NULL,
  is_home_care TINYINT(1) NOT NULL DEFAULT 0,
  home_care_address TEXT NULL,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_active_slot_key (active_slot_key),
  INDEX idx_apt_prof (professional_id),
  INDEX idx_apt_patient (patient_id, date_str),
  CONSTRAINT fk_apt_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_apt_patient FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS medical_records (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  patient_name VARCHAR(160) NOT NULL,
  appointment_id VARCHAR(128) NULL,
  professional_type VARCHAR(64) NULL,
  care_category ENUM('rehabilitation', 'wellness') NULL,
  session_date VARCHAR(20) NOT NULL,
  chief_complaint TEXT NOT NULL,
  clinical_evolution LONGTEXT NOT NULL,
  private_notes LONGTEXT NOT NULL,
  recommendations TEXT NULL,
  encrypted_payload LONGTEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_med_rec_prof_pat (professional_id, patient_id),
  CONSTRAINT fk_med_rec_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_med_rec_pat FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS psychological_records (
  id VARCHAR(128) PRIMARY KEY,
  patient_id VARCHAR(128) NOT NULL,
  professional_id VARCHAR(128) NOT NULL,
  status ENUM('active', 'paused', 'discharged', 'abandoned', 'referred') NOT NULL DEFAULT 'active',
  closure_date VARCHAR(20) NULL,
  closure_reason VARCHAR(500) NULL,
  is_minor TINYINT(1) NOT NULL DEFAULT 0,
  is_encrypted TINYINT(1) NOT NULL DEFAULT 1,
  encryption_algorithm VARCHAR(80) NOT NULL DEFAULT 'AES-256-GCM',
  retention_until VARCHAR(20) NOT NULL,
  payload_json LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_pront_pat_prof (patient_id, professional_id),
  CONSTRAINT fk_psy_rec_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_psy_rec_pat FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinical_forms (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  professional_name VARCHAR(160) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  category VARCHAR(80) NOT NULL,
  status ENUM('draft', 'published') NOT NULL DEFAULT 'draft',
  is_anonymous TINYINT(1) NOT NULL DEFAULT 0,
  allow_multiple_submissions TINYINT(1) NOT NULL DEFAULT 1,
  periodicity ENUM('weekly', 'biweekly', 'monthly', 'on_demand') NOT NULL DEFAULT 'on_demand',
  questions_json JSON NOT NULL,
  is_template TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_form_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS form_dispatches (
  id VARCHAR(128) PRIMARY KEY,
  form_id VARCHAR(128) NOT NULL,
  form_title VARCHAR(200) NOT NULL,
  professional_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  patient_name VARCHAR(160) NOT NULL,
  patient_email VARCHAR(255) NOT NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  deadline VARCHAR(40) NULL,
  status ENUM('pending', 'completed', 'expired') NOT NULL DEFAULT 'pending',
  submission_count INT NOT NULL DEFAULT 0,
  last_submitted_at DATETIME NULL,
  share_token VARCHAR(128) NOT NULL UNIQUE,
  INDEX idx_disp_prof (professional_id),
  INDEX idx_disp_pat (patient_id),
  CONSTRAINT fk_disp_form FOREIGN KEY (form_id) REFERENCES clinical_forms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS form_submissions (
  id VARCHAR(128) PRIMARY KEY,
  form_id VARCHAR(128) NOT NULL,
  form_title VARCHAR(200) NOT NULL,
  dispatch_id VARCHAR(128) NULL,
  professional_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  submitted_by_uid VARCHAR(128) NOT NULL,
  patient_name VARCHAR(160) NOT NULL,
  patient_email VARCHAR(255) NULL,
  encrypted_payload LONGTEXT NOT NULL,
  is_read_by_professional TINYINT(1) NOT NULL DEFAULT 0,
  read_at DATETIME NULL,
  notes_from_professional VARCHAR(1000) NULL,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_form_sub_prof (professional_id, patient_id),
  CONSTRAINT fk_sub_form FOREIGN KEY (form_id) REFERENCES clinical_forms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mood_entries (
  id VARCHAR(128) PRIMARY KEY,
  patient_id VARCHAR(128) NOT NULL,
  entry_date VARCHAR(20) NOT NULL,
  entry_timestamp VARCHAR(40) NOT NULL,
  mobility_score TINYINT NOT NULL,
  pain_level TINYINT NULL,
  energy_level TINYINT NULL,
  energy_level_text ENUM('low', 'moderate', 'high') NULL,
  feelings_json JSON NULL,
  factors_json JSON NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_mood_patient_date (patient_id, entry_date),
  CONSTRAINT fk_mood_patient FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chat_messages (
  id VARCHAR(128) PRIMARY KEY,
  appointment_id VARCHAR(128) NOT NULL,
  sender_id VARCHAR(128) NOT NULL,
  sender_name VARCHAR(160) NOT NULL,
  sender_role VARCHAR(64) NOT NULL,
  message_text TEXT NOT NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chat_apt (appointment_id, sent_at),
  CONSTRAINT fk_chat_apt FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS patient_invites (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  professional_name VARCHAR(160) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  patient_name VARCHAR(160) NOT NULL,
  message TEXT NOT NULL,
  proposed_date VARCHAR(10) NULL,
  proposed_time VARCHAR(10) NULL,
  profile_link VARCHAR(500) NOT NULL,
  status ENUM('pending', 'accepted', 'declined') NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_inv_pat (patient_id),
  INDEX idx_inv_prof (professional_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS testimonials (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  patient_name VARCHAR(160) NOT NULL,
  is_anonymous_initials TINYINT(1) NOT NULL DEFAULT 0,
  rating TINYINT NOT NULL,
  comment TEXT NOT NULL,
  care_type VARCHAR(100) NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_test_prof (professional_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contact_inquiries (
  id VARCHAR(128) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(40) NULL,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  protocol VARCHAR(40) NOT NULL,
  status ENUM('pending', 'in_progress', 'resolved') NOT NULL DEFAULT 'pending',
  admin_notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS saas_plans (
  id VARCHAR(128) PRIMARY KEY,
  slug VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  tagline VARCHAR(200) NOT NULL,
  target_audience VARCHAR(160) NOT NULL,
  monthly_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  annual_price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  currency VARCHAR(10) NOT NULL DEFAULT 'BRL',
  billing_cycle_default ENUM('monthly', 'annual') NOT NULL DEFAULT 'monthly',
  max_patients INT NOT NULL DEFAULT 30,
  max_clinic_units INT NOT NULL DEFAULT 1,
  max_forms INT NOT NULL DEFAULT 10,
  features_json JSON NOT NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  sort_order INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS platform_settings (
  id VARCHAR(64) PRIMARY KEY,
  platform_name VARCHAR(120) NOT NULL DEFAULT 'Digital Fisio',
  platform_tagline VARCHAR(200) NOT NULL DEFAULT 'Fisioterapia, Reabilitação Física & Saúde Integrada',
  institutional_cnpj VARCHAR(32) NULL,
  dpo_email VARCHAR(255) NULL,
  contact_email VARCHAR(255) NOT NULL DEFAULT 'suporte@digitalfisio.com.br',
  contact_whatsapp VARCHAR(40) NOT NULL DEFAULT '(11) 98765-4321',
  contact_phone VARCHAR(40) NOT NULL DEFAULT '(11) 4002-8922',
  support_hours_weekday VARCHAR(120) NOT NULL DEFAULT 'Segunda a Sexta: 08h às 20h',
  support_hours_saturday VARCHAR(120) NOT NULL DEFAULT 'Sábados: 08h às 14h',
  headquarters_city VARCHAR(120) NOT NULL DEFAULT 'São Paulo - SP',
  headquarters_address VARCHAR(255) NULL,
  response_sla_text VARCHAR(160) NOT NULL DEFAULT 'Resposta média em até 24h úteis',
  emergency_notice TEXT NULL,
  allow_patient_registration TINYINT(1) NOT NULL DEFAULT 1,
  allow_professional_registration TINYINT(1) NOT NULL DEFAULT 1,
  require_professional_approval TINYINT(1) NOT NULL DEFAULT 0,
  require_email_verification TINYINT(1) NOT NULL DEFAULT 0,
  maintenance_mode TINYINT(1) NOT NULL DEFAULT 0,
  maintenance_message TEXT NULL,
  default_session_duration INT NOT NULL DEFAULT 50,
  platform_fee_percent DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  terms_version VARCHAR(40) NOT NULL DEFAULT '2026.1',
  privacy_version VARCHAR(40) NOT NULL DEFAULT '2026.1',
  updated_by VARCHAR(128) NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS call_sessions (
  appointment_id VARCHAR(128) PRIMARY KEY,
  psychologist_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  offer_json JSON NULL,
  answer_json JSON NULL,
  offer_candidates_json JSON NULL,
  answer_candidates_json JSON NULL,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_call_apt FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id VARCHAR(128) NOT NULL,
  expires_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_seen_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_user_sessions_user (user_id),
  INDEX idx_user_sessions_expires (expires_at),
  CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS professional_record_templates (
  id VARCHAR(180) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  tenant_id VARCHAR(128) NOT NULL,
  payload_json JSON NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_record_template_prof_tenant (professional_id, tenant_id),
  INDEX idx_record_template_tenant (tenant_id),
  CONSTRAINT fk_record_template_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

