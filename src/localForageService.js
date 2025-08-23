// localForageService.js
import { useEffect, useState, useCallback } from 'react';
import localforage from 'localforage';
import axios from 'axios'; // ADDED AXIOS IMPORT HERE

/**
 * A custom hook to manage data persistence using localforage.
 * It loads data on mount and saves it whenever the state changes.
 * @param {string} key The localforage key to use.
 * @param {any} initialValue The initial value for the state.
 * @param {Function} [formatter] An optional function to format the data before saving (e.g., Array.from for Sets).
 * @param {Function} [deformatter] An optional function to de-format the data after loading (e.g., new Set()).
 * @returns {[any, Function, boolean]} An array containing the state, the setter function, and a boolean indicating if the data is loaded.
 */
const useLocalForagePersistence = (key, initialValue, formatter = (v) => v, deformatter = (v) => v) => {
  const [state, setState] = useState(initialValue);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load state from localforage on component mount
  useEffect(() => {
    const loadState = async () => {
      try {
        const savedValue = await localforage.getItem(key);
        if (savedValue !== null) {
          setState(deformatter(savedValue));
        }
      } catch (err) {
        console.error(`Error loading state from localforage for key "${key}":`, err);
      } finally {
        setIsLoaded(true);
      }
    };
    loadState();
  }, [key, deformatter]);

  // Save state to localforage whenever it changes
  useEffect(() => {
    if (isLoaded) {
      localforage.setItem(key, formatter(state)).catch(err => {
        console.error(`Error saving state to localforage for key "${key}":`, err);
      });
    }
  }, [state, key, formatter, isLoaded]);

  return [state, setState, isLoaded];
};

/**
 * Custom hook to load initial state from localforage.
 * This is useful for one-time loads that don't need continuous saving.
 * @param {Function} setters An object mapping keys to their state setter functions.
 */
export const useLoadInitialState = (setters) => {
  useEffect(() => {
    const loadStateFromDb = async () => {
      try {
        const savedLangs = await localforage.getItem('Qlangs');
        if (savedLangs) setters.setCurrentLanguages(savedLangs);
        const savedTafsirs = await localforage.getItem('Qtafsirs');
        if (savedTafsirs) setters.setSelectedTafsirs(savedTafsirs);
        const savedReciter = await localforage.getItem('RecitorSet');
        if (savedReciter) setters.setCurrentReciter(savedReciter);
        const savedScript = await localforage.getItem('arabicScript');
        if (savedScript) setters.setArabicScript(savedScript);
        const savedArabicFontSize = await localforage.getItem('arabicFontSize');
        if (savedArabicFontSize) setters.setArabicFontSize(savedArabicFontSize);
        const savedTranslationFontSize = await localforage.getItem('translationFontSize');
        if (savedTranslationFontSize) setters.setTranslationFontSize(savedTranslationFontSize);
        const savedFavorites = await localforage.getItem('quranFavorites');
        if (savedFavorites) setters.setFavorites(savedFavorites);
        const savedMemorizationSets = await localforage.getItem('quranMemorizationSets');
        if (savedMemorizationSets) setters.setMemorizationSets(savedMemorizationSets);
        const savedAudioCache = await localforage.getItem('cachedAyahAudio');
        if (savedAudioCache) {
          setters.setCachedAyahAudio(new Set(savedAudioCache));
        }
      } catch (err) {
        console.error('Error loading state from localforage:', err);
      }
    };
    loadStateFromDb();
  }, [setters]);
};


/**
 * Function to fetch and cache surahs list.
 * @returns {Promise<Array>} A promise that resolves with the list of surahs.
 */
export const fetchAndCacheSurahs = async () => {
  try {
    const cachedSurahs = await localforage.getItem('surahs');
    if (cachedSurahs) {
      return cachedSurahs;
    } else {
      const response = await axios.get('https://api.alquran.cloud/v1/surah');
      const surahList = response.data.data;
      await localforage.setItem('surahs', surahList);
      return surahList;
    }
  } catch (error) {
    console.error('Error fetching surahs:', error);
    throw new Error('Failed to load surah list. Please check your connection.');
  }
};

/**
 * Function to fetch and cache surah details.
 * @param {string} surahNum The surah number.
 * @param {string} script The Arabic script.
 * @param {Array<string>} languages The translation languages.
 * @param {Array<string>} tafsirs The tafsir languages.
 * @returns {Promise<Object>} A promise that resolves with the surah data and info.
 */
export const fetchAndCacheSurahDetails = async (surahNum, script, languages, tafsirs) => {
  const cacheKey = `surah-${surahNum}-script-${script}-langs-${languages.join(',')}-tafsirs-${tafsirs.join(',')}`;
  try {
    const cachedData = await localforage.getItem(cacheKey);
    if (cachedData) {
      console.log(`[CACHE LOG] Found cached data for surah ${surahNum}.`);
      return cachedData;
    } else {
      console.log(`[API FETCH LOG] No cached data for surah ${surahNum}. Fetching from API.`);
      const fetchPromises = languages.map(lang =>
        axios.get(`https://api.alquran.cloud/v1/surah/${surahNum}/${lang}`)
      );
      const arabicResponse = await axios.get(`https://api.alquran.cloud/v1/surah/${surahNum}/${script}`);
      const arabicAyahs = arabicResponse.data.data.ayahs;
      const surahInfoFromApi = arabicResponse.data.data;
      const translationResponses = await Promise.all(fetchPromises);
      
      const ayahsToSet = arabicAyahs.map((ayah, idx) => {
        const translations = translationResponses.map(res => {
          const lang = res.config.url.split('/').pop();
          return { lang: lang, text: res.data.data.ayahs[idx].text };
        });
        return { ...ayah, translations: translations };
      });
      const infoToSet = surahInfoFromApi;
      
      const dataToCache = { ayahs: ayahsToSet, info: infoToSet };
      await localforage.setItem(cacheKey, dataToCache);
      console.log(`[CACHE LOG] Successfully fetched and cached surah ${surahNum}.`);
      return dataToCache;
    }
  } catch (error) {
    console.error('Error fetching or loading Surah details:', error);
    throw new Error('Failed to load Surah details. Please try again.');
  }
};


export default useLocalForagePersistence;