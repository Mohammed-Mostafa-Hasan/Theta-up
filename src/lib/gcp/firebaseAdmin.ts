import 'server-only';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';

/**
 * Finds the project id without any manual setup. Order:
 * FIREBASE_CONFIG (set by Firebase) -> Google env vars -> .firebaserc (inlined at build by next.config.mjs).
 * If nothing is found, the Admin SDK still auto-detects it on Firebase App Hosting / Cloud Run.
 */
export function resolveProjectId(): string | undefined {
  const raw = process.env.FIREBASE_CONFIG;
  if (raw && raw.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(raw) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    } catch {
      /* ignore malformed value */
    }
  }
  return (
    process.env.GOOGLE_CLOUD_PROJECT ||
    process.env.GCLOUD_PROJECT ||
    process.env.GCP_PROJECT_ID ||
    process.env.FIREBASE_PROJECT_ID ||
    undefined
  );
}

let settingsApplied = false;

export function getDb(): Firestore {
  const projectId = resolveProjectId();
  const app = getApps()[0] ?? initializeApp(projectId ? { projectId } : undefined);
  const db = getFirestore(app);
  if (!settingsApplied) {
    try {
      db.settings({ ignoreUndefinedProperties: true });
    } catch {
      /* already configured (hot reload) */
    }
    settingsApplied = true;
  }
  return db;
}
