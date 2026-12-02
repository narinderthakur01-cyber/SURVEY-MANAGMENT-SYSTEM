import api from '../lib/api';

export interface QueuedOfflineSubmission {
  client_submission_id: string;
  task_id: string;
  task_title: string;
  answers: Record<string, any>;
  completion_notes?: string;
  latitude?: number;
  longitude?: number;
  queued_at: string;
  sync_status: 'PENDING' | 'FAILED' | 'CONFLICT';
  last_error?: string;
}

const QUEUE_KEY = 'terrain_offline_submissions_v1';
const DRAFT_PREFIX = 'terrain_task_draft_v1_';

export function saveTaskDraft(taskId: string, answers: Record<string, any>): void {
  try {
    localStorage.setItem(`${DRAFT_PREFIX}${taskId}`, JSON.stringify({ answers, saved_at: new Date().toISOString() }));
  } catch {
    // Ignore storage quota errors safely
  }
}

export function loadTaskDraft(taskId: string): Record<string, any> | null {
  try {
    const raw = localStorage.getItem(`${DRAFT_PREFIX}${taskId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.answers || null;
  } catch {
    return null;
  }
}

export function clearTaskDraft(taskId: string): void {
  try {
    localStorage.removeItem(`${DRAFT_PREFIX}${taskId}`);
  } catch {
    // Ignore
  }
}

export function getOfflineQueue(): QueuedOfflineSubmission[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineSubmission(item: Omit<QueuedOfflineSubmission, 'sync_status' | 'queued_at'>): QueuedOfflineSubmission[] {
  const current = getOfflineQueue().filter((x) => x.task_id !== item.task_id);
  const next: QueuedOfflineSubmission[] = [
    ...current,
    {
      ...item,
      queued_at: new Date().toISOString(),
      sync_status: 'PENDING',
    },
  ];
  localStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  return next;
}

export async function syncOfflineQueue(): Promise<{ synced: number; failed: number; conflicts: number; remaining: QueuedOfflineSubmission[] }> {
  const queue = getOfflineQueue();
  if (queue.length === 0) {
    return { synced: 0, failed: 0, conflicts: 0, remaining: [] };
  }

  const res = await api.post<{ results: Array<{ client_submission_id: string; sync_status: string; error?: string }> }>(
    '/responses/offline-sync',
    {
      items: queue.map((q) => ({
        task_id: q.task_id,
        client_submission_id: q.client_submission_id,
        answers: q.answers,
        completion_notes: q.completion_notes,
        latitude: q.latitude,
        longitude: q.longitude,
      })),
    }
  );

  const resultMap = new Map(res.data.results.map((r) => [r.client_submission_id, r]));
  let synced = 0;
  let failed = 0;
  let conflicts = 0;
  const remaining: QueuedOfflineSubmission[] = [];

  for (const item of queue) {
    const r = resultMap.get(item.client_submission_id);
    if (!r || r.sync_status === 'FAILED') {
      failed += 1;
      remaining.push({ ...item, sync_status: 'FAILED', last_error: r?.error || 'Sync failed' });
    } else if (r.sync_status === 'CONFLICT_ALREADY_COMPLETED') {
      conflicts += 1;
      // Preserve conflict item for user awareness rather than silently discarding
      remaining.push({ ...item, sync_status: 'CONFLICT', last_error: 'Task was already completed on server' });
    } else {
      synced += 1;
      clearTaskDraft(item.task_id);
    }
  }

  localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  return { synced, failed, conflicts, remaining };
}
