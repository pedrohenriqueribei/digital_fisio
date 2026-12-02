/**
 * Migration script: Removes legacy `passwordHash` fields from all `/users` documents in Firestore.
 * Run with: `npx tsx scripts/migrate_remove_password_hash.ts`
 * Requires authenticated admin credentials or GOOGLE_APPLICATION_CREDENTIALS in environment.
 */
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs, updateDoc, deleteField, doc } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const LEGACY_PSICONNECT_DB_ID = 'ai-studio-psiconnect-230ab3cb-014d-48bc-9bc7-a63bde403618';

async function runMigration() {
  if (!firebaseConfig.firestoreDatabaseId || firebaseConfig.firestoreDatabaseId === LEGACY_PSICONNECT_DB_ID) {
    throw new Error('Aborted: Firebase database is disconnected or points to legacy PsiConnect DB.');
  }
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

  const usersSnap = await getDocs(collection(db, 'users'));
  let updatedCount = 0;

  for (const userDoc of usersSnap.docs) {
    const data = userDoc.data();
    if ('passwordHash' in data) {
      await updateDoc(doc(db, 'users', userDoc.id), {
        passwordHash: deleteField(),
      });
      updatedCount++;
    }
  }

  console.info(`Migration complete. Cleaned passwordHash from ${updatedCount} user document(s).`);
}

runMigration().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
