import localforage from 'localforage';

const HISTORY_KEY = 'qalam_listened_ayah_history_v1';
const MAX_ENTRIES = 500;

export async function recordListenedAyah({
  surahNumber,
  ayahNumber,
  reciter = 'default',
  completed = false,
}) {
  if (!surahNumber || !ayahNumber) return [];
  const key = `${reciter}:${surahNumber}:${ayahNumber}`;
  const now = Date.now();

  try {
    const existing = (await localforage.getItem(HISTORY_KEY)) || [];
    const map = new Map(existing.map((item) => [item.key, item]));
    const prev = map.get(key);

    map.set(key, {
      key,
      surahNumber: Number(surahNumber),
      ayahNumber: Number(ayahNumber),
      reciter,
      playCount: (prev?.playCount || 0) + (completed ? 0 : 1),
      completed: Boolean(prev?.completed || completed),
      lastListenedAt: now,
    });

    const sorted = Array.from(map.values())
      .sort((a, b) => b.lastListenedAt - a.lastListenedAt)
      .slice(0, MAX_ENTRIES);

    await localforage.setItem(HISTORY_KEY, sorted);
    return sorted;
  } catch (err) {
    console.warn('Failed to record listened ayah:', err);
    return [];
  }
}

export async function getListenedHistory() {
  try {
    return (await localforage.getItem(HISTORY_KEY)) || [];
  } catch {
    return [];
  }
}

export async function clearListenedHistory() {
  try {
    await localforage.removeItem(HISTORY_KEY);
  } catch (err) {
    console.warn('Failed to clear listened history:', err);
  }
}

export async function getCachedAudioSummary() {
  if (typeof caches === 'undefined') {
    return { supported: false, totalEntries: 0, bySurah: {}, cacheNames: [] };
  }

  try {
    const cacheNames = await caches.keys();
    const bySurah = {};
    let totalEntries = 0;

    for (const name of cacheNames) {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      for (const req of requests) {
        const url = req.url || '';
        if (!/\.(mp3|ogg|m4a|aac)(\?|$)/i.test(url) && !url.includes('audio')) {
          continue;
        }
        totalEntries += 1;
        const surahMatch = url.match(/\/(?:surah|audio)[/_-]?(\d{1,3})/i);
        const surahNum = surahMatch ? Number(surahMatch[1]) : 0;
        if (!bySurah[surahNum]) {
          bySurah[surahNum] = { surahNumber: surahNum, count: 0, urls: [] };
        }
        bySurah[surahNum].count += 1;
        if (bySurah[surahNum].urls.length < 20) {
          bySurah[surahNum].urls.push(url);
        }
      }
    }

    return { supported: true, totalEntries, bySurah, cacheNames };
  } catch (err) {
    console.warn('Failed to inspect Cache Storage:', err);
    return { supported: false, totalEntries: 0, bySurah: {}, cacheNames: [] };
  }
}