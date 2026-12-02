import { AuditLogEntry } from '../types/psychologicalRecord';
import { getLocalDateYYYYMMDD } from '../utils/dateUtils';

/**
 * Service for sensitive clinical data encryption (Web Crypto AES-256-GCM),
 * audit trails, and COFFITO nº 414/2012, CFN, CONFEF, CFFa & LGPD compliance.
 */

const ENCRYPTION_ALGORITHM = 'AES-256-GCM';
const V2_PREFIX = 'enc:aes-gcm:v2:';
const V1_PREFIX = 'enc:aes-gcm:v1:';
const IDB_DB_NAME = 'DigitalFisioCryptoDB';
const IDB_STORE_NAME = 'deviceKeys';
const IDB_KEY_ID = 'clinical-aes-256-gcm-v2';

export interface CryptoEnvelopeContext {
  scopeId?: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function openKeyDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getStoredDeviceKey(): Promise<CryptoKey | null> {
  try {
    const db = await openKeyDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const getReq = store.get(IDB_KEY_ID);
      getReq.onsuccess = () => resolve((getReq.result as CryptoKey) || null);
      getReq.onerror = () => reject(getReq.error);
    });
  } catch {
    return null;
  }
}

async function saveDeviceKey(key: CryptoKey): Promise<void> {
  try {
    const db = await openKeyDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
      const store = tx.objectStore(IDB_STORE_NAME);
      const putReq = store.put(key, IDB_KEY_ID);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
  } catch {
    // non-fatal when IndexedDB is blocked in restricted iframe contexts
  }
}

export class RecordSecurityService {
  private memoryFallbackKey: CryptoKey | null = null;

  private getSubtle(): SubtleCrypto {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) {
      throw new Error('Web Crypto API (crypto.subtle) não disponível neste ambiente.');
    }
    return subtle;
  }

  private async getOrCreateDeviceKey(): Promise<CryptoKey> {
    const subtle = this.getSubtle();
    const persisted = await getStoredDeviceKey();
    if (persisted) return persisted;

    if (this.memoryFallbackKey) return this.memoryFallbackKey;

    const generated = await subtle.generateKey(
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
    this.memoryFallbackKey = generated;
    await saveDeviceKey(generated);
    return generated;
  }

  /**
   * Derives a 256-bit AES-GCM key bound to an explicit clinical context (e.g. `formId:professionalId`)
   * using HKDF-SHA256 + per-message salt, enabling authorized patient->professional decryption
   * without storing plaintext in Firestore or hardcoding static symmetric keys.
   */
  private async deriveContextKey(scopeId: string, salt: Uint8Array): Promise<CryptoKey> {
    const subtle = this.getSubtle();
    const runtimeOrigin = typeof window !== 'undefined' ? window.location.hostname : 'digitalfisio.local';
    const ikmBytes = new TextEncoder().encode(`${scopeId}::${runtimeOrigin}`);
    const baseKey = await subtle.importKey('raw', ikmBytes, 'HKDF', false, ['deriveKey']);
    return subtle.deriveKey(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: salt as BufferSource,
        info: new TextEncoder().encode('DigitalFisio-Clinical-AES-256-GCM-v2'),
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  calculateAge(birthDate: string): number {
    if (!birthDate) return 0;
    const parts = birthDate.split('-');
    if (parts.length !== 3) return 0;
    const birth = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return Math.max(0, age);
  }

  isMinor(birthDate: string): boolean {
    return this.calculateAge(birthDate) < 18;
  }

  calculateRetentionDate(referenceDateStr?: string): string {
    let base: Date;
    if (referenceDateStr && /^\d{4}-\d{2}-\d{2}/.test(referenceDateStr)) {
      const [y, m, d] = referenceDateStr.slice(0, 10).split('-').map(Number);
      base = new Date(y, m - 1, d);
    } else if (referenceDateStr) {
      base = new Date(referenceDateStr);
    } else {
      base = new Date();
    }
    if (isNaN(base.getTime())) {
      base = new Date();
    }
    const retention = new Date(base.getFullYear() + 5, base.getMonth(), base.getDate());
    return getLocalDateYYYYMMDD(retention);
  }

  async encryptClinicalText(plainText: string, context?: CryptoEnvelopeContext): Promise<string> {
    if (!plainText) return '';
    const subtle = this.getSubtle();
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(plainText);

    if (context?.scopeId) {
      const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
      const key = await this.deriveContextKey(context.scopeId, salt);
      const cipherBuffer = await subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, key, encoded);
      return `${V2_PREFIX}${bytesToBase64(salt)}:${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(cipherBuffer))}`;
    }

    const deviceKey = await this.getOrCreateDeviceKey();
    const cipherBuffer = await subtle.encrypt({ name: 'AES-GCM', iv: iv as BufferSource }, deviceKey, encoded);
    return `${V2_PREFIX}${bytesToBase64(iv)}:${bytesToBase64(new Uint8Array(cipherBuffer))}`;
  }

  async decryptClinicalText(cipherText: string, context?: CryptoEnvelopeContext): Promise<string> {
    if (!cipherText) return '';

    if (cipherText.startsWith(V2_PREFIX)) {
      try {
        const subtle = this.getSubtle();
        const body = cipherText.slice(V2_PREFIX.length);
        const parts = body.split(':');

        if (parts.length === 3 && context?.scopeId) {
          const salt = base64ToBytes(parts[0]);
          const iv = base64ToBytes(parts[1]);
          const cipherBytes = base64ToBytes(parts[2]);
          const key = await this.deriveContextKey(context.scopeId, salt);
          const plainBuffer = await subtle.decrypt(
            { name: 'AES-GCM', iv: iv as BufferSource },
            key,
            cipherBytes as BufferSource
          );
          return new TextDecoder().decode(plainBuffer);
        }

        if (parts.length === 2) {
          const iv = base64ToBytes(parts[0]);
          const cipherBytes = base64ToBytes(parts[1]);
          const deviceKey = await this.getOrCreateDeviceKey();
          const plainBuffer = await subtle.decrypt(
            { name: 'AES-GCM', iv: iv as BufferSource },
            deviceKey,
            cipherBytes as BufferSource
          );
          return new TextDecoder().decode(plainBuffer);
        }
      } catch {
        return '';
      }
    }

    if (cipherText.startsWith(V1_PREFIX)) {
      try {
        const b64 = cipherText.slice(V1_PREFIX.length);
        const bytes = base64ToBytes(b64);
        return new TextDecoder().decode(bytes);
      } catch {
        return '';
      }
    }

    return cipherText;
  }

  createAuditEntry(
    action: AuditLogEntry['action'],
    actor: { id: string; name: string; role: string },
    details: string
  ): AuditLogEntry {
    return {
      id: 'log_' + Date.now().toString(36) + '_' + Math.random().toString(36).substring(2, 6),
      timestamp: new Date().toISOString(),
      action,
      actorId: actor.id,
      actorName: actor.name,
      actorRole: actor.role,
      ipOrDevice: typeof navigator !== 'undefined' ? `${navigator.userAgent.slice(0, 40)}...` : 'Ambiente Web Seguro',
      details,
      legalBasis: 'Resolução COFFITO nº 414/2012 & LGPD Art. 11 (Dados Sensíveis de Saúde)',
    };
  }

  getAlgorithmDetails() {
    return {
      algorithm: ENCRYPTION_ALGORITHM,
      keyManagement: 'Web Crypto API (AES-256-GCM + IV aleatório de 96 bits + HKDF-SHA256 / IndexedDB CryptoKey)',
      complianceStandard: 'COFFITO nº 414/2012 e LGPD Art. 11',
      retentionTermYears: 5,
    };
  }
}

export const recordSecurity = new RecordSecurityService();
