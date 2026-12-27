import type {
  ActivityLog,
  AgencySettings,
  AgentConfig,
  ApprovalItem,
  ChatMessage,
  ComplaintItem,
  GrowthEntry,
  MediaAsset,
  NotificationItem,
  ReelProject,
  TaskItem,
  WarRoomMessage,
} from '../types/agency';

const DB_NAME = 'piyush_ai_agency_v1';
const DB_VERSION = 2;

export type StoreName =
  | 'agents'
  | 'projects'
  | 'tasks'
  | 'messages'
  | 'war_room'
  | 'complaints'
  | 'notifications'
  | 'approvals'
  | 'assets'
  | 'growth'
  | 'activities'
  | 'meta';

const STORES: StoreName[] = [
  'agents',
  'projects',
  'tasks',
  'messages',
  'war_room',
  'complaints',
  'notifications',
  'approvals',
  'assets',
  'growth',
  'activities',
  'meta',
];

let dbPromise: Promise<IDBDatabase> | null = null;

export function openAgencyDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const storeName of STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName, { keyPath: 'id' });
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => {
      dbPromise = null;
      reject(req.error ?? new Error('IndexedDB failed to open'));
    };
  });
  return dbPromise;
}

export async function getAll<T>(storeName: StoreName): Promise<T[]> {
  const db = await openAgencyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function getById<T>(storeName: StoreName, id: string): Promise<T | undefined> {
  const db = await openAgencyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const req = tx.objectStore(storeName).get(id);
    req.onsuccess = () => resolve(req.result as T | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function putOne<T extends { id: string }>(storeName: StoreName, value: T): Promise<void> {
  const db = await openAgencyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function putMany<T extends { id: string }>(storeName: StoreName, values: T[]): Promise<void> {
  if (values.length === 0) return;
  const db = await openAgencyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    for (const v of values) store.put(v);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOne(storeName: StoreName, id: string): Promise<void> {
  const db = await openAgencyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearStore(storeName: StoreName): Promise<void> {
  const db = await openAgencyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function clearAllAgencyData(): Promise<void> {
  const db = await openAgencyDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES, 'readwrite');
    for (const s of STORES) tx.objectStore(s).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export interface AgencySnapshot {
  version: number;
  exportedAt: string;
  settings: AgencySettings | null;
  agents: AgentConfig[];
  projects: ReelProject[];
  tasks: TaskItem[];
  messages: ChatMessage[];
  warRoom?: WarRoomMessage[];
  complaints: ComplaintItem[];
  notifications: NotificationItem[];
  approvals: ApprovalItem[];
  growth: GrowthEntry[];
  activities: ActivityLog[];
  assetsMeta: Omit<MediaAsset, 'blob'>[];
  assetsBase64?: { id: string; dataUrl: string }[];
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function dataUrlToBlob(dataUrl: string, fallbackMime: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return blob.type ? blob : new Blob([blob], { type: fallbackMime });
}

export async function exportFullBackup(includeMediaBlobs = false): Promise<AgencySnapshot> {
  const [metaSettings, agents, projects, tasks, messages, warRoom, complaints, notifications, approvals, growth, activities, assets] =
    await Promise.all([
      getById<{ id: string; value: AgencySettings }>('meta', 'settings'),
      getAll<AgentConfig>('agents'),
      getAll<ReelProject>('projects'),
      getAll<TaskItem>('tasks'),
      getAll<ChatMessage>('messages'),
      getAll<WarRoomMessage>('war_room'),
      getAll<ComplaintItem>('complaints'),
      getAll<NotificationItem>('notifications'),
      getAll<ApprovalItem>('approvals'),
      getAll<GrowthEntry>('growth'),
      getAll<ActivityLog>('activities'),
      getAll<MediaAsset>('assets'),
    ]);

  // Strip API keys from exported backup JSON for safety
  const safeSettings = metaSettings?.value
    ? {
        ...metaSettings.value,
        providers: metaSettings.value.providers.map((p) => ({ ...p, apiKey: '' })),
      }
    : null;

  const assetsMeta = assets.map(({ blob: _b, ...rest }) => rest);
  let assetsBase64: { id: string; dataUrl: string }[] | undefined;

  if (includeMediaBlobs) {
    assetsBase64 = [];
    for (const a of assets) {
      // Skip overly huge files (>12MB) to avoid crashing mobile browsers
      if (a.sizeBytes <= 12 * 1024 * 1024) {
        const dataUrl = await blobToDataUrl(a.blob);
        assetsBase64.push({ id: a.id, dataUrl });
      }
    }
  }

  return {
    version: DB_VERSION,
    exportedAt: new Date().toISOString(),
    settings: safeSettings,
    agents,
    projects,
    tasks,
    messages,
    warRoom,
    complaints,
    notifications,
    approvals,
    growth,
    activities,
    assetsMeta,
    assetsBase64,
  };
}

export async function importFullBackup(snapshot: AgencySnapshot): Promise<{ restoredMedia: number; skippedMedia: number }> {
  await clearAllAgencyData();

  if (snapshot.settings) {
    await putOne('meta', { id: 'settings', value: snapshot.settings });
  }
  await Promise.all([
    putMany('agents', snapshot.agents ?? []),
    putMany('projects', snapshot.projects ?? []),
    putMany('tasks', snapshot.tasks ?? []),
    putMany('messages', snapshot.messages ?? []),
    putMany('war_room', snapshot.warRoom ?? []),
    putMany('complaints', snapshot.complaints ?? []),
    putMany('notifications', snapshot.notifications ?? []),
    putMany('approvals', snapshot.approvals ?? []),
    putMany('growth', snapshot.growth ?? []),
    putMany('activities', snapshot.activities ?? []),
  ]);

  let restoredMedia = 0;
  let skippedMedia = 0;
  if (snapshot.assetsMeta?.length && snapshot.assetsBase64?.length) {
    const map = new Map(snapshot.assetsBase64.map((x) => [x.id, x.dataUrl]));
    const restoredAssets: MediaAsset[] = [];
    for (const meta of snapshot.assetsMeta) {
      const dataUrl = map.get(meta.id);
      if (!dataUrl) {
        skippedMedia++;
        continue;
      }
      const blob = await dataUrlToBlob(dataUrl, meta.mimeType || 'application/octet-stream');
      restoredAssets.push({ ...meta, blob });
      restoredMedia++;
    }
    await putMany('assets', restoredAssets);
  } else if (snapshot.assetsMeta?.length) {
    skippedMedia = snapshot.assetsMeta.length;
  }

  return { restoredMedia, skippedMedia };
}
