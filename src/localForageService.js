import { useEffect, useState } from 'react';
import localforage from 'localforage';
import axios from 'axios';

const API_BASE_URL = 'https://api.alquran.cloud/v1';

const useLocalForagePersistence = (
  key,
  initialValue,
  formatter = (v) => v,
  deformatter = (v) => v
) => {
  const [state, setState] = useState(initialValue);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    localforage
      .getItem(key)
      .then((savedValue) => {
        if (active && savedValue !== null) {
          setState(deformatter(savedValue));
        }
      })
      .catch((err) => {
        console.error(`Error loading state from localforage for key "${key}":`, err);
      })
      .finally(() => {
        if (active) {
          setIsLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, [key, deformatter]);

  useEffect(() => {
    if (!isLoaded) return;
    localforage.setItem(key, formatter(state)).catch((err) => {
      console.error(`Error saving state to localforage for key "${key}":`, err);
    });
  }, [state, key, formatter, isLoaded]);

  return [state, setState, isLoaded];
};

export const useLoadInitialState = (setters) => {
  useEffect(() => {
    let active = true;
    const loadStateFromDb = async () => {
      try {
        const [
          savedLangs,
          savedTafsirs,
          savedReciter,
          savedScript,
          savedArabicFontSize,
          savedTranslationFontSize,
          savedFavorites,
          savedMemorizationSets,
          savedAudioCache,
        ] = await Promise.all([
          localforage.getItem('Qlangs'),
          localforage.getItem('Qtafsirs'),
          localforage.getItem('RecitorSet'),
          localforage.getItem('arabicScript'),
          localforage.getItem('arabicFontSize'),
          localforage.getItem('translationFontSize'),
          localforage.getItem('quranFavorites'),
          localforage.getItem('quranMemorizationSets'),
          localforage.getItem('cachedAyahAudio'),
        ]);

        if (!active) return;
        if (savedLangs) setters.setCurrentLanguages?.(savedLangs);
        if (savedTafsirs) setters.setSelectedTafsirs?.(savedTafsirs);
        if (savedReciter) setters.setCurrentReciter?.(savedReciter);
        if (savedScript) setters.setArabicScript?.(savedScript);
        if (savedArabicFontSize) setters.setArabicFontSize?.(savedArabicFontSize);
        if (savedTranslationFontSize) setters.setTranslationFontSize?.(savedTranslationFontSize);
        if (savedFavorites) setters.setFavorites?.(savedFavorites);
        if (savedMemorizationSets) setters.setMemorizationSets?.(savedMemorizationSets);
        if (savedAudioCache) {
          setters.setCachedAyahAudio?.(new Set(savedAudioCache));
        }
      } catch (err) {
        console.error('Error loading state from localforage:', err);
      }
    };
    loadStateFromDb();
    return () => {
      active = false;
    };
  }, [setters]);
};

export const fetchAndCacheSurahs = async () => {
  try {
    const cachedSurahs = await localforage.getItem('surahs');
    if (cachedSurahs) {
      return cachedSurahs;
    }
    const response = await axios.get(`${API_BASE_URL}/surah`);
    const surahList = response.data.data;
    await localforage.setItem('surahs', surahList);
    return surahList;
  } catch (error) {
    console.error('Error fetching surahs:', error);
    throw new Error('Failed to load surah list. Please check your connection.');
  }
};

export const fetchAndCacheSurahDetails = async (surahNum, script, languages, tafsirs) => {
  const cacheKey = `surah-${surahNum}-script-${script}-langs-${languages.join(',')}-tafsirs-${tafsirs.join(',')}`;
  try {
    const cachedData = await localforage.getItem(cacheKey);
    if (cachedData) {
      return cachedData;
    }

    const [arabicResponse, ...translationResponses] = await Promise.all([
      axios.get(`${API_BASE_URL}/surah/${surahNum}/${script}`),
      ...languages.map((lang) => axios.get(`${API_BASE_URL}/surah/${surahNum}/${lang}`)),
    ]);

    const arabicAyahs = arabicResponse.data.data.ayahs;
    const surahInfoFromApi = arabicResponse.data.data;

    const ayahsToSet = arabicAyahs.map((ayah, idx) => {
      const translations = translationResponses.map((res, langIdx) => ({
        lang: languages[langIdx],
        text: res.data.data.ayahs[idx]?.text ?? '',
      }));
      return { ...ayah, translations };
    });

    const dataToCache = { ayahs: ayahsToSet, info: surahInfoFromApi };
    await localforage.setItem(cacheKey, dataToCache);
    return dataToCache;
  } catch (error) {
    console.error('Error fetching or loading Surah details:', error);
    throw new Error('Failed to load Surah details. Please try again.');
  }
};

export default useLocalForagePersistence;