import { DEFAULT_SETTINGS, type QueueItem, type UserSettings } from './types';

const SETTINGS_KEY = 'echoread_settings_v1';
const QUEUE_KEY = 'echoread_queue_v1';
const QUEUE_SYNC_KEY = 'echoread_queue_sync_v1';

/**
 * Load settings preferring chrome.storage.sync (cross-device free sync),
 * falling back cleanly to chrome.storage.local.
 */
export async function loadSettings(): Promise<UserSettings> {
  try {
    let saved: Partial<UserSettings> | undefined;
    if (chrome.storage?.sync) {
      const syncData = await chrome.storage.sync.get(SETTINGS_KEY);
      saved = syncData[SETTINGS_KEY] as Partial<UserSettings> | undefined;
    }
    if (!saved && chrome.storage?.local) {
      const localData = await chrome.storage.local.get(SETTINGS_KEY);
      saved = localData[SETTINGS_KEY] as Partial<UserSettings> | undefined;
    }
    if (!saved) {
      return {
        ...DEFAULT_SETTINGS,
        filters: { ...DEFAULT_SETTINGS.filters },
        localizedVoicesByLang: {},
      };
    }
    return {
      ...DEFAULT_SETTINGS,
      ...saved,
      filters: {
        ...DEFAULT_SETTINGS.filters,
        ...(saved.filters ?? {}),
      },
      localizedVoicesByLang: {
        ...(saved.localizedVoicesByLang ?? {}),
      },
    };
  } catch {
    return {
      ...DEFAULT_SETTINGS,
      filters: { ...DEFAULT_SETTINGS.filters },
      localizedVoicesByLang: {},
    };
  }
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  try {
    await chrome.storage.local.set({ [SETTINGS_KEY]: settings });
  } catch {
    // ignore
  }
  try {
    await chrome.storage?.sync?.set({ [SETTINGS_KEY]: settings });
  } catch {
    // ignore quota / sync disabled errors
  }
}

export async function loadQueue(): Promise<QueueItem[]> {
  try {
    const data = await chrome.storage.local.get(QUEUE_KEY);
    const localQueue = data[QUEUE_KEY] as QueueItem[] | undefined;
    if (Array.isArray(localQueue) && localQueue.length > 0) {
      return localQueue;
    }
    // Hydrate metadata from sync if local is empty (e.g. new laptop)
    if (chrome.storage?.sync) {
      const syncData = await chrome.storage.sync.get(QUEUE_SYNC_KEY);
      const syncQueue = syncData[QUEUE_SYNC_KEY] as QueueItem[] | undefined;
      if (Array.isArray(syncQueue)) return syncQueue;
    }
    return [];
  } catch {
    return [];
  }
}

export async function saveQueue(queue: QueueItem[]): Promise<void> {
  try {
    await chrome.storage.local.set({ [QUEUE_KEY]: queue });
  } catch {
    // ignore
  }
  // Mirror lightweight queue metadata (no article body) to chrome.storage.sync
  try {
    const summary = queue.slice(0, 25).map((q) => ({
      id: q.id,
      url: q.url,
      domain: q.domain,
      title: q.title.slice(0, 90),
      wordCount: q.wordCount,
      addedAt: q.addedAt,
      completed: q.completed,
      fromReadingList: q.fromReadingList,
    }));
    await chrome.storage?.sync?.set({ [QUEUE_SYNC_KEY]: summary });
  } catch {
    // ignore quota errors
  }
}
