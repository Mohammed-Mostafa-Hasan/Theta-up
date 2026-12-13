import 'server-only';
import type { StoredSubmission } from '@/types/submissions';
import { COLLECTIONS } from './collections';
import { getDb } from './firebaseAdmin';

export interface SubmissionRepository {
  save(record: StoredSubmission): Promise<void>;
  /** Cheap connectivity check used by /api/health?deep=1 */
  ping(): Promise<void>;
}

const TRANSIENT_CODES = new Set([4, 10, 13, 14]); // DEADLINE_EXCEEDED, ABORTED, INTERNAL, UNAVAILABLE
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

class FirestoreSubmissionRepository implements SubmissionRepository {
  async save(record: StoredSubmission): Promise<void> {
    const ref = getDb().collection(COLLECTIONS[record.type]).doc(record.id);
    const data = JSON.parse(JSON.stringify(record)) as FirebaseFirestore.DocumentData;
    for (let attempt = 1; ; attempt += 1) {
      try {
        await ref.set(data);
        return;
      } catch (error) {
        const code = (error as { code?: number }).code;
        if (attempt >= 3 || code === undefined || !TRANSIENT_CODES.has(code)) throw error;
        await sleep(200 * attempt); // brief retry for transient network errors
      }
    }
  }
  async ping(): Promise<void> {
    await getDb().collection('_health').doc('ping').get();
  }
}

class MemorySubmissionRepository implements SubmissionRepository {
  private readonly items = new Map<string, StoredSubmission>();
  async save(record: StoredSubmission): Promise<void> {
    this.items.set(record.id, record);
    console.info(`[memory-store] ${record.type} ${record.id} (set STORAGE_DRIVER=firestore to persist)`);
  }
  async ping(): Promise<void> {}
}

let instance: SubmissionRepository | undefined;

export function getSubmissionRepository(): SubmissionRepository {
  if (!instance) {
    const driver = process.env.STORAGE_DRIVER ?? (process.env.NODE_ENV === 'production' ? 'firestore' : 'memory');
    instance = driver === 'firestore' ? new FirestoreSubmissionRepository() : new MemorySubmissionRepository();
  }
  return instance;
}
