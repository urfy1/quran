import localforage from 'localforage';
import { getCachedAudioSummary } from './audioHistoryService';

export async function getOfflineAvailability({ script, languages = [], tafsirs = [], cachedAyahAudioSet } = {}) {
  const textSurahs = new Set();
  const audioSurahs = new Set();
  const audioGlobalIds = new Set();

  try {
    const keys = await localforage.keys();
    const langPart = `langs-${languages.join(',')}`;
    const tafsirPart = `tafsirs-${tafsirs.join(',')}`;

    for (const key of keys) {
      const match = key.match(/^surah-(\d+)-script-([^-]+)-langs-(.*)-tafsirs-(.*)$/);
      if (!match) continue;
      const surahNum = Number(match[1]);
      const keyScript = match[2];
      const keyLangs = `langs-${match[3]}`;
      const keyTafsirs = `tafsirs-${match[4]}`;
      if ((!script || keyScript === script) && keyLangs === langPart && keyTafsirs === tafsirPart) {
        textSurahs.add(surahNum);
      }
    }

    const forageAudio = cachedAyahAudioSet
      ? Array.from(cachedAyahAudioSet)
      : (await localforage.getItem('cachedAyahAudio')) || [];

    for (const entry of forageAudio) {
      if (typeof entry === 'number') {
        audioGlobalIds.add(entry);
      } else if (typeof entry === 'string') {
        const parts = entry.split(':');
        if (parts.length >= 3) {
          const surahNum = Number(parts[parts.length - 2]);
          if (surahNum > 0) audioSurahs.add(surahNum);
        }
      }
    }
  } catch (err) {
    console.warn('Failed to read localforage availability:', err);
  }

  const swSummary = await getCachedAudioSummary();
  for (const surahNum of Object.keys(swSummary.bySurah || {})) {
    const num = Number(surahNum);
    if (num > 0) audioSurahs.add(num);
  }

  return {
    isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
    textSurahs,
    audioSurahs,
    audioGlobalIds,
    swAudioCount: swSummary.totalEntries || 0,
  };
}