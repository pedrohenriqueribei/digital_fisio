-- Digital Fisio - MySQL 8+ Relational Schema
-- Database: digital_fisio

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(128) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  role VARCHAR(64) NOT NULL,
  professional_type VARCHAR(64) NULL,
  care_category ENUM('rehabilitation', 'wellness') NULL,
  registration_number VARCHAR(64) NULL,
  bio TEXT NULL,
  hourly_rate DECIMAL(10, 2) NULL,
  session_duration INT NULL,
  avatar TEXT NULL,
  city VARCHAR(120) NULL,
  state VARCHAR(32) NULL,
  phone VARCHAR(40) NULL,
  verification_status ENUM('none', 'pending', 'approved', 'rejected') NOT NULL DEFAULT 'none',
  is_accepting_new_patients TINYINT(1) NOT NULL DEFAULT 1,
  clinic_unit_id VARCHAR(128) NULL,
  joined_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS public_professionals (
  id VARCHAR(128) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  role VARCHAR(64) NOT NULL,
  professional_type VARCHAR(64) NOT NULL,
  care_category ENUM('rehabilitation', 'wellness') NOT NULL,
  registration_number VARCHAR(64) NULL,
  bio TEXT NULL,
  hourly_rate DECIMAL(10, 2) NULL,
  session_duration INT NULL,
  approaches_json JSON NULL,
  formations_json JSON NULL,
  specializations_json JSON NULL,
  clinical_tags_json JSON NULL,
  avatar TEXT NULL,
  city VARCHAR(120) NULL,
  state VARCHAR(32) NULL,
  default_meeting_type ENUM('video', 'presential', 'hybrid') NULL,
  is_accepting_new_patients TINYINT(1) NOT NULL DEFAULT 1,
  clinic_unit_id VARCHAR(128) NULL,
  verification_status ENUM('none', 'pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_pub_prof_user FOREIGN KEY (id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinic_units (
  id VARCHAR(128) PRIMARY KEY,
  owner_id VARCHAR(128) NOT NULL,
  name VARCHAR(180) NOT NULL,
  trade_name VARCHAR(180) NULL,
  cnpj VARCHAR(32) NULL,
  address VARCHAR(255) NOT NULL,
  city VARCHAR(120) NOT NULL,
  state VARCHAR(32) NOT NULL,
  zip_code VARCHAR(20) NULL,
  phone VARCHAR(40) NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_clinic_owner FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS availability_slots (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  day_of_week TINYINT NOT NULL,
  start_time VARCHAR(10) NOT NULL,
  end_time VARCHAR(10) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_slots_prof_day (professional_id, day_of_week),
  CONSTRAINT fk_slot_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS appointments (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  patient_name VARCHAR(160) NOT NULL,
  professional_name VARCHAR(160) NOT NULL,
  date_str VARCHAR(20) NOT NULL,
  start_time VARCHAR(10) NOT NULL,
  end_time VARCHAR(10) NOT NULL,
  status ENUM('scheduled', 'completed', 'cancelled', 'no_show') NOT NULL DEFAULT 'scheduled',
  meeting_type ENUM('video', 'presential') NOT NULL DEFAULT 'video',
  clinic_unit_id VARCHAR(128) NULL,
  notes_from_patient TEXT NULL,
  price DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_prof_date_time (professional_id, date_str, start_time),
  INDEX idx_apt_patient (patient_id, date_str),
  CONSTRAINT fk_apt_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_apt_patient FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS medical_records (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  appointment_id VARCHAR(128) NULL,
  encrypted_payload LONGTEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_med_rec_prof_pat (professional_id, patient_id),
  CONSTRAINT fk_med_rec_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_med_rec_pat FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS clinical_forms (
  id VARCHAR(128) PRIMARY KEY,
  professional_id VARCHAR(128) NOT NULL,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  category VARCHAR(80) NOT NULL,
  questions_json JSON NOT NULL,
  is_template TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_form_prof FOREIGN KEY (professional_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS form_submissions (
  id VARCHAR(128) PRIMARY KEY,
  form_id VARCHAR(128) NOT NULL,
  professional_id VARCHAR(128) NOT NULL,
  patient_id VARCHAR(128) NOT NULL,
  encrypted_payload LONGTEXT NOT NULL,
  is_read_by_professional TINYINT(1) NOT NULL DEFAULT 0,
  submitted_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_form_sub_prof (professional_id, patient_id),
  CONSTRAINT fk_sub_form FOREIGN KEY (form_id) REFERENCES clinical_forms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS mood_entries (
  id VARCHAR(128) PRIMARY KEY,
  patient_id VARCHAR(128) NOT NULL,
  entry_date VARCHAR(20) NOT NULL,
  mobility_score TINYINT NOT NULL,
  pain_level TINYINT NULL,
  energy_level TINYINT NULL,
  notes TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_mood_patient_date (patient_id, entry_date),
  CONSTRAINT fk_mood_patient FOREIGN KEY (patient_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chat_messages (
  id VARCHAR(128) PRIMARY KEY,
  appointment_id VARCHAR(128) NOT NULL,
  sender_id VARCHAR(128) NOT NULL,
  sender_name VARCHAR(160) NOT NULL,
  message_text TEXT NOT NULL,
  sent_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chat_apt (appointment_id, sent_at),
  CONSTRAINT fk_chat_apt FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS contact_inquiries (
  id VARCHAR(128) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  email VARCHAR(255) NOT NULL,
  subject VARCHAR(200) NOT NULL,
  message TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
